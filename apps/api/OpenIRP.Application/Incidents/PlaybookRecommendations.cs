using OpenIRP.Domain.Entities;
using OpenIRP.Domain.Playbooks;
namespace OpenIRP.Application.Incidents;
public sealed record RecommendationRequirement(Guid CapabilityId, string Code, Guid? StepId,
    PlaybookRequirementLevel Level, CapabilityRequirementCoverage Coverage, CapabilityAvailability Availability);
public sealed record PlaybookRecommendation(Guid PlaybookId, Guid VersionId, int VersionNumber, long PlaybookRevision,
    string Title, string Visibility, RequiredCapabilityCoverage RequiredCoverage,
    IReadOnlyList<RecommendationRequirement> Requirements, int Rank);
public sealed record PlaybookRecommendations(Guid OrganizationId, Guid IncidentId, long IncidentRevision,
    string RuleVersion, bool AuthorizesExecution, IReadOnlyList<PlaybookRecommendation> Items);
