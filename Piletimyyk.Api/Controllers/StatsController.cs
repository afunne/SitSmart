using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Piletimyyk.Api.Dtos;
using Piletimyyk.Api.Models;
using Piletimyyk.Api.Services;

namespace Piletimyyk.Api.Controllers;

/* Sales statistics: one event (admins, and controllers for the counters on their check-in page),
   or all events (admins only). */
[ApiController]
[Route("api")]
// Roles are set per action: a class-level role would also apply to every action and can't be
// loosened there.
[Authorize]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public class StatsController : ControllerBase
{
    private readonly IStatsService _statsService;

    public StatsController(IStatsService statsService)
    {
        _statsService = statsService;
    }

    [HttpGet("events/{id:int}/stats")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.Controller}")]
    [ProducesResponseType(typeof(EventStatsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EventStatsDto>> GetEventStats(int id)
    {
        return this.ToActionResult(await _statsService.GetEventStatsAsync(id));
    }

    // Not "stats/events": ad-blocker lists block that path as a tracker, and the admin page then fails.
    [HttpGet("events/stats")]
    [Authorize(Roles = Roles.Admin)]
    [ProducesResponseType(typeof(IReadOnlyList<EventStatsDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<EventStatsDto>>> GetAllStats()
    {
        return Ok(await _statsService.GetAllStatsAsync());
    }
}
