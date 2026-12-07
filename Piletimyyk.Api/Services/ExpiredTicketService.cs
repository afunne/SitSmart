using Microsoft.EntityFrameworkCore;
using Piletimyyk.Api.Data;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;
using Piletimyyk.Api.Services.Email;

namespace Piletimyyk.Api.Services;

public interface IExpiredTicketService
{
    /* Finds tickets that expired unused and haven't been e-mailed about yet: not used, not refunded,
       the event not cancelled, its entry window closed (EventClock). Marks them ExpiredNotifiedAt
       and queues one e-mail per buyer and event. There is no refund: only a cancelled event is
       refunded. Called by the worker on every tick; a second call sends nothing new. */
    Task<NotifyExpiredResponse> NotifyExpiredAsync();
}

public class ExpiredTicketService : IExpiredTicketService
{
    private readonly AppDbContext _db;
    private readonly EventClock _clock;
    private readonly IEmailQueue _emailQueue;

    public ExpiredTicketService(AppDbContext db, EventClock clock, IEmailQueue emailQueue)
    {
        _db = db;
        _clock = clock;
        _emailQueue = emailQueue;
    }

    public async Task<NotifyExpiredResponse> NotifyExpiredAsync()
    {
        /* A transaction like ReleaseExpiredAsync: nothing else can change these tickets between the
           query and SaveChanges (e.g. an admin cancelling the event, which refunds them), so a
           ticket is never both refunded and told "no refund". */
        await using var transaction = await _db.Database.BeginTransactionAsync();

        var now = DateTime.UtcNow;
        var startedBefore = _clock.EntryClosedForStartsBefore(now);

        var tickets = await _db.Tickets
            .Where(t => t.UsedAt == null
                && t.RefundedAt == null
                && t.ExpiredNotifiedAt == null
                && t.Event.Status != EventStatus.Cancelled
                && t.Event.StartTime < startedBefore)
            .ToListAsync();

        if (tickets.Count == 0)
        {
            return new NotifyExpiredResponse(0, 0);
        }

        foreach (var ticket in tickets)
        {
            ticket.ExpiredNotifiedAt = now;
        }

        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        // Only after the commit, so an e-mail never goes out for a change that was rolled back.
        // Each job gets its ticket ids, so it lists exactly the tickets marked here.
        var groups = tickets
            .GroupBy(t => new { t.UserId, t.EventId })
            .Select(g => (g.Key.UserId, g.Key.EventId, TicketIds: g.Select(t => t.Id).ToList()))
            .ToList();

        foreach (var (userId, eventId, ticketIds) in groups)
        {
            _emailQueue.Enqueue(
                $"expired tickets of event {eventId} to user {userId}",
                (services, ct) => services.GetRequiredService<IExpiredTicketEmailService>()
                    .SendAsync(userId, ticketIds, ct));
        }

        return new NotifyExpiredResponse(groups.Count, tickets.Count);
    }
}
