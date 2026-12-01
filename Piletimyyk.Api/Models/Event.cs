namespace Piletimyyk.Api.Models;

public class Event
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? ImageUrl { get; set; }
    public DateTime StartTime { get; set; }
    public decimal Price { get; set; }
    public int HallId { get; set; }

    public EventStatus Status { get; set; } = EventStatus.Active;

    // When an admin cancelled it (UTC); null while it's active.
    public DateTime? CancelledAt { get; set; }

    public Hall Hall { get; set; } = null!;
}
