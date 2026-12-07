using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Piletimyyk.Api.Data;
using static Piletimyyk.Api.Services.Email.EmailLayout;

namespace Piletimyyk.Api.Services.Email;

public interface IExpiredTicketEmailService
{
    /* Tells one buyer that these tickets (all for one event, from ExpiredTicketService) were never
       used and have expired, and that the money isn't returned. Tickets that aren't the user's are
       left out; nothing is sent if none are left. Throws when the SMTP server fails. */
    Task SendAsync(int userId, IReadOnlyCollection<int> ticketIds, CancellationToken cancellationToken = default);
}

// The "ticket expired" e-mail, in the same frame as the ticket and cancellation e-mails (EmailLayout).
public class ExpiredTicketEmailService : IExpiredTicketEmailService
{
    private const string NoRefund = "Kasutamata pileti raha ei tagastata.";

    private readonly AppDbContext _db;
    private readonly IEmailSender _sender;
    private readonly EventClock _clock;
    private readonly EmailOptions _emailOptions;

    public ExpiredTicketEmailService(AppDbContext db, IEmailSender sender, EventClock clock, IOptions<EmailOptions> emailOptions)
    {
        _db = db;
        _sender = sender;
        _clock = clock;
        _emailOptions = emailOptions.Value;
    }

    public async Task SendAsync(int userId, IReadOnlyCollection<int> ticketIds, CancellationToken cancellationToken = default)
    {
        var tickets = await _db.Tickets.AsNoTracking()
            .Where(t => t.UserId == userId && ticketIds.Contains(t.Id))
            .OrderBy(t => t.Seat.Row).ThenBy(t => t.Seat.Number)
            .Select(t => new
            {
                EventName = t.Event.Name, t.Event.StartTime, HallName = t.Event.Hall.Name,
                t.Seat.Row, t.Seat.Number, t.User.Email
            })
            .ToListAsync(cancellationToken);

        if (tickets.Count == 0)
        {
            return;
        }

        var first = tickets[0];
        var start = _clock.ToLocal(first.StartTime);
        var date = start.ToString("dd.MM.yyyy", CultureInfo.InvariantCulture);
        var when = $"{LongDate(start)} · kell {Time(start)}";
        var one = tickets.Count == 1;
        var heading = one ? "Pilet aegus" : "Piletid aegusid";
        var message = one
            ? $"Sinu pilet üritusele {first.EventName} ({date}) jäi kasutamata ja aegus."
            : $"Sinu piletid üritusele {first.EventName} ({date}) jäid kasutamata ja aegusid.";
        var seats = string.Join(", ", tickets.Select(t => $"rida {RowLabel(t.Row)} koht {t.Number}"));
        var siteUrl = _emailOptions.SiteUrl.TrimEnd('/');

        var body = new StringBuilder();
        body.Append($"""
            {FramedBlockStart}
            <tr>
            <td style="padding:20px;vertical-align:top;">
            <h2 style="margin:0 0 6px;font-size:20px;line-height:1.3;color:{Ink};">{Encode(first.EventName)}</h2>
            <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:{Royal};">{Encode(when)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.4;color:{Ink};">
            {DetailRow("Saal", first.HallName)}
            {DetailRow(one ? "Koht" : "Kohad", seats)}
            </table>
            {Note(NoRefund)}
            </td>
            </tr>
            </table>
            """);

        if (siteUrl.Length > 0)
        {
            body.Append($"""
                <p style="margin:20px 0 0;"><a href="{Encode(siteUrl)}/" style="display:inline-block;padding:10px 18px;border-radius:10px;background:{Ruby};color:{Ink};font-weight:bold;text-decoration:none;">Vaata teisi üritusi</a></p>
                """);
        }

        var html = Page(siteUrl, heading, $"{message} {NoRefund}", body.ToString());

        var text = new StringBuilder();
        text.AppendLine(heading);
        text.AppendLine($"{message} {NoRefund}");
        text.AppendLine();
        text.AppendLine(first.EventName);
        text.AppendLine(when);
        text.AppendLine($"Saal: {first.HallName}");
        text.AppendLine($"{(one ? "Koht" : "Kohad")}: {seats}");
        if (siteUrl.Length > 0)
        {
            text.AppendLine();
            text.AppendLine($"Vaata teisi üritusi: {siteUrl}/");
        }
        text.AppendLine();
        text.AppendLine("SitSmart");

        await _sender.SendAsync(
            new EmailMessage(first.Email, $"Pilet aegus: {first.EventName}", html, text.ToString()),
            cancellationToken);
    }
}
