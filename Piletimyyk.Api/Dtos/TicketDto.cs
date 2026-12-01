namespace Piletimyyk.Api.Dtos;

/* StartsAt, PurchasedAt, UsedAt and RefundedAt are in UTC. UsedAt is null until the ticket is
   scanned; RefundedAt is set when the event was cancelled. Status says whether the ticket can be
   used today (see EventClock.GetTicketStatus). */
public record TicketDto(
    int Id,
    string Code,
    string EventName,
    DateTime StartsAt,
    string HallName,
    int Row,
    int Number,
    decimal Price,
    DateTime PurchasedAt,
    DateTime? UsedAt,
    DateTime? RefundedAt,
    TicketStatus Status);

// Sent as the name ("Active"), like the other enums.
public enum TicketStatus
{
    // The event is today (venue time), its entry window hasn't closed, and the ticket hasn't been scanned.
    Active,

    // The event is on a later day.
    Upcoming,

    // The ticket was scanned at the door.
    Used,

    // The entry window has closed (CheckIn:ClosesHoursAfter) and the ticket was never scanned.
    Expired,

    // The event was cancelled and the ticket refunded; it's no longer valid.
    Cancelled
}
