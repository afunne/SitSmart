using Microsoft.Extensions.Options;
using Piletimyyk.Api.Dtos;

namespace Piletimyyk.Api.Services;

/* Converts UTC times to the venue's local time (CheckIn:TimeZone, Europe/Tallinn) and decides
   on which day a ticket is valid. The database and the API keep UTC; only "which calendar day
   is it" needs the local time zone, because a 23:30 event is "today" in Tallinn while it may
   already be tomorrow in UTC (or the other way around). */
public class EventClock
{
    private readonly TimeZoneInfo _timeZone;

    public EventClock(IOptions<CheckInOptions> options)
    {
        _timeZone = TimeZoneInfo.FindSystemTimeZoneById(options.Value.TimeZone);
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

    // Midnight at the start of a local calendar day, as UTC.
    public DateTime StartOfLocalDayUtc(DateOnly day)
    {
        var local = DateTime.SpecifyKind(day.ToDateTime(TimeOnly.MinValue), DateTimeKind.Unspecified);
        return TimeZoneInfo.ConvertTimeToUtc(local, _timeZone);
    }

    /* Used: it was scanned. Otherwise by the event's local day compared to today:
       same day Active, a later day Upcoming, an earlier day Expired. */
    public TicketStatus GetTicketStatus(DateTime eventStartUtc, DateTime? usedAt, DateTime utcNow)
    {
        if (usedAt.HasValue)
        {
            return TicketStatus.Used;
        }

        var eventDay = LocalDate(eventStartUtc);
        var today = LocalDate(utcNow);

        if (eventDay > today)
        {
            return TicketStatus.Upcoming;
        }

        return eventDay == today ? TicketStatus.Active : TicketStatus.Expired;
    }
}
