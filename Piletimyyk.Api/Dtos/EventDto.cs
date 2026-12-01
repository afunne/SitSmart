using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Dtos;

/* StartsAt is in UTC. HallType is the type of the event's hall. Status is Cancelled once an admin
   has cancelled it: no more reservations, sales or check-ins. */
public record EventDto(
    int Id,
    string Name,
    string Description,
    string? ImageUrl,
    DateTime StartsAt,
    int HallId,
    string HallName,
    HallType HallType,
    decimal Price,
    int TotalSeats,
    EventStatus Status);
