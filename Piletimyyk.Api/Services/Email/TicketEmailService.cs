using System.Globalization;
using System.Net;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Piletimyyk.Api.Data;

namespace Piletimyyk.Api.Services.Email;

public interface ITicketEmailService
{
    /* Sends the user one e-mail with these tickets (only the ones that are theirs), each with its QR
       code as an inline picture. Returns the address it went to, or null when none of the tickets
       belong to the user (nothing is sent). Throws when the SMTP server fails. */
    Task<string?> SendTicketsAsync(int userId, IReadOnlyCollection<int> ticketIds, CancellationToken cancellationToken = default);
}

/* The ticket e-mail: Ink Purple header with the logo, one Light Ruby framed block per ticket with
   the event, time (venue time), seat, price, arrival advice and the same QR code as in the app.
   No login links or tokens: the QR code and the ticket code are all the buyer needs at the door. */
public class TicketEmailService : ITicketEmailService
{
    private const string Ink = "#1C0F26";
    private const string Royal = "#4B2465";
    private const string Ruby = "#E0457B";
    private const string Mist = "#F7F2FA";

    // Same as ARRIVE_MINUTES_BEFORE in the client (utils/entry.ts).
    private const int ArriveMinutesBefore = 15;

    // Spelled out so the e-mail doesn't depend on the server having Estonian culture data.
    private static readonly string[] Weekdays =
        ["pühapäev", "esmaspäev", "teisipäev", "kolmapäev", "neljapäev", "reede", "laupäev"];

    private static readonly string[] Months =
        ["jaanuar", "veebruar", "märts", "aprill", "mai", "juuni", "juuli", "august", "september", "oktoober", "november", "detsember"];

    private readonly AppDbContext _db;
    private readonly IEmailSender _sender;
    private readonly IQrCodeService _qrCodeService;
    private readonly EventClock _clock;
    private readonly EmailOptions _emailOptions;
    private readonly CheckInOptions _checkInOptions;

    public TicketEmailService(
        AppDbContext db,
        IEmailSender sender,
        IQrCodeService qrCodeService,
        EventClock clock,
        IOptions<EmailOptions> emailOptions,
        IOptions<CheckInOptions> checkInOptions)
    {
        _db = db;
        _sender = sender;
        _qrCodeService = qrCodeService;
        _clock = clock;
        _emailOptions = emailOptions.Value;
        _checkInOptions = checkInOptions.Value;
    }

    public async Task<string?> SendTicketsAsync(int userId, IReadOnlyCollection<int> ticketIds, CancellationToken cancellationToken = default)
    {
        var tickets = await _db.Tickets.AsNoTracking()
            .Where(t => t.UserId == userId && ticketIds.Contains(t.Id))
            .Select(t => new TicketInfo(
                t.Code, t.Event.Name, t.Event.StartTime, t.Event.Hall.Name, t.Seat.Row, t.Seat.Number, t.Price,
                t.User.Email))
            .ToListAsync(cancellationToken);

        if (tickets.Count == 0)
        {
            return null;
        }

        tickets = tickets.OrderBy(t => t.StartTime).ThenBy(t => t.Row).ThenBy(t => t.Number).ToList();
        var to = tickets[0].Email;
        var eventNames = tickets.Select(t => t.EventName).Distinct().ToList();
        var subject = (tickets.Count == 1 ? "Sinu pilet: " : "Sinu piletid: ") + string.Join(", ", eventNames);

        var images = tickets
            .Select(t => new EmailInlineImage(QrContentId(t.Code), _qrCodeService.GeneratePng(t.Code)))
            .ToList();

        await _sender.SendAsync(new EmailMessage(to, subject, BuildHtml(tickets), BuildText(tickets), images), cancellationToken);
        return to;
    }

    private record TicketInfo(
        string Code, string EventName, DateTime StartTime, string HallName, int Row, int Number, decimal Price, string Email);

    private static string QrContentId(string code) => $"qr-{code.ToLowerInvariant()}@sitsmart";

    // ---- HTML ----

    /* Tables and inline styles, because e-mail clients ignore most CSS. Every value from the
       database is HTML-encoded. */
    private string BuildHtml(List<TicketInfo> tickets)
    {
        var html = new StringBuilder();
        html.Append($"""
            <!DOCTYPE html>
            <html lang="et">
            <head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>SitSmart</title></head>
            <body style="margin:0;padding:0;background:{Ink};font-family:Arial,Helvetica,sans-serif;color:{Ink};">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{Ink};">
            <tr><td align="center" style="padding:24px 12px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
            <tr><td style="padding:0 0 20px;">{LogoHtml()}</td></tr>
            <tr><td style="background:{Mist};border-radius:16px;padding:28px 24px;">
            <h1 style="margin:0 0 8px;font-size:24px;line-height:1.3;color:{Ink};">{Encode(tickets.Count == 1 ? "Sinu pilet" : "Sinu piletid")}</h1>
            <p style="margin:0 0 24px;font-size:16px;line-height:1.5;color:{Royal};">Täname ostu eest! Näita QR-koodi uksel telefonist või väljaprindilt.</p>
            """);

        foreach (var ticket in tickets)
        {
            html.Append(TicketHtml(ticket));
        }

        html.Append($"""
            <p style="margin:8px 0 0;font-size:14px;line-height:1.5;color:{Royal};">Uksed avatakse {_checkInOptions.OpensMinutesBefore} minutit enne algust. Pilet kehtib ainult ürituse päeval ja iga koodi saab kasutada üks kord.</p>
            </td></tr>
            <tr><td style="padding:20px 8px 0;font-size:12px;line-height:1.5;color:#B3A1CC;text-align:center;">SitSmart · piletid istekoha valikuga. See kiri saadeti automaatselt, ära sellele vasta.</td></tr>
            </table>
            </td></tr>
            </table>
            </body>
            </html>
            """);
        return html.ToString();
    }

    // The logo has dark letters, so it sits on a light plate, like in the site's header.
    private string LogoHtml()
    {
        var siteUrl = _emailOptions.SiteUrl.TrimEnd('/');
        if (siteUrl.Length == 0)
        {
            return $"""<span style="font-size:28px;font-weight:bold;color:{Ruby};">SitSmart</span>""";
        }

        return $"""<a href="{Encode(siteUrl)}/" style="display:inline-block;background:{Mist};border-radius:12px;padding:0 4px;"><img src="{Encode(siteUrl)}/img/Sitsmart_logo.png" alt="SitSmart" width="240" style="display:block;width:240px;height:auto;border:0;"></a>""";
    }

    private string TicketHtml(TicketInfo t)
    {
        var start = _clock.ToLocal(t.StartTime);
        var arriveAt = start.AddMinutes(-ArriveMinutesBefore);

        return $"""
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#FFFFFF;border:2px solid {Ruby};border-radius:14px;">
            <tr>
            <td style="padding:20px;vertical-align:top;">
            <h2 style="margin:0 0 6px;font-size:20px;line-height:1.3;color:{Ink};">{Encode(t.EventName)}</h2>
            <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:{Royal};">{Encode(FormatLongDate(start))} · kell {Time(start)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.4;color:{Ink};">
            {DetailRow("Saal", t.HallName)}
            {DetailRow("Rida", RowLabel(t.Row))}
            {DetailRow("Koht", t.Number.ToString(CultureInfo.InvariantCulture))}
            {DetailRow("Hind", FormatPrice(t.Price))}
            </table>
            <p style="margin:14px 0 0;padding:8px 12px;border-left:4px solid {Ruby};background:{Mist};font-size:14px;line-height:1.5;color:{Ink};">Soovitame saabuda {ArriveMinutesBefore} minutit enne algust (kell {Time(arriveAt)}).</p>
            </td>
            </tr>
            <tr>
            <td align="center" style="padding:0 20px 20px;">
            <img src="cid:{QrContentId(t.Code)}" alt="QR-kood, pilet {Encode(t.Code)}" width="203" height="203" style="display:block;width:203px;height:203px;border:0;">
            <p style="margin:8px 0 0;font-family:'Courier New',Courier,monospace;font-size:16px;letter-spacing:2px;color:{Ink};">{Encode(t.Code)}</p>
            </td>
            </tr>
            </table>
            """;
    }

    private static string DetailRow(string label, string value) =>
        $"""<tr><td style="padding:2px 16px 2px 0;color:{Royal};">{label}</td><td style="padding:2px 0;font-weight:bold;">{Encode(value)}</td></tr>""";

    // ---- Plain text ----

    private string BuildText(List<TicketInfo> tickets)
    {
        var text = new StringBuilder();
        text.AppendLine(tickets.Count == 1 ? "Sinu pilet" : "Sinu piletid");
        text.AppendLine("Täname ostu eest! Näita QR-koodi või piletikoodi uksel.");
        text.AppendLine();

        foreach (var t in tickets)
        {
            var start = _clock.ToLocal(t.StartTime);
            var arriveAt = start.AddMinutes(-ArriveMinutesBefore);
            text.AppendLine(t.EventName);
            text.AppendLine($"{FormatLongDate(start)} · kell {Time(start)}");
            text.AppendLine($"Saal: {t.HallName}");
            text.AppendLine($"Rida {RowLabel(t.Row)}, koht {t.Number}");
            text.AppendLine($"Hind: {FormatPrice(t.Price)}");
            text.AppendLine($"Piletikood: {t.Code}");
            text.AppendLine($"Soovitame saabuda {ArriveMinutesBefore} minutit enne algust (kell {Time(arriveAt)}).");
            text.AppendLine();
        }

        text.AppendLine($"Uksed avatakse {_checkInOptions.OpensMinutesBefore} minutit enne algust. Pilet kehtib ainult ürituse päeval ja iga koodi saab kasutada üks kord.");
        text.AppendLine();
        text.AppendLine("SitSmart");
        return text.ToString();
    }

    // ---- Formatting (same output as the client's utils/format.ts) ----

    // "Reede, 4. detsember 2026"
    private static string FormatLongDate(DateTime local)
    {
        var weekday = Weekdays[(int)local.DayOfWeek];
        return $"{char.ToUpperInvariant(weekday[0])}{weekday[1..]}, {local.Day}. {Months[local.Month - 1]} {local.Year}";
    }

    // "19:00", whatever the server's culture uses as a time separator.
    private static string Time(DateTime local) => local.ToString("HH':'mm", CultureInfo.InvariantCulture);

    // "12,00 €"
    private static string FormatPrice(decimal price) =>
        price.ToString("0.00", CultureInfo.InvariantCulture).Replace('.', ',') + " €";

    // 1 → A, 26 → Z, 27 → AA, like rowLabel() in the client.
    private static string RowLabel(int row)
    {
        var label = string.Empty;
        for (var n = row; n > 0; n = (n - 1) / 26)
        {
            label = (char)('A' + (n - 1) % 26) + label;
        }
        return label;
    }

    private static string Encode(string value) => WebUtility.HtmlEncode(value);
}
