namespace OpenIRP.Application.Operations;

public sealed record DependencyReadiness(string Status, bool Required);
public sealed record OperationalReadiness(string Status, string Service,
    IReadOnlyDictionary<string, DependencyReadiness> Dependencies);
public interface IOperationalReadiness
{
    Task<OperationalReadiness> CheckAsync(CancellationToken ct = default);
}
