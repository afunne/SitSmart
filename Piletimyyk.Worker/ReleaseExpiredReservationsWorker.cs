using Microsoft.Extensions.Options;

namespace Piletimyyk.Worker;

/* Two jobs on every tick (once at startup, then every Worker:IntervalSeconds): asks the API to
   release expired seat holds, then to e-mail buyers whose tickets expired unused. Each job is
   tried on its own: a failure is logged and doesn't stop the other job, and the next tick tries
   again; the worker never stops because of it. */
public class ReleaseExpiredReservationsWorker(
    PiletimyykApiClient api,
    IOptions<WorkerSettings> settings,
    ILogger<ReleaseExpiredReservationsWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var interval = TimeSpan.FromSeconds(settings.Value.IntervalSeconds);
        logger.LogInformation(
            "Releasing expired reservations and e-mailing expired tickets every {Interval}.", interval);

        using var timer = new PeriodicTimer(interval);
        try
        {
            do
            {
                await ReleaseExpiredAsync(stoppingToken);
                await NotifyExpiredTicketsAsync(stoppingToken);
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Host is shutting down.
        }
    }

    private async Task ReleaseExpiredAsync(CancellationToken stoppingToken)
    {
        try
        {
            var result = await api.ReleaseExpiredAsync(stoppingToken);

            if (result.ReleasedCount == 0)
            {
                logger.LogDebug("Released 0 expired reservation(s).");
                return;
            }

            logger.LogInformation("Released {Count} expired reservation(s).", result.ReleasedCount);
            foreach (var seat in result.Seats)
            {
                logger.LogInformation("  Event {EventId}: row {Row}, seat {Number}",
                    seat.EventId, seat.Row, seat.Number);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            throw; // Shutting down: let ExecuteAsync stop the loop.
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Releasing expired reservations failed; will retry on the next tick.");
        }
    }

    private async Task NotifyExpiredTicketsAsync(CancellationToken stoppingToken)
    {
        try
        {
            var result = await api.NotifyExpiredTicketsAsync(stoppingToken);

            if (result.Emails > 0)
            {
                logger.LogInformation("Expired ticket e-mails: {Emails} ({Tickets} tickets)", result.Emails, result.Tickets);
            }
            else
            {
                logger.LogDebug("Expired ticket e-mails: {Emails} ({Tickets} tickets)", result.Emails, result.Tickets);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            throw; // Shutting down: let ExecuteAsync stop the loop.
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "E-mailing expired tickets failed; will retry on the next tick.");
        }
    }
}
