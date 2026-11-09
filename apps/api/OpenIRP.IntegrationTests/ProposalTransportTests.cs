using System.Net;
using System.Text.Json;
using System.Text.Json.Nodes;
using OpenIRP.Application.Assistance;
using OpenIRP.Application.Playbooks;
using OpenIRP.Infrastructure.Assistance;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class LocalAiTransportTests
{
    private static PlaybookProposalInput ProposalInput()=>new(PlaybookProposalProtocol.SchemaVersion,
        new("PHISHING","IN_RESPONSE",null,null,null,null,null,null,null,null),
        [new("A",1,"DETECTION","Preservar los controles originales",true,true,true)],[],[new("BACKUPS",null,"REQUIRED")]);
    private static string GoodProposal()=>JsonSerializer.Serialize(new{steps=new[]{new{stepCode="A",guidance="Confirmar el alcance con el responsable."}},cautions=new[]{"Mantener controles y revision humana"},assumptions=new[]{"Capacidades no verificadas"}});
    [Fact,Trait("Feature","ProposalTransport")]
    public async Task ProposalUsesOwnSchemaWithoutReasoningAndCanBeCompiledWithoutChangingControls()
    {
        string? posted=null;var handler=new Handler(async(request,ct)=>{if(request.Method==HttpMethod.Get)return Tags();posted=await request.Content!.ReadAsStringAsync(ct);return Envelope(GoodProposal());});
        using var http=new HttpClient(handler);var input=ProposalInput();var result=await Client(http).ProposeAsync(input);
        Assert.Equal("VALID",result.Outcome);Assert.NotNull(result.ProposalNotes);Assert.Null(result.Recommendation);Assert.Null(result.Summary);
        var content=new PlaybookDraftContent("Original",Guid.NewGuid(),"Objetivo","Instrucciones",input.Steps,[],[]);
        var compiled=PlaybookProposalCompiler.Compile(content,JsonSerializer.Serialize(result.ProposalNotes,OllamaLocalAssistant.Json));
        Assert.True(compiled.Content.Steps[0].IsRequired);Assert.True(compiled.Content.Steps[0].RequiresApproval);Assert.True(compiled.Content.Steps[0].RequiresEvidence);
        using var json=JsonDocument.Parse(posted!);var body=json.RootElement;
        Assert.False(body.GetProperty("think").GetBoolean());Assert.False(body.GetProperty("stream").GetBoolean());Assert.Equal(384,body.GetProperty("options").GetProperty("num_predict").GetInt32());
        Assert.Equal(4096,body.GetProperty("options").GetProperty("num_ctx").GetInt32());Assert.False(body.TryGetProperty("tools",out _));
        var prompt=body.GetProperty("messages")[0].GetProperty("content").GetString()!;Assert.StartsWith("Propone",prompt);Assert.Contains("ORG_ADMIN",prompt);Assert.Contains("no demuestran disponibilidad",prompt);
        Assert.EndsWith("/no_think",body.GetProperty("messages")[1].GetProperty("content").GetString());
        Assert.False(body.GetProperty("format").GetProperty("additionalProperties").GetBoolean());Assert.Equal(3,body.GetProperty("format").GetProperty("required").GetArrayLength());
        Assert.Equal("A",body.GetProperty("format").GetProperty("properties").GetProperty("steps").GetProperty("items").GetProperty("properties").GetProperty("stepCode").GetProperty("enum")[0].GetString());
    }
    [Fact,Trait("Feature","ProposalTransport")]
    public async Task ProposalEndToEndSyntheticResponseCompilesWithoutGrantingPermissions()
    {
        var real=Environment.GetEnvironmentVariable("OPENIRP_TEST_PROPOSAL_AI")=="true";
        var handler=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(GoodProposal())));
        using var http=real?new HttpClient(new SocketsHttpHandler{UseProxy=false,AllowAutoRedirect=false,UseCookies=false}){Timeout=Timeout.InfiniteTimeSpan}:new HttpClient(handler);
        var timer=System.Diagnostics.Stopwatch.StartNew();var input=ProposalInput();
        var reply=await Client(http,new(){{"LocalAI:TimeoutSeconds","45"}}).ProposeAsync(input);timer.Stop();
        Assert.Equal("VALID",reply.Outcome);Assert.NotNull(reply.ProposalNotes);
        var compiled=PlaybookProposalCompiler.Compile(new("Synthetic template",Guid.NewGuid(),"Synthetic objective","Synthetic instructions",input.Steps,[],[]),JsonSerializer.Serialize(reply.ProposalNotes,OllamaLocalAssistant.Json));
        Assert.True(compiled.Content.Steps[0].RequiresApproval);Assert.True(compiled.Content.Steps[0].RequiresEvidence);Assert.True(compiled.Content.Steps[0].IsRequired);
        Assert.False(compiled.AuthorizesExecution);Assert.False(compiled.AuthorizesPublication);Assert.True(compiled.RequiresHumanReview);
        if(real)Console.WriteLine($"REAL_PROPOSAL_RESULT model={reply.Model} digest={reply.ModelDigest} outcome={reply.Outcome} durationMs={timer.ElapsedMilliseconds}");
    }
    [Theory,Trait("Feature","ProposalTransport")]
    [InlineData("step")] [InlineData("summary")] [InlineData("extra")] [InlineData("flags")] [InlineData("dependencies")]
    [InlineData("unknown")] [InlineData("duplicate-step")] [InlineData("duplicate-property")] [InlineData("html")] [InlineData("null")]
    [InlineData("unicode")]
    public async Task ProposalRejectsWrongKindsControlsAndInvalidNotes(string invalid)
    {
        var data=JsonNode.Parse(GoodProposal())!.AsObject();
        var raw=invalid switch
        {
            "step"=>Good(),"summary"=>GoodSummary(),"null"=>"null",
            "duplicate-property"=>"{\"steps\":[],\"steps\":[],\"cautions\":[],\"assumptions\":[]}",
            "unicode"=>"{\"steps\":[{\"stepCode\":\"A\",\"guidance\":\"\\uD800\"}],\"cautions\":[],\"assumptions\":[]}",
            _=>""
        };
        if(raw=="")
        {
            switch(invalid)
            {
                case "extra":data["publish"]=true;break;
                case "flags":data["steps"]![0]!["requiresApproval"]=false;break;
                case "dependencies":data["dependencies"]=new JsonArray();break;
                case "unknown":data["steps"]![0]!["stepCode"]="OTHER";break;
                case "duplicate-step":data["steps"]!.AsArray().Add(data["steps"]![0]!.DeepClone());break;
                case "html":data["steps"]![0]!["guidance"]="<script>PRIVATE_INVALID</script>";break;
            }
            raw=data.ToJsonString();
        }
        var handler=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(raw)));using var http=new HttpClient(handler);
        var reply=await Client(http).ProposeAsync(ProposalInput());Assert.Equal("INVALID",reply.Outcome);Assert.Null(reply.ProposalNotes);Assert.DoesNotContain("PRIVATE_INVALID",JsonSerializer.Serialize(reply));
    }
    [Theory,Trait("Feature","ProposalTransport")]
    [InlineData("thinking")] [InlineData("reasoning")] [InlineData("tag")] [InlineData("tools")] [InlineData("truncated")] [InlineData("model")]
    public async Task ProposalSharesEnvelopeChecksForReasoningToolsAndTruncation(string invalid)
    {
        var handler=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(invalid=="tag"?"<think>PRIVATE_INVALID</think>"+GoodProposal():GoodProposal(),
            model:invalid=="model"?"other":"qwen3:4b-instruct",doneReason:invalid=="truncated"?"length":"stop",tools:invalid=="tools"?new[]{new{name="execute"}}:null,
            thinking:invalid=="thinking"?"PRIVATE_INVALID":null,reasoning:invalid=="reasoning"?"PRIVATE_INVALID":null)));
        using var http=new HttpClient(handler);var reply=await Client(http).ProposeAsync(ProposalInput());Assert.Equal("INVALID",reply.Outcome);Assert.Null(reply.ProposalNotes);Assert.DoesNotContain("PRIVATE_INVALID",JsonSerializer.Serialize(reply));
    }
    [Theory,Trait("Feature","ProposalTransport")]
    [InlineData("schema")] [InlineData("steps")] [InlineData("cycle")] [InlineData("requirement")] [InlineData("duplicate-requirement")] [InlineData("incident")]
    public async Task InvalidProposalInputNeverReachesTheModel(string invalid)
    {
        var input=ProposalInput();input=invalid switch
        {
            "schema"=>input with{SchemaVersion="unknown"},"steps"=>input with{Steps=[]},
            "cycle"=>input with{Dependencies=[new("A","A")]},"requirement"=>input with{Requirements=[new("BACKUPS","OTHER","REQUIRED")]},
            "duplicate-requirement"=>input with{Requirements=[input.Requirements[0],input.Requirements[0]]},_=>input with{Incident=null!}
        };
        var handler=new Handler((_,_)=>throw new InvalidOperationException("No network"));using var http=new HttpClient(handler);
        Assert.Equal("ai_invalid_context",(await Client(http).ProposeAsync(input)).ErrorCode);Assert.Equal(0,handler.Calls);
    }
    [Theory,Trait("Feature","ProposalTransport")]
    [InlineData("disabled")] [InlineData("model")] [InlineData("remote")]
    public async Task ProposalHasNoCloudOrBaseModelFallback(string invalid)
    {
        var config=invalid switch{"disabled"=>new Dictionary<string,string?>{{"LocalAI:Enabled","false"}},"model"=>new(){{"LocalAI:Model","qwen3:4b"}},_=>new(){{"LocalAI:BaseUrl","https://example.test"}}};
        var handler=new Handler((_,_)=>throw new InvalidOperationException("No network"));using var http=new HttpClient(handler);
        Assert.Equal("UNAVAILABLE",(await Client(http,config).ProposeAsync(ProposalInput())).Outcome);Assert.Equal(0,handler.Calls);
    }
    [Fact,Trait("Feature","ProposalTransport")]
    public async Task ProposalBudgetTimeoutAndSharedSlotAreBoundedAndCancellationReleasesTheSlot()
    {
        var entered=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var handler=new Handler(async(_,ct)=>{entered.TrySetResult();await Task.Delay(Timeout.InfiniteTimeSpan,ct);throw new InvalidOperationException();});
        using var http=new HttpClient(handler){Timeout=Timeout.InfiniteTimeSpan};var lane=new LocalAiConcurrency();var client=Client(http,lane:lane);var input=ProposalInput();
        Assert.Equal("ai_context_too_large",(await client.ProposeAsync(input with{Steps=[input.Steps[0] with{Instructions=new string('a',6000)}]})).ErrorCode);Assert.Equal(0,handler.Calls);
        Assert.Equal("ai_timeout",(await client.ProposeAsync(input)).ErrorCode);
        using var cancel=new CancellationTokenSource();var pending=client.ProposeAsync(input,cancel.Token);await entered.Task;
        Assert.Equal("ai_busy",(await client.ExplainAsync(Input())).ErrorCode);Assert.Equal("ai_busy",(await client.AdaptAsync(Input())).ErrorCode);
        Assert.Equal("ai_busy",(await client.SummarizeAsync(SummaryInput())).ErrorCode);Assert.Equal("ai_busy",(await client.ProposeAsync(input)).ErrorCode);
        cancel.Cancel();await Assert.ThrowsAnyAsync<OperationCanceledException>(()=>pending);
        var healthy=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(GoodProposal())));using var other=new HttpClient(healthy);
        Assert.Equal("VALID",(await Client(other,lane:lane).ProposeAsync(input)).Outcome);
    }
}
