namespace Piletimyyk.Api.Dtos;

/* What the door would say about a ticket, from GET /api/tickets/{code}/check: the ticket is NOT
   marked as used. StartsAt, UsedAt and ValidFrom are in UTC. UsedAt is only set for AlreadyUsed,
   ValidFrom (when the doors open) only for TooEarly. Message is the same Estonian text that
   POST /check-in gives for that result. */
public record TicketCheckDto(
    string Code,
    string EventName,
    string HallName,
    DateTime StartsAt,
    int Row,
    int Number,
    string BuyerEmail,
    TicketCheckResult Result,
    string Message,
    DateTime? UsedAt,
    DateTime? ValidFrom);

/* Sent as the name ("CanEnter"), like the other enums. In the order CheckInService checks them:
   the first that applies is the result. */
public enum TicketCheckResult
{
    // The event was cancelled and the ticket refunded (comes first, whatever else is true).
    Cancelled,

    // The ticket was already scanned at the door.
    AlreadyUsed,

    // The doors haven't opened yet (CheckIn:OpensMinutesBefore before the start).
    TooEarly,

    // Check-in has closed (CheckIn:ClosesHoursAfter after the start) without a scan.
    Expired,

    // The ticket would be let in now.
    CanEnter
}
