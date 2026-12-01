using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;
using Piletimyyk.Api.Services;

namespace Piletimyyk.Api.Controllers;

// Anyone can browse events; only admins can create, change, cancel or delete them.
[ApiController]
[Route("api/events")]
[Authorize(Roles = Roles.Admin)]
public class EventsController : ControllerBase
{
    private readonly IEventService _eventService;
    private readonly ISeatService _seatService;
    private readonly IEventCancellationService _cancellationService;

    public EventsController(IEventService eventService, ISeatService seatService, IEventCancellationService cancellationService)
    {
        _eventService = eventService;
        _seatService = seatService;
        _cancellationService = cancellationService;
    }

    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(IReadOnlyList<EventDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<EventDto>>> GetAll()
    {
        return Ok(await _eventService.GetAllAsync());
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(EventDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EventDto>> GetById(int id)
    {
        return this.ToActionResult(await _eventService.GetByIdAsync(id));
    }

    /* Seat map with the state of every seat. With a valid token, the caller's own
       reservations are shown as "Mine"; without one (or with an invalid one) the
       request is treated as anonymous. */
    [HttpGet("{id:int}/seats")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(SeatMapDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SeatMapDto>> GetSeats(int id)
    {
        return this.ToActionResult(await _seatService.GetSeatMapAsync(id, User.GetUserId()));
    }

    [HttpPost]
    [ProducesResponseType(typeof(EventDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<EventDto>> Create(CreateEventRequest request)
    {
        var result = await _eventService.CreateAsync(request);
        return this.ToCreatedResult(result, nameof(GetById), ev => new { id = ev.Id });
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(EventDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<EventDto>> Update(int id, UpdateEventRequest request)
    {
        return this.ToActionResult(await _eventService.UpdateAsync(id, request));
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int id)
    {
        return this.ToNoContentResult(await _eventService.DeleteAsync(id));
    }

    /* Cancels an event that hasn't started: all its tickets are refunded and every buyer gets one
       e-mail. 409 if it's already cancelled or has started. Unlike DELETE, it works with sold tickets. */
    [HttpPost("{id:int}/cancel")]
    [ProducesResponseType(typeof(CancelEventResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CancelEventResultDto>> Cancel(int id)
    {
        return this.ToActionResult(await _cancellationService.CancelAsync(id));
    }
}
