namespace Piletimyyk.Api.Services.Email;

/* SMTP settings ("Email" in appsettings). Off by default: then nothing is sent and the e-mail is
   only logged. Development points at smtp4dev (localhost:2525), which catches every e-mail.
   The password is never in appsettings: set it with
   dotnet user-secrets set "Email:Password" "..." (or Email__Password on the server). */
public class EmailOptions
{
    public const string SectionName = "Email";

    public bool Enabled { get; set; }
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 587;

    // TLS: SSL on connect for port 465, STARTTLS for any other port. Off only for a local test server.
    public bool UseSsl { get; set; } = true;

    // Login name for the SMTP server; empty = no login (smtp4dev).
    public string User { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;

    // "Name <address>" or just the address.
    public string From { get; set; } = "SitSmart <noreply@sitsmart.ee>";

    // The site's public address, for the logo and links in e-mails (no trailing slash needed).
    public string SiteUrl { get; set; } = string.Empty;

    // How long one SMTP step may take before the send gives up.
    public int TimeoutSeconds { get; set; } = 15;
}
