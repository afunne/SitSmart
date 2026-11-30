using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Dtos;

// Seats are ordered by row, then by number. HallType is the type of the event's hall.
public record SeatMapDto(
    int EventId,
    string HallName,
    HallType HallType,
    int Rows,
    int SeatsPerRow,
    IReadOnlyList<SeatDto> Seats);
