using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OpenIRP.Application.Assistance;
namespace OpenIRP.Api.Controllers;

[Authorize,ApiController,ResponseCache(NoStore=true,Location=ResponseCacheLocation.None)]
[Route("api/organizations/{organization:guid}/incidents/{incident:guid}")]
public sealed class IncidentSummariesController(IAssistanceService service):ControllerBase
{
    private Guid Actor=>Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    [HttpGet("summary-context")]
    public async Task<ActionResult<IncidentSummaryContext>> Context(Guid organization,Guid incident,CancellationToken ct)=>Ok(await service.SummaryContextAsync(Actor,organization,incident,ct));
    [HttpPost("summaries")]
    public async Task<ActionResult<IncidentSummaryAssessmentItem>> Summarize(Guid organization,Guid incident,SummarizeIncident request,CancellationToken ct)=>Ok(await service.SummarizeIncidentAsync(Actor,organization,incident,request,ct));
    [HttpGet("summaries")]
    public async Task<ActionResult<IncidentSummaryPage>> History(Guid organization,Guid incident,int skip=0,int limit=50,CancellationToken ct=default)=>Ok(await service.SummaryHistoryAsync(Actor,organization,incident,skip,limit,ct));
    [HttpGet("summaries/{assessment:guid}")]
    public async Task<ActionResult<IncidentSummaryAssessmentItem>> Assessment(Guid organization,Guid incident,Guid assessment,CancellationToken ct)=>Ok(await service.SummaryAssessmentAsync(Actor,organization,incident,assessment,ct));
    [HttpPost("summaries/{assessment:guid}/review")]
    public async Task<ActionResult<IncidentSummaryReviewItem>> Review(Guid organization,Guid incident,Guid assessment,ReviewIncidentSummary request,CancellationToken ct)=>Ok(await service.ReviewSummaryAsync(Actor,organization,incident,assessment,request,ct));
}
