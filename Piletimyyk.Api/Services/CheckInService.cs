using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Piletimyyk.Api.Data;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Services;

public interface ICheckInService
{
    /* Marks the ticket as used. NotFound: no such ticket. Conflict: the event was cancelled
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

    public CheckInService(AppDbContext db, EventClock clock)
    {
        _db = db;
        _clock = clock;
    }

    public async Task<ServiceResult<CheckInResultDto>> CheckInAsync(string code)
    {
        // Codes are generated in upper case; accept a hand-typed lower-case one too.
        var normalized = code.Trim().ToUpperInvariant();
        var now = DateTime.UtcNow;

        var ticket = await _db.Tickets.AsNoTracking()
            .Where(t => t.Code == normalized)
            .Select(t => new
            {
                t.Code,
                EventName = t.Event.Name,
                t.Event.StartTime,
                EventStatus = t.Event.Status,
                t.Seat.Row,
                t.Seat.Number,
                t.UsedAt
            })
            .SingleOrDefaultAsync();

        if (ticket is null)
        {
            return ServiceResult<CheckInResultDto>.NotFound("Piletit ei leitud.");
        }

        // First, because it's the reason that matters at the door: the event isn't taking place
        // and the ticket was refunded, whatever its time or state.
        if (ticket.EventStatus == EventStatus.Cancelled)
        {
            return ServiceResult<CheckInResultDto>.Conflict(
                "Üritus on tühistatud.",
                new Dictionary<string, object?> { ["reason"] = "Cancelled" });
        }

        if (ticket.UsedAt.HasValue)
        {
            return AlreadyUsed(ticket.UsedAt.Value);
        }

        var outsideWindow = CheckEntryWindow(ticket.StartTime, now);
        if (outsideWindow is not null)
        {
            return outsideWindow;
        }

        // A single conditional UPDATE instead of read-then-save: if two controllers scan the
        // same ticket at once, the database lets only one of them change UsedAt from null, and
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
            return AlreadyUsed(usedAt!.Value);
        }

        return ServiceResult<CheckInResultDto>.Ok(
            new CheckInResultDto(ticket.Code, ticket.EventName, ticket.Row, ticket.Number, now));
    }

    /* Null when now is inside the event's entry window (EventClock.GetEntryWindow), otherwise
       the 422 to return. The message depends on whether the event is today in venue time:
       "doors open at 18:00" on the day, "valid from 04.12.2026" on an earlier day. */
    private ServiceResult<CheckInResultDto>? CheckEntryWindow(DateTime eventStartUtc, DateTime now)
    {
        var (opens, closes) = _clock.GetEntryWindow(eventStartUtc);
        var eventDay = _clock.LocalDate(eventStartUtc);
        var today = _clock.LocalDate(now);

        if (now < opens)
        {
            var message = eventDay > today
                ? $"Pilet kehtib alles {FormatDate(eventDay)}."
                : $"Liiga vara - uksed avatakse {_clock.ToLocal(opens):HH:mm}.";
            return ServiceResult<CheckInResultDto>.Unprocessable(
                message,
                new Dictionary<string, object?> { ["reason"] = "TooEarly", ["validFrom"] = opens });
        }

        if (now > closes)
        {
            // An event that ended tonight is "over"; one from an earlier day says which day it was.
            var closedToday = _clock.LocalDate(closes) == today;
            var message = closedToday
                ? "Pilet on aegunud - üritus on lõppenud."
                : $"Pilet on aegunud - üritus oli {FormatDate(eventDay)}.";
            return ServiceResult<CheckInResultDto>.Unprocessable(
                message,
                new Dictionary<string, object?> { ["reason"] = "Expired" });
        }

        return null;
    }

    private static string FormatDate(DateOnly day)
    {
        return day.ToString("dd.MM.yyyy", CultureInfo.InvariantCulture);
    }

    private static ServiceResult<CheckInResultDto> AlreadyUsed(DateTime usedAtFromDb)
    {
        // The database (SQLite, MariaDB) doesn't store DateTimeKind; the time was saved as UTC.
        var usedAt = DateTime.SpecifyKind(usedAtFromDb, DateTimeKind.Utc);
        // "usedAt" is also sent as its own field, for the client to show in local time.
        return ServiceResult<CheckInResultDto>.Conflict(
            $"Pilet on juba kasutatud ({usedAt:yyyy-MM-dd HH:mm:ss} UTC).",
            new Dictionary<string, object?> { ["usedAt"] = usedAt });
    }
}
