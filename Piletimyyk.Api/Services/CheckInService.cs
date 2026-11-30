using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Piletimyyk.Api.Data;
using Piletimyyk.Api.Dtos;

namespace Piletimyyk.Api.Services;

public interface ICheckInService
{
    /* Marks the ticket as used. NotFound: no such ticket. Conflict: it was already used
       (the message includes when, and ErrorData["usedAt"] has the UTC time).
       Unprocessable: the event is not today in venue time; ErrorData["reason"] is "TooEarly"
       (with "validFrom", UTC) or "Expired". The ticket stays unused in both cases. */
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
                t.Seat.Row,
                t.Seat.Number,
                t.UsedAt
            })
            .SingleOrDefaultAsync();

        if (ticket is null)
        {
            return ServiceResult<CheckInResultDto>.NotFound("Piletit ei leitud.");
        }

        if (ticket.UsedAt.HasValue)
        {
            return AlreadyUsed(ticket.UsedAt.Value);
        }

        var wrongDay = CheckEventDay(ticket.StartTime, now);
        if (wrongDay is not null)
        {
            return wrongDay;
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

    // Null when the event is today in venue time, otherwise the 422 to return.
    private ServiceResult<CheckInResultDto>? CheckEventDay(DateTime eventStartUtc, DateTime now)
    {
        var eventDay = _clock.LocalDate(eventStartUtc);
        var today = _clock.LocalDate(now);
        var date = eventDay.ToString("dd.MM.yyyy", CultureInfo.InvariantCulture);

        if (eventDay > today)
        {
            return ServiceResult<CheckInResultDto>.Unprocessable(
                $"Pilet kehtib alles {date}.",
                new Dictionary<string, object?>
                {
                    ["reason"] = "TooEarly",
                    ["validFrom"] = _clock.StartOfLocalDayUtc(eventDay)
                });
        }

        if (eventDay < today)
        {
            return ServiceResult<CheckInResultDto>.Unprocessable(
                $"Pilet on aegunud - üritus oli {date}.",
                new Dictionary<string, object?> { ["reason"] = "Expired" });
        }

        return null;
    }

    private static ServiceResult<CheckInResultDto> AlreadyUsed(DateTime usedAtFromDb)
    {
        // SQLite doesn't store DateTimeKind; the time was saved as UTC.
        var usedAt = DateTime.SpecifyKind(usedAtFromDb, DateTimeKind.Utc);
        // "usedAt" is also sent as its own field, for the client to show in local time.
        return ServiceResult<CheckInResultDto>.Conflict(
            $"Pilet on juba kasutatud ({usedAt:yyyy-MM-dd HH:mm:ss} UTC).",
            new Dictionary<string, object?> { ["usedAt"] = usedAt });
    }
}
