using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;

namespace Piletimyyk.Api.Services.Email;

// A picture shown inside the HTML body with <img src="cid:ContentId">.
public record EmailInlineImage(string ContentId, byte[] Data, string MediaType = "image/png");

// One e-mail: an HTML body and a plain-text version for clients that don't show HTML.
public record EmailMessage(
    string To,
    string Subject,
    string Html,
    string Text,
    IReadOnlyList<EmailInlineImage>? InlineImages = null);

public interface IEmailSender
{
    /* Sends the e-mail over SMTP. When Email:Enabled is false it only logs that it wasn't sent.
       Throws if the SMTP server can't be reached or refuses it; callers decide whether that matters. */
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default);
}

public class SmtpEmailSender : IEmailSender
{
    private readonly EmailOptions _options;
    private readonly ILogger<SmtpEmailSender> _logger;

    public SmtpEmailSender(IOptions<EmailOptions> options, ILogger<SmtpEmailSender> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        if (!_options.Enabled)
        {
            _logger.LogInformation("E-mail disabled, not sent to {To}: {Subject}", message.To, message.Subject);
            return;
        }

        var mime = new MimeMessage();
        mime.From.Add(MailboxAddress.Parse(_options.From));
        mime.To.Add(MailboxAddress.Parse(message.To));
        mime.Subject = message.Subject;

        var body = new BodyBuilder { HtmlBody = message.Html, TextBody = message.Text };
        foreach (var image in message.InlineImages ?? [])
        {
            var resource = body.LinkedResources.Add(image.ContentId, image.Data, ContentType.Parse(image.MediaType));
            resource.ContentId = image.ContentId;
        }
        mime.Body = body.ToMessageBody();

        using var client = new SmtpClient { Timeout = _options.TimeoutSeconds * 1000 };

        var security = !_options.UseSsl
            ? SecureSocketOptions.None
            : _options.Port == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls;

        await client.ConnectAsync(_options.Host, _options.Port, security, cancellationToken);
        if (!string.IsNullOrEmpty(_options.User))
        {
            await client.AuthenticateAsync(_options.User, _options.Password, cancellationToken);
        }
        // MailKit 5 sends a request object instead of the message itself.
        await client.SendAsync(new SendRequest(mime), cancellationToken);
        await client.DisconnectAsync(quit: true, cancellationToken);

        _logger.LogInformation("E-mail sent to {To}: {Subject}", message.To, message.Subject);
    }
}
