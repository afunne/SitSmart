using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Piletimyyk.Api.Data;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;
using static Piletimyyk.Api.Services.Email.EmailLayout;

namespace Piletimyyk.Api.Services.Email;

public interface ITicketEmailService
{
    /* Sends the user one e-mail with these tickets (only the ones that are theirs), each with its QR
       code as an inline picture. Returns the address it went to, or null when none of the tickets
       belong to the user (nothing is sent). Throws when the SMTP server fails. */
    Task<string?> SendTicketsAsync(int userId, IReadOnlyCollection<int> ticketIds, CancellationToken cancellationToken = default);

    /* The "Saada e-postile" button: sends one ticket again, right away (not queued), so the buyer
       learns if it failed. NotFound: no such ticket. Forbidden: someone else's ticket.
       Conflict: the event was cancelled (the ticket is refunded and no longer valid).
       TooManyRequests: it was sent less than a minute ago (ErrorData["retryAfterSeconds"]).
       Unavailable: e-mail is off, or the SMTP server failed (logged; the minute is then given back). */
    Task<ServiceResult<TicketEmailSentDto>> ResendAsync(string code, int userId, CancellationToken cancellationToken = default);

    /* "Tere tulemast": tells the buyer their ticket was just used at the door, with the time
       (venue time) and seat. No QR code: the ticket can't be used again. Nothing is sent if there
       is no such ticket or it hasn't been used. Throws when the SMTP server fails. */
    Task SendCheckInAsync(string code, CancellationToken cancellationToken = default);
}

/* The ticket e-mail (EmailLayout's frame): one Light Ruby framed block per ticket with the event,
   time (venue time), seat, price, arrival advice and the same QR code as in the app. Also the
   "Tere tulemast" e-mail after check-in, in the same frame without the QR code.
   No login links or tokens: the QR code and the ticket code are all the buyer needs at the door. */
public class TicketEmailService : ITicketEmailService
{
    // Same as ARRIVE_MINUTES_BEFORE in the client (utils/entry.ts).
    private const int ArriveMinutesBefore = 15;

    private readonly AppDbContext _db;
    private readonly IEmailSender _sender;
    private readonly IQrCodeService _qrCodeService;
    private readonly EventClock _clock;
    private readonly EmailOptions _emailOptions;
    private readonly CheckInOptions _checkInOptions;
    private readonly TicketEmailThrottle _throttle;
    private readonly ILogger<TicketEmailService> _logger;

    public TicketEmailService(
        AppDbContext db,
        IEmailSender sender,
        IQrCodeService qrCodeService,
        EventClock clock,
        IOptions<EmailOptions> emailOptions,
        IOptions<CheckInOptions> checkInOptions,
        TicketEmailThrottle throttle,
        ILogger<TicketEmailService> logger)
    {
        _db = db;
        _sender = sender;
        _qrCodeService = qrCodeService;
        _clock = clock;
        _emailOptions = emailOptions.Value;
        _checkInOptions = checkInOptions.Value;
        _throttle = throttle;
        _logger = logger;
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

    public async Task<ServiceResult<TicketEmailSentDto>> ResendAsync(string code, int userId, CancellationToken cancellationToken = default)
    {
        // Codes are generated in upper case; accept a hand-typed lower-case one too.
        var normalized = code.Trim().ToUpperInvariant();

        var ticket = await _db.Tickets.AsNoTracking()
            .Where(t => t.Code == normalized)
            .Select(t => new { t.Id, t.UserId, EventStatus = t.Event.Status })
            .SingleOrDefaultAsync(cancellationToken);

        if (ticket is null)
        {
            return ServiceResult<TicketEmailSentDto>.NotFound("Piletit ei leitud.");
        }

        if (ticket.UserId != userId)
        {
            return ServiceResult<TicketEmailSentDto>.Forbidden("Saad saata ainult enda pileteid.");
        }

        // A refunded ticket for a cancelled event is not valid at the door; don't send it out again.
        if (ticket.EventStatus == EventStatus.Cancelled)
        {
            return ServiceResult<TicketEmailSentDto>.Conflict("Üritus on tühistatud.");
        }

        // With e-mail off nothing would go out; don't tell the buyer it was sent.
        if (!_emailOptions.Enabled)
        {
            return ServiceResult<TicketEmailSentDto>.Unavailable("E-posti saatmine pole praegu sisse lülitatud.");
        }

        if (!_throttle.TryAcquire(ticket.Id, DateTime.UtcNow, out var retryAfter))
        {
            var seconds = (int)Math.Ceiling(retryAfter.TotalSeconds);
            return ServiceResult<TicketEmailSentDto>.TooManyRequests(
                $"See pilet saadeti just. Proovi uuesti {seconds} sekundi pärast.",
                new Dictionary<string, object?> { ["retryAfterSeconds"] = seconds });
        }

        try
        {
            var to = await SendTicketsAsync(userId, [ticket.Id], cancellationToken);
            return ServiceResult<TicketEmailSentDto>.Ok(new TicketEmailSentDto(to!));
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Nothing was sent, so the buyer may try again right away.
            _throttle.Release(ticket.Id);
            _logger.LogError(ex, "Ticket e-mail for ticket {TicketId} could not be resent", ticket.Id);
            return ServiceResult<TicketEmailSentDto>.Unavailable("E-kirja ei õnnestunud saata. Proovi hiljem uuesti.");
        }
    }

    public async Task SendCheckInAsync(string code, CancellationToken cancellationToken = default)
    {
        var normalized = code.Trim().ToUpperInvariant();

        var ticket = await _db.Tickets.AsNoTracking()
            .Where(t => t.Code == normalized && t.UsedAt != null)
            .Select(t => new
            {
                t.Code, EventName = t.Event.Name, t.Event.StartTime, HallName = t.Event.Hall.Name,
                t.Seat.Row, t.Seat.Number, t.UsedAt, t.User.Email
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (ticket is null)
        {
            return;
        }

        var start = _clock.ToLocal(ticket.StartTime);
        var usedAt = _clock.ToLocal(ticket.UsedAt!.Value);
        var message = $"Sinu pilet on kasutatud {Time(usedAt)} (Tallinn). Rida {RowLabel(ticket.Row)}, koht {ticket.Number}. Head õhtut!";
        var when = $"{LongDate(start)} · kell {Time(start)}";
        const string heading = "Tere tulemast!";

        // The ticket e-mail's block without the QR code and the arrival advice.
        var body = $"""
            {FramedBlockStart}
            <tr>
            <td style="padding:20px;vertical-align:top;">
            <h2 style="margin:0 0 6px;font-size:20px;line-height:1.3;color:{Ink};">{Encode(ticket.EventName)}</h2>
            <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:{Royal};">{Encode(when)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.4;color:{Ink};">
            {DetailRow("Saal", ticket.HallName)}
            {DetailRow("Rida", RowLabel(ticket.Row))}
            {DetailRow("Koht", ticket.Number.ToString(CultureInfo.InvariantCulture))}
            {DetailRow("Pilet", ticket.Code)}
            </table>
            </td>
            </tr>
            </table>
            """;

        var html = Page(_emailOptions.SiteUrl, heading, message, body);

        var text = new StringBuilder();
        text.AppendLine(heading);
        text.AppendLine(message);
        text.AppendLine();
        text.AppendLine(ticket.EventName);
        text.AppendLine(when);
        text.AppendLine($"Saal: {ticket.HallName}");
        text.AppendLine($"Piletikood: {ticket.Code}");
        text.AppendLine();
        text.AppendLine("SitSmart");

        await _sender.SendAsync(
            new EmailMessage(ticket.Email, $"Tere tulemast: {ticket.EventName}", html, text.ToString()),
            cancellationToken);
    }

    private record TicketInfo(
        string Code, string EventName, DateTime StartTime, string HallName, int Row, int Number, decimal Price, string Email);

    private static string QrContentId(string code) => $"qr-{code.ToLowerInvariant()}@sitsmart";

    // ---- HTML ----

    private string BuildHtml(List<TicketInfo> tickets)
    {
        var body = new StringBuilder();
        foreach (var ticket in tickets)
        {
            body.Append(TicketHtml(ticket));
        }
        body.Append(SmallText(
            $"Uksed avatakse {_checkInOptions.OpensMinutesBefore} minutit enne algust. Pilet kehtib ainult ürituse päeval ja iga koodi saab kasutada üks kord."));

        return Page(
            _emailOptions.SiteUrl,
            tickets.Count == 1 ? "Sinu pilet" : "Sinu piletid",
            "Täname ostu eest! Näita QR-koodi uksel telefonist või väljaprindilt.",
            body.ToString());
    }

    private string TicketHtml(TicketInfo t)
    {
        var start = _clock.ToLocal(t.StartTime);
        var arriveAt = start.AddMinutes(-ArriveMinutesBefore);

        return $"""
            {FramedBlockStart}
            <tr>
            <td style="padding:20px;vertical-align:top;">
            <h2 style="margin:0 0 6px;font-size:20px;line-height:1.3;color:{Ink};">{Encode(t.EventName)}</h2>
            <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:{Royal};">{Encode(LongDate(start))} · kell {Time(start)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.4;color:{Ink};">
            {DetailRow("Saal", t.HallName)}
            {DetailRow("Rida", RowLabel(t.Row))}
            {DetailRow("Koht", t.Number.ToString(CultureInfo.InvariantCulture))}
            {DetailRow("Hind", Price(t.Price))}
            </table>
            {Note($"Soovitame saabuda {ArriveMinutesBefore} minutit enne algust (kell {Time(arriveAt)}).")}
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
            text.AppendLine($"{LongDate(start)} · kell {Time(start)}");
            text.AppendLine($"Saal: {t.HallName}");
            text.AppendLine($"Rida {RowLabel(t.Row)}, koht {t.Number}");
            text.AppendLine($"Hind: {Price(t.Price)}");
            text.AppendLine($"Piletikood: {t.Code}");
            text.AppendLine($"Soovitame saabuda {ArriveMinutesBefore} minutit enne algust (kell {Time(arriveAt)}).");
            text.AppendLine();
        }

        text.AppendLine($"Uksed avatakse {_checkInOptions.OpensMinutesBefore} minutit enne algust. Pilet kehtib ainult ürituse päeval ja iga koodi saab kasutada üks kord.");
        text.AppendLine();
        text.AppendLine("SitSmart");
        return text.ToString();
    }
}
