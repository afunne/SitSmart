using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Dtos;

/* Sales figures for one event. Sold + Reserved + Free = TotalSeats. Reserved counts only active
   holds (ExpiresAt in the future) on seats that aren't sold. FillPercent is Sold / TotalSeats
   × 100 with one decimal. Revenue is the sum of the prices of the tickets that were NOT refunded;
   Refunded and RefundedTotal are the refunded tickets (all of them, for a cancelled event). */
public record EventStatsDto(
    int EventId,
    string Name,
    EventStatus Status,
    int TotalSeats,
    int Sold,
    int Reserved,
    int Free,
    int CheckedIn,
    decimal FillPercent,
    decimal Revenue,
    int Refunded,
    decimal RefundedTotal);
