using System.Text.Json;
using OpenIRP.Application.Assistance;
using OpenIRP.Application.Playbooks;
using OpenIRP.Infrastructure.Assistance;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed partial class LocalAiTransportTests
{
    private static PlaybookProposalInput CatalogInput(string category)
    {
        using var stream=typeof(OllamaLocalAssistant).Assembly.GetManifestResourceStream("OpenIRP.Infrastructure.Playbooks.Catalog.public-playbooks.es.json")!;
        using var doc=JsonDocument.Parse(stream);
        var entry=doc.RootElement.EnumerateArray().Single(e=>e.GetProperty("categoryCode").GetString()==category);
        return new(PlaybookProposalProtocol.SchemaVersion,new(category,"REGISTERED",null,null,null,null,null,null,null,null),
            // Como en IncidentProposalContextService: la propuesta no recibe los controles por paso.
            entry.GetProperty("steps").Deserialize<PlaybookStepInput[]>(OllamaLocalAssistant.Json)!.Select(s=>s with{Controls=null}).ToArray(),
            entry.GetProperty("dependencies").Deserialize<PlaybookDependencyInput[]>(OllamaLocalAssistant.Json)!,
            entry.GetProperty("requirements").EnumerateArray().Select(e=>new ProposalRequirement(e.GetProperty("capabilityCode").GetString()!,
                e.GetProperty("stepCode").ValueKind==JsonValueKind.Null?null:e.GetProperty("stepCode").GetString(),e.GetProperty("level").GetString()!.ToUpperInvariant())).ToArray());
    }

    [Theory,Trait("Feature","ProposalTransport")]
    [InlineData("PHISHING")][InlineData("ACCOUNT_COMPROMISE")][InlineData("RANSOMWARE")][InlineData("MALWARE")]
    public async Task PublishedStarterCatalogFitsBoundedProposalTransportWithoutDroppingControls(string category)
    {
        var input=CatalogInput(category);Assert.True(OllamaLocalAssistant.FitsProposalBudget(input));
        JsonElement sent=default;
        var response=JsonSerializer.Serialize(new{steps=new[]{new{stepCode=input.Steps[0].Code,guidance="Confirmar responsables y mantener los controles originales."}},cautions=Array.Empty<string>(),assumptions=Array.Empty<string>()});
        var handler=new Handler(async(request,ct)=>
        {
            if(request.Method==HttpMethod.Get)return Tags();
            using var doc=JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct));sent=doc.RootElement.Clone();return Envelope(response);
        });
        using var http=new HttpClient(handler);var reply=await Client(http).ProposeAsync(input);
        Assert.Equal("VALID",reply.Outcome);
        Assert.Equal(8192,sent.GetProperty("options").GetProperty("num_ctx").GetInt32());
        Assert.Equal(384,sent.GetProperty("options").GetProperty("num_predict").GetInt32());
        Assert.False(sent.GetProperty("think").GetBoolean());
        var user=sent.GetProperty("messages")[1].GetProperty("content").GetString()!;
        Assert.EndsWith("/no_think",user);
        var actual=JsonSerializer.Deserialize<PlaybookProposalInput>(user[..user.LastIndexOf('\n')],OllamaLocalAssistant.Json)!;
        Assert.Equal(input.Steps,actual.Steps);Assert.Equal(input.Dependencies,actual.Dependencies);Assert.Equal(input.Requirements,actual.Requirements);
        var compiled=PlaybookProposalCompiler.Compile(new("Template",Guid.NewGuid(),"Objective","Instructions",input.Steps,input.Dependencies,[]),JsonSerializer.Serialize(reply.ProposalNotes,OllamaLocalAssistant.Json));
        Assert.Equal(input.Steps.Count,compiled.Content.Steps.Count);Assert.Equal(input.Dependencies,compiled.Content.Dependencies);
        for(var i=0;i<input.Steps.Count;i++)
        {
            Assert.Equal(input.Steps[i].IsRequired,compiled.Content.Steps[i].IsRequired);
            Assert.Equal(input.Steps[i].RequiresApproval,compiled.Content.Steps[i].RequiresApproval);
            Assert.Equal(input.Steps[i].RequiresEvidence,compiled.Content.Steps[i].RequiresEvidence);
        }
    }

    [Fact,Trait("Feature","ProposalTransport")]
    public async Task PhishingStarterCatalogCanGenerateLocalProposalWithoutReasoning()
    {
        var input=CatalogInput("PHISHING");
        var real=Environment.GetEnvironmentVariable("OPENIRP_TEST_CATALOG_AI")=="true";
        var handler=new Handler((request,_)=>Task.FromResult(request.Method==HttpMethod.Get?Tags():Envelope(JsonSerializer.Serialize(new{steps=new[]{new{stepCode="PREPARE",guidance="Confirmar responsables por un canal confiable."}},cautions=Array.Empty<string>(),assumptions=Array.Empty<string>()}))));
        using var http=real?new HttpClient(new SocketsHttpHandler{UseProxy=false,AllowAutoRedirect=false,UseCookies=false}){Timeout=Timeout.InfiniteTimeSpan}:new HttpClient(handler);
        var timer=System.Diagnostics.Stopwatch.StartNew();
        var reply=await Client(http,new(){{"LocalAI:TimeoutSeconds","45"}}).ProposeAsync(input);
        Assert.Equal("VALID",reply.Outcome);Assert.NotNull(reply.ProposalNotes);
        if(real)Console.WriteLine($"REAL_CATALOG_PROPOSAL model={reply.Model} outcome={reply.Outcome} durationMs={timer.ElapsedMilliseconds}");
    }
}
