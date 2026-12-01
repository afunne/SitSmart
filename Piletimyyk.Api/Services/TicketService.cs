using Microsoft.EntityFrameworkCore;
using Piletimyyk.Api.Data;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Services;

public interface ITicketService
{
    /* The user's tickets: upcoming events first (soonest first), then past events
       (most recent first). */
    Task<IReadOnlyList<TicketDto>> GetForUserAsync(int userId);

    /* PNG QR code of the ticket code. NotFound: no such ticket. Forbidden: the ticket belongs to
       someone else and the caller isn't an admin. */
    Task<ServiceResult<byte[]>> GetQrPngAsync(string code, int userId, bool isAdmin);
}

public class TicketService : ITicketService
{
    private readonly AppDbContext _db;
    private readonly IQrCodeService _qrCodeService;
    private readonly EventClock _clock;

    public TicketService(AppDbContext db, IQrCodeService qrCodeService, EventClock clock)
    {
        _db = db;
        _qrCodeService = qrCodeService;
        _clock = clock;
    }

    public async Task<ServiceResult<byte[]>> GetQrPngAsync(string code, int userId, bool isAdmin)
    {
        // Codes are generated in upper case; accept a hand-typed lower-case one too.
        var normalized = code.Trim().ToUpperInvariant();

        var ticket = await _db.Tickets.AsNoTracking()
            .Where(t => t.Code == normalized)
            .Select(t => new { t.Code, t.UserId })
            .SingleOrDefaultAsync();

        if (ticket is null)
        {
            return ServiceResult<byte[]>.NotFound("Piletit ei leitud.");
        }

        if (ticket.UserId != userId && !isAdmin)
        {
            return ServiceResult<byte[]>.Forbidden("Saad vaadata ainult enda pileteid.");
        }

        return ServiceResult<byte[]>.Ok(_qrCodeService.GeneratePng(ticket.Code));
    }

    public async Task<IReadOnlyList<TicketDto>> GetForUserAsync(int userId)
    {
        var rows = await _db.Tickets.AsNoTracking()
            .Where(t => t.UserId == userId)
            .Select(t => new
            {
                t.Id, t.Code, EventName = t.Event.Name, t.Event.StartTime, HallName = t.Event.Hall.Name,
                t.Seat.Row, t.Seat.Number, t.Price, t.PurchasedAt, t.UsedAt, t.RefundedAt,
                EventStatus = t.Event.Status
            })
            .ToListAsync();

        // The database (SQLite, MariaDB) doesn't store DateTimeKind; times are saved as UTC, so mark
        // them as such (otherwise they serialize without the "Z"). Status is computed here, not in SQL,
        // because it needs the venue time zone.
        var now = DateTime.UtcNow;
        var tickets = rows.Select(t =>
        {
            var startsAt = DateTime.SpecifyKind(t.StartTime, DateTimeKind.Utc);
            DateTime? usedAt = t.UsedAt.HasValue ? DateTime.SpecifyKind(t.UsedAt.Value, DateTimeKind.Utc) : null;
            DateTime? refundedAt = t.RefundedAt.HasValue ? DateTime.SpecifyKind(t.RefundedAt.Value, DateTimeKind.Utc) : null;
            return new TicketDto(
                t.Id, t.Code, t.EventName, startsAt, t.HallName, t.Row, t.Number, t.Price,
                DateTime.SpecifyKind(t.PurchasedAt, DateTimeKind.Utc), usedAt, refundedAt,
                _clock.GetTicketStatus(startsAt, usedAt, now, t.EventStatus == EventStatus.Cancelled));
        }).ToList();

        // Sorted in memory: one user has few tickets, and the two halves sort in
        // opposite directions, which doesn't translate to a single ORDER BY cleanly.
        var upcoming = tickets.Where(t => t.StartsAt >= now)
            .OrderBy(t => t.StartsAt).ThenBy(t => t.Row).ThenBy(t => t.Number);
        var past = tickets.Where(t => t.StartsAt < now)
            .OrderByDescending(t => t.StartsAt).ThenBy(t => t.Row).ThenBy(t => t.Number);

        return upcoming.Concat(past).ToList();
    }
}
