using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Piletimyyk.Api.Data;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;
using Piletimyyk.Api.Services.Email;

namespace Piletimyyk.Api.Services;

public interface ICheckInService
{
    /* What the door would say about the ticket right now, without marking it used. NotFound: no
       such ticket. Any existing ticket is Ok, whatever its result (Cancelled, AlreadyUsed,
       TooEarly, Expired or CanEnter, with the message and fields CheckInAsync would give). */
    Task<ServiceResult<TicketCheckDto>> CheckAsync(string code);

    /* Marks the ticket as used and queues the "Tere tulemast" e-mail to the buyer (a failed e-mail
       doesn't change the result). NotFound: no such ticket. Conflict: the event was cancelled
       (ErrorData["reason"] = "Cancelled"), or the ticket was already used (the message includes
       when, and ErrorData["usedAt"] has the UTC time).
       Unprocessable: now is outside the entry window (doors open CheckIn:OpensMinutesBefore
       before the start, check-in closes CheckIn:ClosesHoursAfter after it); ErrorData["reason"]
       is "TooEarly" (with "validFrom", UTC) or "Expired". The ticket stays unused in both cases. */
    Task<ServiceResult<CheckInResultDto>> CheckInAsync(string code);
}

public class CheckInService : ICheckInService
{
    private readonly AppDbContext _db;
    private readonly EventClock _clock;
    private readonly IEmailQueue _emailQueue;

    public CheckInService(AppDbContext db, EventClock clock, IEmailQueue emailQueue)
    {
        _db = db;
        _clock = clock;
        _emailQueue = emailQueue;
    }

    public async Task<ServiceResult<TicketCheckDto>> CheckAsync(string code)
    {
        var check = await EvaluateAsync(Normalize(code), DateTime.UtcNow);
        return check is null
            ? ServiceResult<TicketCheckDto>.NotFound(NotFoundMessage)
            : ServiceResult<TicketCheckDto>.Ok(check);
    }

    public async Task<ServiceResult<CheckInResultDto>> CheckInAsync(string code)
    {
        var normalized = Normalize(code);
        var now = DateTime.UtcNow;

        var check = await EvaluateAsync(normalized, now);
        if (check is null)
        {
            return ServiceResult<CheckInResultDto>.NotFound(NotFoundMessage);
        }

        switch (check.Result)
        {
            case TicketCheckResult.Cancelled:
                return ServiceResult<CheckInResultDto>.Conflict(
                    check.Message,
                    new Dictionary<string, object?> { ["reason"] = "Cancelled" });

            case TicketCheckResult.AlreadyUsed:
                return AlreadyUsed(check.UsedAt!.Value);

            case TicketCheckResult.TooEarly:
                return ServiceResult<CheckInResultDto>.Unprocessable(
                    check.Message,
                    new Dictionary<string, object?> { ["reason"] = "TooEarly", ["validFrom"] = check.ValidFrom });

            case TicketCheckResult.Expired:
                return ServiceResult<CheckInResultDto>.Unprocessable(
                    check.Message,
                    new Dictionary<string, object?> { ["reason"] = "Expired" });
        }

        // CanEnter. A single conditional UPDATE instead of read-then-save: if two controllers scan
        // the same ticket at once, the database lets only one of them change UsedAt from null, and
        // the other gets 0 affected rows.
        var updated = await _db.Tickets
            .Where(t => t.Code == normalized && t.UsedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.UsedAt, now));

        if (updated == 0)
        {
            // Another controller scanned it between the read above and the UPDATE.
            var usedAt = await _db.Tickets.AsNoTracking()
                .Where(t => t.Code == normalized)
                .Select(t => t.UsedAt)
                .SingleAsync();
            return AlreadyUsed(AsUtc(usedAt!.Value));
        }

        // "Tere tulemast" to the buyer, in the background: the door never waits for the SMTP
        // server, and a failed e-mail is only logged by the queue; the check-in stands either way.
        var ticketCode = check.Code;
        _emailQueue.Enqueue(
            $"check-in e-mail for ticket {ticketCode}",
            (services, ct) => services.GetRequiredService<ITicketEmailService>().SendCheckInAsync(ticketCode, ct));

        return ServiceResult<CheckInResultDto>.Ok(
            new CheckInResultDto(check.Code, check.EventName, check.Row, check.Number, now));
    }

    /* The check-in rules, in one place for both endpoints so their results and texts can't
       differ. Null when there is no such ticket. In order, the first that applies:
       Cancelled (the reason that matters at the door: the event isn't taking place and the ticket
       was refunded, whatever its time or state), AlreadyUsed, TooEarly / Expired (outside the
       entry window, EventClock.GetEntryWindow), otherwise CanEnter. */
    private async Task<TicketCheckDto?> EvaluateAsync(string normalized, DateTime now)
    {
        var ticket = await _db.Tickets.AsNoTracking()
            .Where(t => t.Code == normalized)
            .Select(t => new
            {
                t.Code,
                EventName = t.Event.Name,
                HallName = t.Event.Hall.Name,
                t.Event.StartTime,
                EventStatus = t.Event.Status,
                t.Seat.Row,
                t.Seat.Number,
                BuyerEmail = t.User.Email,
                t.UsedAt
            })
            .SingleOrDefaultAsync();

        if (ticket is null)
        {
            return null;
        }

        // The database (SQLite, MariaDB) doesn't store DateTimeKind; times are saved as UTC.
        var startsAt = AsUtc(ticket.StartTime);

        TicketCheckDto Result(TicketCheckResult result, string message, DateTime? usedAt = null, DateTime? validFrom = null) =>
            new(ticket.Code, ticket.EventName, ticket.HallName, startsAt, ticket.Row, ticket.Number,
                ticket.BuyerEmail, result, message, usedAt, validFrom);

        if (ticket.EventStatus == EventStatus.Cancelled)
        {
            return Result(TicketCheckResult.Cancelled, "Üritus on tühistatud.");
        }

        if (ticket.UsedAt.HasValue)
        {
            var usedAt = AsUtc(ticket.UsedAt.Value);
            return Result(TicketCheckResult.AlreadyUsed, AlreadyUsedMessage(usedAt), usedAt: usedAt);
        }

        /* Outside the entry window the message depends on whether the event is today in venue
           time: "doors open at 18:00" on the day, "valid from 04.12.2026" on an earlier day. */
        var (opens, closes) = _clock.GetEntryWindow(startsAt);
        var eventDay = _clock.LocalDate(startsAt);
        var today = _clock.LocalDate(now);

        if (now < opens)
        {
            var message = eventDay > today
                ? $"Pilet kehtib alles {FormatDate(eventDay)}."
                : $"Liiga vara - uksed avatakse {_clock.ToLocal(opens):HH:mm}.";
            return Result(TicketCheckResult.TooEarly, message, validFrom: opens);
        }

        if (now > closes)
        {
            // An event that ended tonight is "over"; one from an earlier day says which day it was.
            var closedToday = _clock.LocalDate(closes) == today;
            var message = closedToday
                ? "Pilet on aegunud - üritus on lõppenud."
                : $"Pilet on aegunud - üritus oli {FormatDate(eventDay)}.";
            return Result(TicketCheckResult.Expired, message);
        }

        return Result(TicketCheckResult.CanEnter, "Pilet kehtib - võib siseneda.");
    }

    private const string NotFoundMessage = "Piletit ei leitud.";

    // Codes are generated in upper case; accept a hand-typed lower-case one too.
    private static string Normalize(string code)
    {
        return code.Trim().ToUpperInvariant();
    }

    private static DateTime AsUtc(DateTime fromDb)
    {
        return DateTime.SpecifyKind(fromDb, DateTimeKind.Utc);
    }

    private static string FormatDate(DateOnly day)
    {
        return day.ToString("dd.MM.yyyy", CultureInfo.InvariantCulture);
    }

    private static string AlreadyUsedMessage(DateTime usedAt)
    {
        return $"Pilet on juba kasutatud ({usedAt:yyyy-MM-dd HH:mm:ss} UTC).";
    }

    private static ServiceResult<CheckInResultDto> AlreadyUsed(DateTime usedAt)
    {
        // "usedAt" is also sent as its own field, for the client to show in local time.
        return ServiceResult<CheckInResultDto>.Conflict(
            AlreadyUsedMessage(usedAt),
            new Dictionary<string, object?> { ["usedAt"] = usedAt });
    }
}
