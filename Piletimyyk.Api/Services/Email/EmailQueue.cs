using System.Threading.Channels;

namespace Piletimyyk.Api.Services.Email;

/* E-mails that are sent after the response, so a purchase (or a cancel) never waits for the SMTP
   server and never fails because of it. Each job gets its own DI scope (its own AppDbContext),
   because the request that queued it may already be finished. */
public interface IEmailQueue
{
    // Queues the job; it runs in the background, and an exception from it is only logged.
    void Enqueue(string description, Func<IServiceProvider, CancellationToken, Task> job);
}

public class EmailQueue : IEmailQueue
{
    private readonly Channel<(string Description, Func<IServiceProvider, CancellationToken, Task> Job)> _channel =
        Channel.CreateUnbounded<(string, Func<IServiceProvider, CancellationToken, Task>)>(new UnboundedChannelOptions { SingleReader = true });

    public void Enqueue(string description, Func<IServiceProvider, CancellationToken, Task> job)
    {
        _channel.Writer.TryWrite((description, job));
    }

    public IAsyncEnumerable<(string Description, Func<IServiceProvider, CancellationToken, Task> Job)> ReadAllAsync(
        CancellationToken cancellationToken) => _channel.Reader.ReadAllAsync(cancellationToken);
}

// Runs the queued e-mail jobs one by one for as long as the API runs.
public class EmailQueueWorker : BackgroundService
{
    private readonly EmailQueue _queue;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<EmailQueueWorker> _logger;

    public EmailQueueWorker(EmailQueue queue, IServiceScopeFactory scopeFactory, ILogger<EmailQueueWorker> logger)
    {
        _queue = queue;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var (description, job) in _queue.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = _scopeFactory.CreateAsyncScope();
                await job(scope.ServiceProvider, stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
            {
                _logger.LogError(ex, "E-mail could not be sent: {Description}", description);
            }
        }
    }
}
