namespace Piletimyyk.Api.Dtos;

/* A new buyer account. There is no role field: everyone who registers is a Buyer.
   Nullable so a missing field reaches AuthService and gets the same Estonian per-field message
   as an empty one, instead of ASP.NET's automatic English 400. */
public record RegisterRequest(string? Email, string? Password, string? ConfirmPassword);
