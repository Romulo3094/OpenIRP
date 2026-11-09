using System.Net;
using System.Text.Json;
using OpenIRP.Application.Assistance;
using OpenIRP.Infrastructure.Assistance;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class LocalAiTransportTests
{
    private static IncidentSummaryInput SummaryInput()=>new(IncidentSummaryProtocol.SchemaVersion,"PHISHING","IN_RESPONSE",null,null,null,null,null,null,null,null,new(1,1,0,0),new(3,3,0,0,0,0));
    private static string GoodSummary()=>JsonSerializer.Serialize(new{overview="Estado estructurado declarado, sujeto a revision humana",cautions=new[]{"Los conteos no certifican eficacia ni cierre"},unknowns=new[]{"Impactos y severidad desconocidos"}});
    [Fact,Trait("Feature","SummaryTransport")]
    public async Task SummaryUsesItsOwnSchemaAndNonThinkingLocalTransport()
    {
        string? posted=null;var handler=new Handler(async(request,ct)=>{if(request.Method==HttpMethod.Get)return Tags();posted=await request.Content!.ReadAsStringAsync(ct);return Envelope(GoodSummary());});
        using var http=new HttpClient(handler);var result=await Client(http).SummarizeAsync(SummaryInput());Assert.Equal("VALID",result.Outcome);Assert.NotNull(result.Summary);Assert.Null(result.Recommendation);
        using var json=JsonDocument.Parse(posted!);var body=json.RootElement;Assert.False(body.GetProperty("think").GetBoolean());Assert.False(body.GetProperty("stream").GetBoolean());Assert.Equal(384,body.GetProperty("options").GetProperty("num_predict").GetInt32());
        var prompt=body.GetProperty("messages")[0].GetProperty("content").GetString()!;Assert.StartsWith("Resume",prompt);Assert.Contains("No certifiques",prompt);Assert.EndsWith("/no_think",body.GetProperty("messages")[1].GetProperty("content").GetString());
        Assert.False(body.GetProperty("format").GetProperty("additionalProperties").GetBoolean());Assert.Equal(3,body.GetProperty("format").GetProperty("required").GetArrayLength());Assert.False(body.TryGetProperty("tools",out _));
    }
    [Theory,Trait("Feature","SummaryTransport")]
    [InlineData("step")] [InlineData("extra")] [InlineData("duplicate")] [InlineData("html")] [InlineData("control")] [InlineData("empty")] [InlineData("type")] [InlineData("long")]
    public async Task SummaryRejectsWrongContractsAndUnsafeText(string invalid)
    {
        var raw=invalid switch
        {
            "step"=>Good(),"extra"=>"{\"overview\":\"PRIVATE_RAW_INVALID\",\"cautions\":[],\"unknowns\":[],\"canClose\":true}",
            "duplicate"=>"{\"overview\":\"one\",\"overview\":\"PRIVATE_RAW_INVALID\",\"cautions\":[],\"unknowns\":[]}",
            "type"=>"{\"overview\":\"PRIVATE_RAW_INVALID\",\"cautions\":[],\"unknowns\":\"wrong\"}",
            _=>JsonSerializer.Serialize(new{overview=invalid switch {"html"=>"<script>PRIVATE_RAW_INVALID</script>","control"=>"bad\u001b","empty"=>" ","long"=>new string('a',3001),_=>"PRIVATE_RAW_INVALID"},cautions=Array.Empty<string>(),unknowns=Array.Empty<string>()})
        };
        var handler=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(raw)));using var http=new HttpClient(handler);
        var result=await Client(http).SummarizeAsync(SummaryInput());Assert.Equal("INVALID",result.Outcome);Assert.Null(result.Summary);Assert.DoesNotContain("PRIVATE_RAW_INVALID",JsonSerializer.Serialize(result));
    }
    [Theory,Trait("Feature","SummaryTransport")]
    [InlineData("thinking")] [InlineData("reasoning")] [InlineData("think-tag")] [InlineData("tools")] [InlineData("truncated")] [InlineData("model")]
    public async Task SummaryRejectsReasoningToolsTruncationAndOtherModels(string invalid)
    {
        var handler=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(invalid=="think-tag"?"<think>PRIVATE_RAW_INVALID</think>"+GoodSummary():GoodSummary(),
            model:invalid=="model"?"other-model":"qwen3:4b-instruct",doneReason:invalid=="truncated"?"length":"stop",tools:invalid=="tools"?new[]{new{name="execute"}}:null,thinking:invalid=="thinking"?"PRIVATE_RAW_INVALID":null,reasoning:invalid=="reasoning"?"PRIVATE_RAW_INVALID":null)));
        using var http=new HttpClient(handler);var result=await Client(http).SummarizeAsync(SummaryInput());Assert.Equal("INVALID",result.Outcome);Assert.Null(result.Summary);Assert.DoesNotContain("PRIVATE_RAW_INVALID",JsonSerializer.Serialize(result));
    }
    [Theory,Trait("Feature","SummaryTransport")]
    [InlineData("disabled")] [InlineData("model")] [InlineData("remote")]
    public async Task SummaryHasNoRemoteOrBaseModelFallback(string invalid)
    {
        var handler=new Handler((_,_)=>throw new InvalidOperationException("Network not permitted"));using var http=new HttpClient(handler);
        var config=invalid switch {"disabled"=>new Dictionary<string,string?>{{"LocalAI:Enabled","false"}},"model"=>new(){{"LocalAI:Model","qwen3:4b"}},_=>new(){{"LocalAI:BaseUrl","https://example.test"}}};
        Assert.Equal("UNAVAILABLE",(await Client(http,config).SummarizeAsync(SummaryInput())).Outcome);Assert.Equal(0,handler.Calls);
    }
    [Fact,Trait("Feature","SummaryTransport")]
    public async Task SummarySharesTheSingleSlotWithBothStepAssistanceKinds()
    {
        var entered=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);var handler=new Handler(async(_,ct)=>{entered.TrySetResult();await Task.Delay(Timeout.InfiniteTimeSpan,ct);throw new InvalidOperationException();});
        using var http=new HttpClient(handler){Timeout=Timeout.InfiniteTimeSpan};var lane=new LocalAiConcurrency();var client=Client(http,lane:lane);using var cancel=new CancellationTokenSource();
        var pending=client.SummarizeAsync(SummaryInput(),cancel.Token);await entered.Task;
        Assert.Equal("ai_busy",(await client.ExplainAsync(Input())).ErrorCode);Assert.Equal("ai_busy",(await client.AdaptAsync(Input())).ErrorCode);Assert.Equal("ai_busy",(await client.SummarizeAsync(SummaryInput())).ErrorCode);
        cancel.Cancel();await Assert.ThrowsAnyAsync<OperationCanceledException>(()=>pending);
        var healthy=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(GoodSummary())));using var other=new HttpClient(healthy);Assert.Equal("VALID",(await Client(other,lane:lane).SummarizeAsync(SummaryInput())).Outcome);
    }
    [Fact,Trait("Feature","SummaryTransport")]
    public async Task SummaryInputBudgetAndTimeoutAreBounded()
    {
        var handler=new Handler(async(_,ct)=>{await Task.Delay(Timeout.InfiniteTimeSpan,ct);throw new InvalidOperationException();});using var http=new HttpClient(handler){Timeout=Timeout.InfiniteTimeSpan};var client=Client(http);
        Assert.Equal("ai_context_too_large",(await client.SummarizeAsync(SummaryInput() with{Category=new string('a',5000)})).ErrorCode);Assert.Equal(0,handler.Calls);
        Assert.Equal("ai_timeout",(await client.SummarizeAsync(SummaryInput())).ErrorCode);
    }
}
