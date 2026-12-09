using System.Threading.Channels;
using OpenIRP.Application.Identity;

namespace OpenIRP.Api.Services;

// Bounded memory-only queue: no password, reset token or original message is stored.
// Generic HTTP acceptance never depends on account existence or SMTP latency.
public sealed class AccountRecoveryDispatcher(IServiceScopeFactory scopes, ILogger<AccountRecoveryDispatcher> logger) : BackgroundService
{
    private readonly Channel<string> queue = Channel.CreateBounded<string>(
        new BoundedChannelOptions(64) { SingleReader = true, FullMode = BoundedChannelFullMode.DropWrite });

    public void Request(string email)
    {
        if (email.Length <= 254) queue.Writer.TryWrite(email);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await foreach (var email in queue.Reader.ReadAllAsync(stoppingToken))
            {
                try
                {
                    using var scope = scopes.CreateScope();
                    await scope.ServiceProvider.GetRequiredService<IAccountAccessService>()
                        .RecoverAsync(new(email), stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception)
                {
                    // The address and the exception text are omitted on purpose: they may identify the account.
                    logger.LogWarning("No se pudo procesar una solicitud de recuperación de acceso.");
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
        }
    }
}
