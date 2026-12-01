using System.Collections.Concurrent;

namespace Piletimyyk.Api.Services.Email;

/* At most one resend per ticket per minute, so the button can't be used to flood a mailbox or the
   SMTP server. In memory: a restart forgets it, and that's fine for this. */
public class TicketEmailThrottle
{
    public static readonly TimeSpan Interval = TimeSpan.FromMinutes(1);

    private readonly ConcurrentDictionary<int, DateTime> _lastSent = new();

    /* Takes the ticket's slot for this minute. False (and how long to wait) if it was taken less
       than a minute ago. Taken before sending, so two quick clicks can't both send. */
    public bool TryAcquire(int ticketId, DateTime utcNow, out TimeSpan retryAfter)
    {
        retryAfter = TimeSpan.Zero;

        // Forget old entries now and then, so the dictionary doesn't grow forever.
        if (_lastSent.Count > 1000)
        {
            foreach (var (id, at) in _lastSent)
            {
                if (utcNow - at >= Interval)
                {
                    _lastSent.TryRemove(id, out _);
                }
            }
        }

        while (true)
        {
            if (_lastSent.TryGetValue(ticketId, out var last))
            {
                var wait = last + Interval - utcNow;
                if (wait > TimeSpan.Zero)
                {
                    retryAfter = wait;
                    return false;
                }

                if (_lastSent.TryUpdate(ticketId, utcNow, last))
                {
                    return true;
                }
            }
            else if (_lastSent.TryAdd(ticketId, utcNow))
            {
                return true;
            }
            // Another request changed the entry in between: look again.
        }
    }

    // Gives the slot back when the send failed, so the buyer can try again right away.
    public void Release(int ticketId)
    {
        _lastSent.TryRemove(ticketId, out _);
    }
}
