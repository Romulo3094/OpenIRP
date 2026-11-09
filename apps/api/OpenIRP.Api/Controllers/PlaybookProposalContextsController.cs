using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OpenIRP.Application.Assistance;
namespace OpenIRP.Api.Controllers;

[Authorize,ApiController,ResponseCache(NoStore=true,Location=ResponseCacheLocation.None)]
[Route("api/organizations/{organization:guid}/incidents/{incident:guid}/playbook-proposal-context")]
public sealed class PlaybookProposalContextsController(IAssistanceService service):ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PlaybookProposalContext>> Context(Guid organization,Guid incident,
        [FromQuery] Guid playbook,[FromQuery] Guid version,CancellationToken ct)=>
        Ok(await service.ProposalContextAsync(Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!),organization,incident,playbook,version,ct));

    [HttpPost("/api/organizations/{organization:guid}/incidents/{incident:guid}/playbook-proposals")]
    public async Task<ActionResult<PlaybookProposalAssessmentItem>> Generate(Guid organization,Guid incident,GeneratePlaybookProposal request,CancellationToken ct)=>
        Ok(await service.GenerateProposalAsync(Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!),organization,incident,request,ct));
    [HttpGet("/api/organizations/{organization:guid}/incidents/{incident:guid}/playbook-proposals")]
    public async Task<ActionResult<PlaybookProposalPage>> History(Guid organization,Guid incident,int skip=0,int limit=50,CancellationToken ct=default)=>
        Ok(await service.ProposalHistoryAsync(Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!),organization,incident,skip,limit,ct));
    [HttpGet("/api/organizations/{organization:guid}/incidents/{incident:guid}/playbook-proposals/{assessment:guid}")]
    public async Task<ActionResult<PlaybookProposalAssessmentItem>> Assessment(Guid organization,Guid incident,Guid assessment,CancellationToken ct)=>
        Ok(await service.ProposalAssessmentAsync(Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!),organization,incident,assessment,ct));

    [HttpPost("/api/organizations/{organization:guid}/incidents/{incident:guid}/playbook-proposals/{assessment:guid}/reject")]
    public async Task<ActionResult<PlaybookProposalDecisionItem>> Reject(Guid organization,Guid incident,Guid assessment,RejectPlaybookProposal request,CancellationToken ct)=>
        Ok(await service.RejectProposalAsync(Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!),organization,incident,assessment,request,ct));

    [HttpPost("/api/organizations/{organization:guid}/incidents/{incident:guid}/playbook-proposals/{assessment:guid}/convert")]
    public async Task<ActionResult<PlaybookProposalDecisionItem>> Convert(Guid organization,Guid incident,Guid assessment,ConvertPlaybookProposal request,CancellationToken ct)=>
        Ok(await service.ConvertProposalAsync(Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!),organization,incident,assessment,request,ct));
}
