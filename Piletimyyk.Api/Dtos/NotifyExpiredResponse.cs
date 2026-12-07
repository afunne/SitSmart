namespace Piletimyyk.Api.Dtos;

/* Result of POST /api/tickets/notify-expired: how many e-mails were queued (one per buyer and
   event) and how many tickets they cover. Both 0 when there was nothing new. */
public record NotifyExpiredResponse(int Emails, int Tickets);
