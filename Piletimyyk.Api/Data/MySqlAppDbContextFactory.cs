using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Piletimyyk.Api.Data;

/* Used only by the dotnet ef tools, for the MariaDB migrations:

     dotnet ef migrations add <Name> --context MySqlAppDbContext --output-dir Data/Migrations/MySql

   Creating a migration doesn't connect (the server version is fixed in MySqlAppDbContext), so the
   connection string is a placeholder. To apply the migrations, just start the API with
   Database:Provider = "MySql": it migrates on start like with SQLite. */
public class MySqlAppDbContextFactory : IDesignTimeDbContextFactory<MySqlAppDbContext>
{
    private const string PlaceholderConnection = "Server=localhost;Database=sitsmart;User=sitsmart;Password=design-time";

    public MySqlAppDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<MySqlAppDbContext>();
        MySqlAppDbContext.Configure(options, PlaceholderConnection);
        return new MySqlAppDbContext(options.Options);
    }
}
