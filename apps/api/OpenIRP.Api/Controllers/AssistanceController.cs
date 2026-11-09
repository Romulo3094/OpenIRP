using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OpenIRP.Application.Assistance;
namespace OpenIRP.Api.Controllers;

[Authorize,ApiController,ResponseCache(NoStore=true,Location=ResponseCacheLocation.None)]
[Route("api/organizations/{organization:guid}/incidents/{incident:guid}/executions/{execution:guid}/tasks/{task:guid}")]
public sealed class AssistanceController(IAssistanceService service):ControllerBase
{
    private Guid Actor=>Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    [HttpGet("assistance-context")]
    public async Task<ActionResult<AssistanceContext>> Context(Guid organization,Guid incident,Guid execution,Guid task,CancellationToken ct)=>
        Ok(await service.AssistanceContextAsync(Actor,organization,incident,execution,task,ct));
    [HttpPost("assistance")]
    public async Task<ActionResult<AssistanceAssessmentItem>> Explain(Guid organization,Guid incident,Guid execution,Guid task,ExplainStep request,CancellationToken ct)=>
        Ok(await service.ExplainStepAsync(Actor,organization,incident,execution,task,request,ct));
    [HttpGet("adaptation-context")]
    public async Task<ActionResult<AssistanceContext>> AdaptationContext(Guid organization,Guid incident,Guid execution,Guid task,CancellationToken ct)=>
        Ok(await service.AdaptationContextAsync(Actor,organization,incident,execution,task,ct));
    [HttpPost("adaptation")]
    public async Task<ActionResult<AssistanceAssessmentItem>> Adapt(Guid organization,Guid incident,Guid execution,Guid task,AdaptStep request,CancellationToken ct)=>
        Ok(await service.AdaptStepAsync(Actor,organization,incident,execution,task,request,ct));
    [HttpGet("assistance-assessments/{assessment:guid}")]
    public async Task<ActionResult<AssistanceAssessmentItem>> Assessment(Guid organization,Guid incident,Guid execution,Guid task,Guid assessment,CancellationToken ct) =>
        Ok(await service.AssistanceAssessmentAsync(Actor,organization,incident,execution,task,assessment,ct));
    [HttpPost("assistance-assessments/{assessment:guid}/review")]
    public async Task<ActionResult<AssistanceReviewItem>> Review(Guid organization,Guid incident,Guid execution,Guid task,Guid assessment,ReviewAssistance request,CancellationToken ct) =>
        Ok(await service.ReviewAssistanceAsync(Actor,organization,incident,execution,task,assessment,request,ct));
    [HttpGet("assistance-assessments")]
    public async Task<ActionResult<AssistanceAssessmentPage>> History(Guid organization,Guid incident,Guid execution,Guid task,int skip=0,int limit=50,CancellationToken ct=default)=>
        Ok(await service.AssistanceHistoryAsync(Actor,organization,incident,execution,task,skip,limit,ct));
}
