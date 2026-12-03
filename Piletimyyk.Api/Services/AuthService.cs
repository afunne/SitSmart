using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Piletimyyk.Api.Data;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Services;

public interface IAuthService
{
    Task<LoginResponse?> LoginAsync(string email, string password);

    /* Creates a Buyer account and logs it in (the same response as login). Validation: bad e-mail,
       weak password or the passwords don't match; ErrorData["errors"] has the message per field
       (email, password, confirmPassword). Conflict: the e-mail is already in use. */
    Task<ServiceResult<LoginResponse>> RegisterAsync(RegisterRequest request);
}

public partial class AuthService : IAuthService
{
    public const int MinPasswordLength = 8;

    // Hashing is slow on purpose; a cap stops anyone from making the server hash megabytes.
    public const int MaxPasswordLength = 128;

    // Same as the Users.Email column.
    public const int MaxEmailLength = 256;

    private const string EmailTaken = "See e-post on juba kasutusel.";

    private readonly AppDbContext _db;
    private readonly ITokenService _tokenService;
    private readonly PasswordHasher<User> _passwordHasher = new();

    public AuthService(AppDbContext db, ITokenService tokenService)
    {
        _db = db;
        _tokenService = tokenService;
    }

    public async Task<LoginResponse?> LoginAsync(string email, string password)
    {
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrEmpty(password))
        {
            return null;
        }

        var normalizedEmail = email.Trim().ToLowerInvariant();
        var user = await _db.Users.SingleOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail);
        if (user is null)
        {
            return null;
        }

        var result = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, password);
        if (result == PasswordVerificationResult.Failed)
        {
            return null;
        }

        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = _passwordHasher.HashPassword(user, password);
            await _db.SaveChangesAsync();
        }

        return CreateLoginResponse(user);
    }

    public async Task<ServiceResult<LoginResponse>> RegisterAsync(RegisterRequest request)
    {
        // Stored in lower case, like the seeded users, so login's lower-case lookup finds it.
        var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
        var password = request.Password ?? string.Empty;

        var errors = Validate(email, password, request.ConfirmPassword ?? string.Empty);
        if (errors.Count > 0)
        {
            return ServiceResult<LoginResponse>.Validation(
                string.Join(" ", errors.Values),
                new Dictionary<string, object?> { ["errors"] = errors });
        }

        // Only for a clear message; the unique index on Users.Email is the real guarantee (below).
        if (await _db.Users.AnyAsync(u => u.Email.ToLower() == email))
        {
            return ServiceResult<LoginResponse>.Conflict(EmailTaken);
        }

        // Always a Buyer: the request has no role, so nobody can register as an admin or controller.
        var user = new User { Email = email, Role = Roles.Buyer };
        user.PasswordHash = _passwordHasher.HashPassword(user, password);
        _db.Users.Add(user);

        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            // Two registrations with the same e-mail at once: the second one lands here.
            return ServiceResult<LoginResponse>.Conflict(EmailTaken);
        }

        return ServiceResult<LoginResponse>.Ok(CreateLoginResponse(user));
    }

    // The first problem of each field, keyed by the request's JSON field name.
    private static Dictionary<string, string> Validate(string email, string password, string confirmPassword)
    {
        var errors = new Dictionary<string, string>();

        if (email.Length == 0)
        {
            errors["email"] = "E-post on kohustuslik.";
        }
        else if (email.Length > MaxEmailLength)
        {
            errors["email"] = $"E-post võib olla kuni {MaxEmailLength} märki.";
        }
        else if (!EmailPattern().IsMatch(email))
        {
            errors["email"] = "Sisesta kehtiv e-posti aadress (nt nimi@näide.ee).";
        }

        if (password.Length < MinPasswordLength)
        {
            errors["password"] = $"Parool peab olema vähemalt {MinPasswordLength} märki.";
        }
        else if (password.Length > MaxPasswordLength)
        {
            errors["password"] = $"Parool võib olla kuni {MaxPasswordLength} märki.";
        }
        else if (!password.Any(char.IsLetter) || !password.Any(char.IsDigit))
        {
            errors["password"] = "Parool peab sisaldama vähemalt üht tähte ja üht numbrit.";
        }

        if (confirmPassword != password)
        {
            errors["confirmPassword"] = "Paroolid ei kattu.";
        }

        return errors;
    }

    /* Something@something.something, without spaces, control characters or a second @. Deliberately
       simple: the only real proof that an address works is an e-mail arriving there. */
    [GeneratedRegex(@"^[^@\s\p{Cc}]+@[^@\s\p{Cc}]+\.[^@\s\p{Cc}]+$")]
    private static partial Regex EmailPattern();

    private LoginResponse CreateLoginResponse(User user)
    {
        var token = _tokenService.CreateToken(user);
        return new LoginResponse(token.Token, user.Email, user.Role, token.ExpiresAt);
    }
}
