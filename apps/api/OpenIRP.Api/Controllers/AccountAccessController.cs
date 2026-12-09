using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OpenIRP.Application.Identity;
namespace OpenIRP.Api.Controllers;

[RequestSizeLimit(8192),ApiController,Route("api/access"),ResponseCache(NoStore=true,Location=ResponseCacheLocation.None)]
public sealed class AccountAccessController(IAccountAccessService service,OpenIRP.Api.Services.AccountRecoveryDispatcher recovery):ControllerBase
{
 private Guid? Actor=>Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier),out var id)?id:null;
 [HttpPost("recover"),EnableRateLimiting("account-access")]
 public IActionResult Recover(RequestAccountRecovery request){recovery.Request(request.Email);return Accepted(new{message="Si la cuenta está habilitada y el correo configurado, recibirás instrucciones."});}
 [HttpPost("reset"),EnableRateLimiting("account-access")]
 public async Task<IActionResult> Reset(ResetAccountPassword request,CancellationToken ct){await service.ResetAsync(request,ct);return NoContent();}
 [HttpPost("invitations/context"),EnableRateLimiting("account-access")]
 public async Task<IActionResult> Preview(AcceptInvitation request,CancellationToken ct)=>Ok(await service.PreviewAsync(request,ct));
 [HttpPost("invitations/accept"),EnableRateLimiting("account-access")]
 public async Task<IActionResult> Accept(AcceptInvitation request,CancellationToken ct){await service.AcceptAsync(Actor,request,ct);return NoContent();}
 [Authorize,HttpGet("/api/organizations/{organization:guid}/invitations")]
 public async Task<IActionResult> List(Guid organization,int skip=0,int limit=50,CancellationToken ct=default)=>Ok(await service.ListAsync(Actor!.Value,organization,skip,limit,ct));
 [Authorize,HttpPost("/api/organizations/{organization:guid}/invitations")]
 public async Task<IActionResult> Issue(Guid organization,IssueInvitation request,CancellationToken ct)=>StatusCode(201,await service.IssueAsync(Actor!.Value,organization,request,ct));
 [Authorize,HttpPost("/api/organizations/{organization:guid}/invitations/{invitation:guid}/revocations")]
 public async Task<IActionResult> Revoke(Guid organization,Guid invitation,RevokeInvitation request,CancellationToken ct){await service.RevokeAsync(Actor!.Value,organization,invitation,request,ct);return NoContent();}
}
