using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Piletimyyk.Api.Data;
using Piletimyyk.Api.Services;
using Piletimyyk.Api.Services.Email;
using Piletimyyk.Api.WebSockets;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

/* Enums go over the API as their names ("Concert"), not numbers. No enum was sent before this
   (seat states and roles are strings already), so nothing that reads numbers changes. Numbers are
   refused on input, so a client can't store a type that doesn't exist. */
builder.Services.AddControllers()
    .AddJsonOptions(options =>
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false)));

/* Database:Provider picks the database: "Sqlite" (the default, ConnectionStrings:Default) or
   "MySql" for MariaDB (ConnectionStrings:MySql). Either way the services get an AppDbContext; on
   MariaDB it is a MySqlAppDbContext, which has its own migrations. */
var databaseProvider = builder.Configuration["Database:Provider"] ?? "Sqlite";
if (string.Equals(databaseProvider, "MySql", StringComparison.OrdinalIgnoreCase))
{
    var mySqlConnection = builder.Configuration.GetConnectionString("MySql");
    if (string.IsNullOrWhiteSpace(mySqlConnection))
    {
        throw new InvalidOperationException(
            "Database:Provider is \"MySql\" but ConnectionStrings:MySql is empty. Set it with: " +
            "dotnet user-secrets set \"ConnectionStrings:MySql\" \"Server=...;Database=...;User=...;Password=...\"");
    }

    builder.Services.AddDbContext<AppDbContext, MySqlAppDbContext>(options =>
        MySqlAppDbContext.Configure(options, mySqlConnection));
}
else if (string.Equals(databaseProvider, "Sqlite", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddDbContext<AppDbContext>(options =>
        options.UseSqlite(builder.Configuration.GetConnectionString("Default")));
}
else
{
    throw new InvalidOperationException(
        $"Database:Provider \"{databaseProvider}\" is not supported. Use \"Sqlite\" or \"MySql\".");
}

var jwtSection = builder.Configuration.GetSection(JwtOptions.SectionName);
builder.Services.Configure<JwtOptions>(jwtSection);
var jwtOptions = jwtSection.Get<JwtOptions>() ?? new JwtOptions();

if (Encoding.UTF8.GetByteCount(jwtOptions.Key) < 32)
{
    throw new InvalidOperationException(
        "Jwt:Key is missing or shorter than 32 bytes. Set it with: dotnet user-secrets set \"Jwt:Key\" \"<random key>\"");
}

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Key)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                // Browsers can't set an Authorization header when opening a WebSocket
                // (new WebSocket(url) has no headers option), so for /ws the client
                // sends the JWT in the query string as ?access_token=... instead.
                var accessToken = context.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(accessToken) &&
                    context.HttpContext.Request.Path.StartsWithSegments("/ws"))
                {
                    context.Token = accessToken;
                }

                return Task.CompletedTask;
            }
        };
    });
builder.Services.AddAuthorization();

builder.Services.AddOptions<ReservationOptions>()
    .Bind(builder.Configuration.GetSection(ReservationOptions.SectionName))
    .Validate(o => o.HoldMinutes > 0, "Reservations:HoldMinutes must be greater than 0.")
    .ValidateOnStart();

builder.Services.AddOptions<CheckInOptions>()
    .Bind(builder.Configuration.GetSection(CheckInOptions.SectionName))
    .Validate(o => TimeZoneInfo.TryFindSystemTimeZoneById(o.TimeZone, out _),
        "CheckIn:TimeZone is not a known time zone (use e.g. \"Europe/Tallinn\").")
    .Validate(o => o.OpensMinutesBefore >= 0 && o.ClosesHoursAfter >= 0,
        "CheckIn:OpensMinutesBefore and CheckIn:ClosesHoursAfter can't be negative.")
    .ValidateOnStart();
builder.Services.AddSingleton<EventClock>();

builder.Services.AddOptions<EmailOptions>()
    .Bind(builder.Configuration.GetSection(EmailOptions.SectionName))
    .Validate(o => !o.Enabled || (o.Host.Length > 0 && o.Port > 0),
        "Email:Host and Email:Port are required when Email:Enabled is true.")
    .ValidateOnStart();
builder.Services.AddSingleton<IEmailSender, SmtpEmailSender>();
builder.Services.AddScoped<ITicketEmailService, TicketEmailService>();
builder.Services.AddSingleton<TicketEmailThrottle>();
builder.Services.AddScoped<ICancellationEmailService, CancellationEmailService>();
builder.Services.AddScoped<IEventCancellationService, EventCancellationService>();
builder.Services.AddSingleton<EmailQueue>();
builder.Services.AddSingleton<IEmailQueue>(sp => sp.GetRequiredService<EmailQueue>());
builder.Services.AddHostedService<EmailQueueWorker>();

builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IHallService, HallService>();
builder.Services.AddScoped<IEventService, EventService>();
builder.Services.AddScoped<ISeatService, SeatService>();
builder.Services.AddScoped<IReservationService, ReservationService>();
builder.Services.AddScoped<IPurchaseService, PurchaseService>();
builder.Services.AddScoped<ITicketService, TicketService>();
builder.Services.AddScoped<ICheckInService, CheckInService>();
builder.Services.AddScoped<IStatsService, StatsService>();
builder.Services.AddSingleton<ITicketCodeGenerator, TicketCodeGenerator>();
builder.Services.AddSingleton<IQrCodeService, QrCodeService>();
builder.Services.AddSingleton<SeatSocketManager>();
builder.Services.AddSingleton<ISeatNotifier, SeatNotifier>();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Description = "Paste the token from POST /api/auth/login (without the \"Bearer \" prefix)."
    });

    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] = []
    });
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
    await DbSeeder.SeedAsync(db);
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseDefaultFiles();
app.UseStaticFiles();

app.UseWebSockets();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Live seat updates. The JWT comes from ?access_token= (see OnMessageReceived above).
app.Map("/ws/seats", async (HttpContext context, SeatSocketManager sockets, IHostApplicationLifetime lifetime) =>
{
    if (context.User.Identity?.IsAuthenticated != true)
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return;
    }

    if (!context.WebSockets.IsWebSocketRequest)
    {
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        return;
    }

    using var socket = await context.WebSockets.AcceptWebSocketAsync();

    /* RequestAborted alone doesn't fire on Ctrl+C: the host would wait its whole shutdown timeout
       (30 s) for this request to end, while clients still think they are connected. Stopping on
       ApplicationStopping drops the socket at once, so clients start reconnecting right away. */
    using var stop = CancellationTokenSource.CreateLinkedTokenSource(
        context.RequestAborted, lifetime.ApplicationStopping);
    await sockets.HandleConnectionAsync(socket, stop.Token);
});

/* An unknown API address (e.g. /api/events/abc) is a 404, not the SPA page below with a 200.
   Only GET and HEAD, like that page: a wrong method on a real address stays a 405. */
app.MapFallback("/api/{**path}", () => Results.Problem(statusCode: StatusCodes.Status404NotFound))
    .WithMetadata(new HttpMethodMetadata([HttpMethods.Get, HttpMethods.Head]));

// React Router deep links (e.g. /login) load the SPA from wwwroot/index.html.
app.MapFallbackToFile("index.html");

app.Run();
