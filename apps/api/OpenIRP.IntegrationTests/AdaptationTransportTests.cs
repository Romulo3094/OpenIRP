using System.Net;
using System.Text.Json;
using OpenIRP.Infrastructure.Assistance;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class LocalAiTransportTests
{
    [Fact,Trait("Feature","AdaptTransport")]
    public async Task AdaptationUsesItsOwnPromptAndTheApprovedBoundedNonThinkingTransport()
    {
        string? posted=null;var handler=new Handler(async(request,ct)=>{if(request.Method==HttpMethod.Get)return Tags();posted=await request.Content!.ReadAsStringAsync(ct);return Envelope(Good());});
        using var http=new HttpClient(handler);var row=await Client(http).AdaptAsync(Input());Assert.Equal("VALID",row.Outcome);
        using var doc=JsonDocument.Parse(posted!);var body=doc.RootElement;
        Assert.Equal("qwen3:4b-instruct",body.GetProperty("model").GetString());Assert.False(body.GetProperty("think").GetBoolean());Assert.False(body.GetProperty("stream").GetBoolean());
        Assert.Equal(384,body.GetProperty("options").GetProperty("num_predict").GetInt32());Assert.Equal(4096,body.GetProperty("options").GetProperty("num_ctx").GetInt32());
        Assert.EndsWith("/no_think",body.GetProperty("messages")[1].GetProperty("content").GetString());
        var prompt=body.GetProperty("messages")[0].GetProperty("content").GetString()!;Assert.StartsWith("Adapta",prompt);Assert.Contains("aprobaciones, evidencias y dependencias",prompt);Assert.Contains("desconocidas",prompt);Assert.False(body.TryGetProperty("tools",out _));
        Assert.False(body.GetProperty("format").GetProperty("additionalProperties").GetBoolean());
    }
    [Theory,Trait("Feature","AdaptTransport")]
    [InlineData("isRequired")] [InlineData("requiresApproval")] [InlineData("requiresEvidence")] [InlineData("dependencies")] [InlineData("steps")] [InlineData("instructions")]
    public async Task AdaptationCannotReturnAReplacementStructureOrFlags(string field)
    {
        var content=JsonSerializer.Serialize(new Dictionary<string,object>{{"stepCode","A"},{"guidance","PRIVATE_RAW_INVALID"},{"cautions",Array.Empty<string>()},{"assumptions",Array.Empty<string>()},{field,false}});
        var handler=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(content)));using var http=new HttpClient(handler);
        var result=await Client(http).AdaptAsync(Input());Assert.Equal("INVALID",result.Outcome);Assert.Null(result.Recommendation);Assert.DoesNotContain("PRIVATE_RAW_INVALID",JsonSerializer.Serialize(result));
    }
    [Theory,Trait("Feature","AdaptTransport")]
    [InlineData("thinking")] [InlineData("reasoning")] [InlineData("think-tag")] [InlineData("tools")] [InlineData("truncated")] [InlineData("step")]
    public async Task AdaptationRejectsReasoningToolsTruncationAndOtherSteps(string invalid)
    {
        var handler=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(
            invalid=="think-tag"?"<think>PRIVATE_RAW_INVALID</think>"+Good():invalid=="step"?Good().Replace("\"A\"","\"B\""):Good(),
            doneReason:invalid=="truncated"?"length":"stop",tools:invalid=="tools"?new[]{new{name="execute"}}:null,thinking:invalid=="thinking"?"PRIVATE_RAW_INVALID":null,reasoning:invalid=="reasoning"?"PRIVATE_RAW_INVALID":null)));
        using var http=new HttpClient(handler);var result=await Client(http).AdaptAsync(Input());Assert.Equal("INVALID",result.Outcome);Assert.Null(result.Recommendation);Assert.DoesNotContain("PRIVATE_RAW_INVALID",JsonSerializer.Serialize(result));
    }
    [Theory,Trait("Feature","AdaptTransport")]
    [InlineData("disabled")] [InlineData("model")] [InlineData("remote")]
    public async Task AdaptationNeverFallsBackToOtherModelsOrRemoteDestinations(string invalid)
    {
        var handler=new Handler((_,_)=>throw new InvalidOperationException("Must not use network"));using var http=new HttpClient(handler);
        var config=invalid switch {"disabled"=>new Dictionary<string,string?>{{"LocalAI:Enabled","false"}},"model"=>new(){{"LocalAI:Model","qwen3:4b"}},_=>new(){{"LocalAI:BaseUrl","https://example.test"}}};
        var result=await Client(http,config).AdaptAsync(Input());Assert.Equal("UNAVAILABLE",result.Outcome);Assert.Equal(0,handler.Calls);
    }
    [Fact,Trait("Feature","AdaptTransport")]
    public async Task BothAssistanceKindsShareOneSlotAndCancellationReleasesIt()
    {
        var entered=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var handler=new Handler(async(_,ct)=>{entered.TrySetResult();await Task.Delay(Timeout.InfiniteTimeSpan,ct);throw new InvalidOperationException();});
        using var http=new HttpClient(handler){Timeout=Timeout.InfiniteTimeSpan};var lane=new LocalAiConcurrency();var client=Client(http,lane:lane);
        using var cancel=new CancellationTokenSource();var pending=client.AdaptAsync(Input(),cancel.Token);await entered.Task;
        Assert.Equal("ai_busy",(await client.ExplainAsync(Input())).ErrorCode);Assert.Equal("ai_busy",(await client.AdaptAsync(Input())).ErrorCode);
        cancel.Cancel();await Assert.ThrowsAnyAsync<OperationCanceledException>(()=>pending);
        var healthy=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(Good())));using var other=new HttpClient(healthy);
        Assert.Equal("VALID",(await Client(other,lane:lane).AdaptAsync(Input())).Outcome);
    }
    [Fact,Trait("Feature","AdaptTransport")]
    public async Task AdaptationRejectsOversizedInputBeforeNetworkAndBoundsTimeout()
    {
        var handler=new Handler(async(_,ct)=>{await Task.Delay(Timeout.InfiniteTimeSpan,ct);throw new InvalidOperationException();});using var http=new HttpClient(handler){Timeout=Timeout.InfiniteTimeSpan};
        var client=Client(http);Assert.Equal("ai_context_too_large",(await client.AdaptAsync(Input() with{Instructions=new string('a',3500)})).ErrorCode);Assert.Equal(0,handler.Calls);
        Assert.Equal("ai_timeout",(await client.AdaptAsync(Input())).ErrorCode);Assert.Equal(1,handler.Calls);
    }
}
