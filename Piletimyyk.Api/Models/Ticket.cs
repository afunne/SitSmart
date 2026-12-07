namespace Piletimyyk.Api.Models;

public class Ticket
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public int EventId { get; set; }
    public int SeatId { get; set; }
    public int UserId { get; set; }

    // Event price at purchase time; later price changes don't affect sold tickets.
    public decimal Price { get; set; }

    public DateTime PurchasedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UsedAt { get; set; }

    /* When the money was marked as returned (UTC), because the event was cancelled. There are no
       real payments, so a refund is this timestamp plus an e-mail to the buyer. */
    public DateTime? RefundedAt { get; set; }

    /* When the buyer was e-mailed that the ticket expired unused (UTC); null until then. Only
       set once, so POST /api/tickets/notify-expired never sends the same ticket twice. */
    public DateTime? ExpiredNotifiedAt { get; set; }

    public Event Event { get; set; } = null!;
    public Seat Seat { get; set; } = null!;
    public User User { get; set; } = null!;
}
