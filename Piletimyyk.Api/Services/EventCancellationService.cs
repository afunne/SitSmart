using Microsoft.EntityFrameworkCore;
using Piletimyyk.Api.Data;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;
using Piletimyyk.Api.Services.Email;
using Piletimyyk.Api.WebSockets;

namespace Piletimyyk.Api.Services;

public interface IEventCancellationService
{
    /* Cancels an event that hasn't started: marks it Cancelled, refunds all its tickets (there are
       no real payments, so RefundedAt is set and each buyer gets one e-mail) and deletes its holds.
       NotFound: no such event. Conflict: already cancelled, or it has already started. */
    Task<ServiceResult<CancelEventResultDto>> CancelAsync(int eventId);
}

public class EventCancellationService : IEventCancellationService
{
    private readonly AppDbContext _db;
    private readonly ISeatNotifier _notifier;
    private readonly IEmailQueue _emailQueue;

    public EventCancellationService(AppDbContext db, ISeatNotifier notifier, IEmailQueue emailQueue)
    {
        _db = db;
        _notifier = notifier;
        _emailQueue = emailQueue;
    }

    public async Task<ServiceResult<CancelEventResultDto>> CancelAsync(int eventId)
    {
        // BEGIN IMMEDIATE on SQLite (see ReservationService): a purchase or a reservation running at
        // the same time waits for this to commit and then sees the event as cancelled, so no ticket
        // can be sold after the refunds were counted.
        await using var transaction = await _db.Database.BeginTransactionAsync();

        var ev = await _db.Events.SingleOrDefaultAsync(e => e.Id == eventId);
        if (ev is null)
        {
            return ServiceResult<CancelEventResultDto>.NotFound($"Üritust {eventId} ei leitud.");
        }

        if (ev.Status == EventStatus.Cancelled)
        {
            return ServiceResult<CancelEventResultDto>.Conflict("Üritus on juba tühistatud.");
        }

        var now = DateTime.UtcNow;
        if (ev.StartTime <= now)
        {
            return ServiceResult<CancelEventResultDto>.Conflict("Alanud või toimunud üritust ei saa tühistada.");
        }

        var tickets = await _db.Tickets.Where(t => t.EventId == eventId).ToListAsync();
        var reservations = await _db.Reservations.Where(r => r.EventId == eventId).ToListAsync();

        // One SaveChanges: the event, the refunds and the deleted holds change together or not at all.
        ev.Status = EventStatus.Cancelled;
        ev.CancelledAt = now;
        foreach (var ticket in tickets)
        {
            ticket.RefundedAt = now;
        }
        _db.Reservations.RemoveRange(reservations);

        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        // Only after the commit, like every other seat message: open seat maps drop the holds.
        foreach (var reservation in reservations)
        {
            await _notifier.SeatReleasedAsync(eventId, reservation.SeatId);
        }

        // One e-mail per buyer, however many tickets they had, in the background: a failed e-mail
        // is logged by the queue and doesn't undo the cancel.
        foreach (var userId in tickets.Select(t => t.UserId).Distinct())
        {
            _emailQueue.Enqueue(
                $"cancellation of event {eventId} to user {userId}",
                (services, ct) => services.GetRequiredService<ICancellationEmailService>().SendAsync(eventId, userId, ct));
        }

        return ServiceResult<CancelEventResultDto>.Ok(
            new CancelEventResultDto(tickets.Count, tickets.Sum(t => t.Price)));
    }
}
