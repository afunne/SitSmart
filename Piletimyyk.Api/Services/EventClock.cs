using Microsoft.Extensions.Options;
using Piletimyyk.Api.Dtos;

namespace Piletimyyk.Api.Services;

/* Converts UTC times to the venue's local time (CheckIn:TimeZone, Europe/Tallinn) and knows the
   entry window of an event. The database and the API keep UTC; the local time zone is only
   needed for "which calendar day is it" and for the times shown in messages. */
public class EventClock
{
    private readonly TimeZoneInfo _timeZone;
    private readonly CheckInOptions _options;

    public EventClock(IOptions<CheckInOptions> options)
    {
        _options = options.Value;
        _timeZone = TimeZoneInfo.FindSystemTimeZoneById(_options.TimeZone);
    }

    // A UTC time as the venue's local time.
    public DateTime ToLocal(DateTime utc)
    {
        return TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), _timeZone);
    }

    // The venue's calendar day of a UTC time.
    public DateOnly LocalDate(DateTime utc)
    {
        return DateOnly.FromDateTime(ToLocal(utc));
    }

    /* When the doors open (start - OpensMinutesBefore) and when check-in closes
       (start + ClosesHoursAfter), both UTC. The window is plain UTC time, so an event at 23:30
       can still be checked in at 00:30 the next day. */
    public (DateTime Opens, DateTime Closes) GetEntryWindow(DateTime eventStartUtc)
    {
        var start = DateTime.SpecifyKind(eventStartUtc, DateTimeKind.Utc);
        return (start.AddMinutes(-_options.OpensMinutesBefore), start.AddHours(_options.ClosesHoursAfter));
    }

    /* Events that started before this UTC time have a closed entry window at utcNow (the same
       rule as GetEntryWindow: closed when utcNow > start + ClosesHoursAfter). For database
       queries, where GetEntryWindow can't be called per row. */
    public DateTime EntryClosedForStartsBefore(DateTime utcNow)
    {
        return utcNow.AddHours(-_options.ClosesHoursAfter);
    }

    /* Cancelled: the event was cancelled (comes first: the ticket is refunded, whatever else).
       Used: it was scanned. Expired: the entry window has closed without a scan. Active: the
       event is today (venue time) or its window is already open. Upcoming: a later day. */
    public TicketStatus GetTicketStatus(DateTime eventStartUtc, DateTime? usedAt, DateTime utcNow, bool eventCancelled = false)
    {
        if (eventCancelled)
        {
            return TicketStatus.Cancelled;
        }

        if (usedAt.HasValue)
        {
            return TicketStatus.Used;
        }

        var (opens, closes) = GetEntryWindow(eventStartUtc);

        if (utcNow > closes)
        {
            return TicketStatus.Expired;
        }

        return utcNow >= opens || LocalDate(eventStartUtc) <= LocalDate(utcNow)
            ? TicketStatus.Active
            : TicketStatus.Upcoming;
    }
}
