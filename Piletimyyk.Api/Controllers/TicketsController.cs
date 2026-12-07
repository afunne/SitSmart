using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;
using Piletimyyk.Api.Services;
using Piletimyyk.Api.Services.Email;

namespace Piletimyyk.Api.Controllers;

/* Buyers see the tickets they have bought and can e-mail them to themselves again; owners and
   admins can get a ticket's QR code; controllers look a ticket up and check it in at the door;
   the worker (Service) has buyers of expired tickets e-mailed. */
[ApiController]
[Route("api/tickets")]
// Roles are set per action: a class-level role would also apply to every action and can't be
// loosened there.
[Authorize]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public class TicketsController : ControllerBase
{
    private readonly ITicketService _ticketService;
    private readonly ICheckInService _checkInService;
    private readonly ITicketEmailService _ticketEmailService;
    private readonly IExpiredTicketService _expiredTicketService;

    public TicketsController(
        ITicketService ticketService,
        ICheckInService checkInService,
        ITicketEmailService ticketEmailService,
        IExpiredTicketService expiredTicketService)
    {
        _ticketService = ticketService;
        _checkInService = checkInService;
        _ticketEmailService = ticketEmailService;
        _expiredTicketService = expiredTicketService;
    }

    // The caller's tickets: upcoming events first (soonest first), then past ones.
    [HttpGet("my")]
    [Authorize(Roles = Roles.Buyer)]
    [ProducesResponseType(typeof(IReadOnlyList<TicketDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<TicketDto>>> GetMine()
    {
        return Ok(await _ticketService.GetForUserAsync(User.GetRequiredUserId()));
    }

    // QR code of the ticket code as a PNG. Only for the ticket's owner or an admin.
    [HttpGet("{code}/qr")]
    [Produces("image/png", "application/problem+json")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK, "image/png")]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound, "application/problem+json")]
    public async Task<IActionResult> GetQr(string code)
    {
        var result = await _ticketService.GetQrPngAsync(code, User.GetRequiredUserId(), User.IsInRole(Roles.Admin));
        return this.ToFileResult(result, "image/png");
    }

    /* Sends the ticket (with its QR code) to the owner's e-mail again: 202 with the address.
       403 for someone else's ticket, 429 if it was sent less than a minute ago,
       503 if e-mail is off or the SMTP server failed. */
    [HttpPost("{code}/email")]
    [Authorize(Roles = Roles.Buyer)]
    [ProducesResponseType(typeof(TicketEmailSentDto), StatusCodes.Status202Accepted)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<TicketEmailSentDto>> ResendEmail(string code, CancellationToken cancellationToken)
    {
        var result = await _ticketEmailService.ResendAsync(code, User.GetRequiredUserId(), cancellationToken);
        return this.ToAcceptedResult(result);
    }

    /* E-mails buyers whose tickets expired unused (one e-mail per buyer and event, queued) and
       marks those tickets, so each is e-mailed once. Called by the worker on every tick. */
    [HttpPost("notify-expired")]
    [Authorize(Roles = Roles.Service)]
    [ProducesResponseType(typeof(NotifyExpiredResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<NotifyExpiredResponse>> NotifyExpired()
    {
        return Ok(await _expiredTicketService.NotifyExpiredAsync());
    }

    /* What check-in would say about the ticket now, WITHOUT marking it used: 200 with the result
       ("CanEnter", "AlreadyUsed", "TooEarly", "Expired" or "Cancelled") and its message for any
       existing ticket, 404 for an unknown code. Same rules and texts as POST check-in. */
    [HttpGet("{code}/check")]
    [Authorize(Roles = Roles.Controller)]
    [ProducesResponseType(typeof(TicketCheckDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TicketCheckDto>> Check(string code)
    {
        return this.ToActionResult(await _checkInService.CheckAsync(code));
    }

    /* Marks the ticket as used. 409 if it was already used (the message says when),
       422 if it's outside the entry window (reason "TooEarly" or "Expired"). */
    [HttpPost("{code}/check-in")]
    [Authorize(Roles = Roles.Controller)]
    [ProducesResponseType(typeof(CheckInResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<CheckInResultDto>> CheckIn(string code)
    {
        return this.ToActionResult(await _checkInService.CheckInAsync(code));
    }
}
