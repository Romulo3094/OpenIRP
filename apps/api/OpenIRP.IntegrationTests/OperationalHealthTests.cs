using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    [Fact,Trait("Feature","OperationalHealth")]
    public async Task HealthSeparatesLivenessAndRequiredStorageWithoutCreatingDirectories()
    {
        var root=Path.Combine(Path.GetTempPath(),"openirp-health-"+Guid.NewGuid().ToString("N"));
        using var runtime=app.WithWebHostBuilder(b=>b.ConfigureAppConfiguration((_,c)=>c.AddInMemoryCollection(
            new Dictionary<string,string?>{["EvidenceFiles:RootPath"]=root,["LocalAI:Enabled"]="false"})));
        using var client=runtime.CreateClient(new(){BaseAddress=new Uri("https://localhost")});
        Assert.Equal(HttpStatusCode.OK,(await client.GetAsync("/api/health/live")).StatusCode);
        var notReady=await client.GetAsync("/api/health/ready");Assert.Equal(HttpStatusCode.ServiceUnavailable,notReady.StatusCode);
        Assert.False(Directory.Exists(root));Assert.DoesNotContain(root,await notReady.Content.ReadAsStringAsync());
        Directory.CreateDirectory(Path.Combine(root,"objects"));Directory.CreateDirectory(Path.Combine(root,"staging"));
        try {
            var ready=await client.GetAsync("/api/health/ready");Assert.Equal(HttpStatusCode.OK,ready.StatusCode);
            var body=await ready.Content.ReadFromJsonAsync<JsonElement>();Assert.Equal("Ready",body.GetProperty("status").GetString());
            Assert.False(body.TryGetProperty("dependencies",out _));Assert.Empty(Directory.GetFiles(root,"*",SearchOption.AllDirectories));
        } finally {Directory.Delete(root,true);}
    }
}
