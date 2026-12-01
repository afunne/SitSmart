namespace Piletimyyk.Api.Dtos;

// What cancelling an event refunded: how many tickets, and their prices added up.
public record CancelEventResultDto(int RefundedTickets, decimal RefundedTotal);
