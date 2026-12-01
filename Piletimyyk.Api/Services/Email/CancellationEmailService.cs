using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Piletimyyk.Api.Data;
using static Piletimyyk.Api.Services.Email.EmailLayout;

namespace Piletimyyk.Api.Services.Email;

public interface ICancellationEmailService
{
    /* Tells one buyer that the event is cancelled: the event, its date (venue time), hall, their
       seats and how much money is returned. Nothing is sent if the user has no refunded tickets on
       it. Throws when the SMTP server fails. */
    Task SendAsync(int eventId, int userId, CancellationToken cancellationToken = default);
}

// The "event cancelled" e-mail, in the same frame as the ticket e-mail (EmailLayout).
public class CancellationEmailService : ICancellationEmailService
{
    private readonly AppDbContext _db;
    private readonly IEmailSender _sender;
    private readonly EventClock _clock;
    private readonly EmailOptions _emailOptions;

    public CancellationEmailService(AppDbContext db, IEmailSender sender, EventClock clock, IOptions<EmailOptions> emailOptions)
    {
        _db = db;
        _sender = sender;
        _clock = clock;
        _emailOptions = emailOptions.Value;
    }

    public async Task SendAsync(int eventId, int userId, CancellationToken cancellationToken = default)
    {
        var tickets = await _db.Tickets.AsNoTracking()
            .Where(t => t.EventId == eventId && t.UserId == userId && t.RefundedAt != null)
            .OrderBy(t => t.Seat.Row).ThenBy(t => t.Seat.Number)
            .Select(t => new
            {
                EventName = t.Event.Name, t.Event.StartTime, HallName = t.Event.Hall.Name,
                t.Seat.Row, t.Seat.Number, t.Price, t.User.Email
            })
            .ToListAsync(cancellationToken);

        if (tickets.Count == 0)
        {
            return;
        }

        var first = tickets[0];
        var start = _clock.ToLocal(first.StartTime);
        var when = $"{LongDate(start)} · kell {Time(start)}";
        var seats = string.Join(", ", tickets.Select(t => $"rida {RowLabel(t.Row)} koht {t.Number}"));
        var refund = $"Sinu {tickets.Count} pileti raha ({Price(tickets.Sum(t => t.Price))}) tagastatakse.";
        const string apology = "Vabandame ebamugavuste pärast. Ostetud piletid on tühistatud ega kehti uksel.";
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
            {DetailRow(tickets.Count == 1 ? "Koht" : "Kohad", seats)}
            </table>
            {Note(refund)}
            </td>
            </tr>
            </table>
            """);
        body.Append(SmallText(apology));

        if (siteUrl.Length > 0)
        {
            body.Append($"""
                <p style="margin:20px 0 0;"><a href="{Encode(siteUrl)}/" style="display:inline-block;padding:10px 18px;border-radius:10px;background:{Ruby};color:{Ink};font-weight:bold;text-decoration:none;">Vaata teisi üritusi</a></p>
                """);
        }

        var html = Page(siteUrl, "Üritus on tühistatud", $"Kahjuks jääb üritus „{first.EventName}” ära.", body.ToString());

        var text = new StringBuilder();
        text.AppendLine("Üritus on tühistatud");
        text.AppendLine($"Kahjuks jääb üritus „{first.EventName}” ära.");
        text.AppendLine();
        text.AppendLine(first.EventName);
        text.AppendLine(when);
        text.AppendLine($"Saal: {first.HallName}");
        text.AppendLine($"{(tickets.Count == 1 ? "Koht" : "Kohad")}: {seats}");
        text.AppendLine(refund);
        text.AppendLine();
        text.AppendLine(apology);
        if (siteUrl.Length > 0)
        {
            text.AppendLine($"Vaata teisi üritusi: {siteUrl}/");
        }
        text.AppendLine();
        text.AppendLine("SitSmart");

        await _sender.SendAsync(
            new EmailMessage(first.Email, $"Üritus on tühistatud: {first.EventName}", html, text.ToString()),
            cancellationToken);
    }
}
