namespace Piletimyyk.Api.Models;

/* Whether the event still takes place. Stored and sent as the name ("Cancelled"), like HallType.
   A cancelled event stays in the database with its tickets, which are then refunded. */
public enum EventStatus
{
    Active,
    Cancelled
}
