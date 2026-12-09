using Microsoft.AspNetCore.Mvc;
using OpenIRP.Application.Operations;

namespace OpenIRP.Api.Controllers;

[ApiController,Route("api/health")]
public sealed class HealthController(IOperationalReadiness readiness) : ControllerBase
{
    [HttpGet, HttpGet("live")]
    public IActionResult Live()=>Ok(new {status="Alive",service="OpenIRP.Api"});

    [HttpGet("ready")]
    public async Task<IActionResult> Ready(CancellationToken ct)
    {
        Response.Headers.CacheControl="no-store";
        var state=await readiness.CheckAsync(ct);
        // Anonymous response reveals no connection strings, paths, models or exception details.
        return StatusCode(state.Status=="NotReady"?503:200,new{status=state.Status,service=state.Service});
    }
}
