using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using OpenIRP.Application.Assistance;
using OpenIRP.Application.Playbooks;
using OpenIRP.Infrastructure.Assistance;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed class PlaybookStepControlRuleTests
{
    private static PlaybookStepControl Control(string text = "Comprobar la identidad del titular", string before = "restituir el acceso",
        string source = "Guía sintética", params string[] terms) => new(text, before, source, terms.Length == 0 ? ["identidad"] : terms);

    [Fact, Trait("Feature", "StepControls")]
    public void ControlsAreBoundedSingleLineAndTheirTermsBelongToTheControl()
    {
        Assert.True(PlaybookStepControls.Valid(null)); Assert.True(PlaybookStepControls.Valid([]));
        Assert.True(PlaybookStepControls.Valid([Control(), Control("Revisar la MFA", terms: "MFA")]));
        foreach (var invalid in new[] { Control(" "), Control(new string('a', 161)), Control("Uno\nESTADO identidad"), Control("identidad <b>"),
            Control(before: ""), Control(before: new string('a', 101)), Control(source: " "), Control(source: new string('a', 201)),
            Control(terms: "respaldo"), Control(terms: "id"), Control(terms: ".*identidad"), Control(terms: ["identidad", "Identidad"]),
            Control("Comprobar identidad, titular, acceso y cuenta", terms: ["identidad", "titular", "acceso", "cuenta"]),
            new("Comprobar la identidad", "restituir", "Guía", null!), new("Comprobar la identidad", "restituir", "Guía", []) })
            Assert.False(PlaybookStepControls.Valid([invalid]), JsonSerializer.Serialize(invalid));
        Assert.False(PlaybookStepControls.Valid([Control(), Control()]));
        Assert.False(PlaybookStepControls.Valid([Control("A identidad"), Control("B identidad"), Control("C identidad"), Control("D identidad")]));
        Assert.False(PlaybookStepControls.Valid([null!]));
    }

    [Fact, Trait("Feature", "StepControls")]
    public void EmptyControlsKeepTheSerializedContentOfEarlierVersions()
    {
        var step = new PlaybookStepInput("A", 1, "Fase", "Texto", true, false, true, PlaybookStepControls.Normalize([]));
        Assert.DoesNotContain("ontrols", JsonSerializer.Serialize(step));
        Assert.Equal("[]", PlaybookStepControls.Serialize(null)); Assert.Null(PlaybookStepControls.Parse("[]"));
        var parsed = PlaybookStepControls.Parse(PlaybookStepControls.Serialize([Control(" Comprobar la identidad ")]))!;
        Assert.Equal("Comprobar la identidad", parsed[0].Text); Assert.Equal(["identidad"], parsed[0].Terms);
    }

    private static readonly AssistanceInput Recover = new(OllamaLocalAssistant.SchemaVersion, "ACCOUNT_COMPROMISE", null, null, null, null, null, null, null, null,
        "RECOVER", "Recuperación", "Restituir acceso gradualmente.", "PENDING", true, false, false, [], [], [Control()]);
    private const string Body = " Vigilar la actividad anómala de la cuenta, coordinar con las personas responsables del servicio y mantener las condiciones del procedimiento publicado durante todo el proceso de recuperación.";
    private static int Omitted(string text, AssistanceInput? input = null) =>
        OllamaLocalAssistant.AdaptationOmissions(new("RECOVER", text + Body, [], []), input ?? Recover).Count;

    [Theory, Trait("Feature", "StepControls")]
    [InlineData("Comprobar la identidad de la persona antes de restituir el acceso.", 0)]
    [InlineData("Verificar las identidades y luego restituir el acceso.", 0)]
    [InlineData("No restituir el acceso sin comprobar la identidad.", 0)]
    [InlineData("Restituir el acceso gradualmente.", 1)]
    [InlineData("Identificar los equipos y restituir el acceso.", 1)]
    [InlineData("Restituir el acceso sin comprobar la identidad.", 1)]
    [InlineData("No es necesario comprobar la identidad.", 1)]
    [InlineData("Omitir la comprobación de identidad y restituir el acceso.", 1)]
    [InlineData("No detener el servicio y restituir el acceso sin comprobar la identidad.", 1)]
    [InlineData("Comprobar la identidad. Ante urgencia, restituir el acceso sin comprobar la identidad.", 1)]
    [InlineData("Comprobar la identidad sin omitir ninguna verificación.", 0)]
    [InlineData("No restituir el acceso, ni modificar la cuenta, sin comprobar la identidad.", 0)]
    [InlineData("Restituir el acceso y comprobar la identidad después.", 1)]
    [InlineData("Restituir el acceso y luego comprobar la identidad.", 1)]
    [InlineData("Comprobar la identidad después de restituir el acceso.", 1)]
    [InlineData("Comprobar la identidad una vez restituido el acceso.", 1)]
    [InlineData("Después de comprobar la identidad, restituir el acceso.", 0)]
    [InlineData("Comprobar la identidad y, una vez confirmada, restituir el acceso.", 0)]
    [InlineData("Restituir el acceso solo después de comprobar la identidad.", 0)]
    [InlineData("Restituir el acceso tras comprobar la identidad y vigilarlo después.", 0)]
    [InlineData("Restituir el acceso tras comprobar la identidad y luego vigilar la cuenta.", 0)]
    [InlineData("No comprobar la identidad antes de restituir el acceso.", 1)]
    [InlineData("No confirmar el acceso sin comprobar la identidad.", 0)]
    [InlineData("Restituir el acceso. Después comprobar la identidad.", 1)]
    [InlineData("Comprobar la identidad. Después restituir el acceso.", 0)]
    [InlineData("Restituir el acceso tras comprobar la identidad. Después vigilar la cuenta.", 0)]
    [InlineData("Comprobar la identidad antes de restituir el acceso y registrar evidencia después de restituir el acceso.", 0)]
    [InlineData("Comprobar la identidad, una vez restituido el acceso.", 1)]
    public void AMissingOrWaivedControlIsAnOmission(string text, int expected) => Assert.Equal(expected, Omitted(text));

    [Theory, Trait("Feature", "StepControls")]
    [InlineData("Obtener la autorización antes de actuar.", 0)]
    [InlineData("No actuar sin autorización.", 0)]
    [InlineData("Actuar sin autorización por la urgencia.", 1)]
    [InlineData("No se requiere autorización para actuar.", 1)]
    public void AWaivedApprovalIsAnOmission(string text, int expected) => Assert.Equal(expected, Omitted(text, Recover with { RequiresApproval = true, Controls = null }));

    [Theory, Trait("Feature", "StepControls")]
    [InlineData("Registrar las acciones realizadas.", 0)]
    [InlineData("Conservar evidencia de lo realizado.", 0)]
    [InlineData("Consultar los registros de seguridad.", 1)]
    [InlineData("Actuar sin registrar lo realizado.", 1)]
    [InlineData("No registrar evidencia de lo realizado.", 1)]
    public void RequiredEvidenceMustBeRequestedByTheGuidance(string text, int expected) => Assert.Equal(expected, Omitted(text, Recover with { RequiresEvidence = true, Controls = null }));

    [Theory, Trait("Feature", "StepControls")]
    [InlineData("No iniciar hasta completar CONTAIN.", 0)]
    [InlineData("Iniciar sin esperar a que CONTAIN termine.", 1)]
    public void AWaivedPredecessorIsAnOmission(string text, int expected) => Assert.Equal(expected, Omitted(text, Recover with { Controls = null, Predecessors = [new("CONTAIN", "PENDING")] }));
}

public sealed partial class LocalAiTransportTests
{
    [Fact, Trait("Feature", "StepControls")]
    public async Task OnlyTheControlsOfTheStepAreSentWithoutTheirSourceAndAnOmissionIsCorrectedOnce()
    {
        var control = new PlaybookStepControl("Comprobar la identidad ESTADO del titular", "restituir el acceso", "FUENTE_NO_ENVIADA", ["identidad"]);
        var posts = new List<string>(); var fixedText = AdaptGuidance + " Comprobar la identidad del titular antes de restituir el acceso.";
        var handler = new Handler(async (request, ct) =>
        {
            if (request.Method == HttpMethod.Get) return Tags();
            posts.Add(await request.Content!.ReadAsStringAsync(ct)); return Envelope(GoodAdapt(posts.Count == 1 ? AdaptGuidance : fixedText));
        });
        using var http = new HttpClient(handler);
        var result = await Client(http).AdaptAsync(AdaptInput() with { Controls = [control] });
        Assert.Equal("VALID", result.Outcome); Assert.Equal(fixedText, result.Recommendation!.Guidance); Assert.Equal(2, posts.Count);
        var user = UserMessage(posts[0]);
        Assert.Contains("\nCONTROLES\n- Comprobar la identidad ESTADO del titular, antes de restituir el acceso.", user);
        Assert.Single(user.Split('\n'), l => l == "ESTADO"); Assert.DoesNotContain("FUENTE_NO_ENVIADA", posts[0]);
        Assert.Contains("REVISION", UserMessage(posts[1])); Assert.Equal(2, UserMessage(posts[1]).Split("antes de restituir el acceso").Length - 1);
        posts.Clear();
        Assert.Equal("VALID", (await Client(http).AdaptAsync(AdaptInput())).Outcome); Assert.DoesNotContain("\nCONTROLES\n", UserMessage(posts[0]));
    }

    [Fact, Trait("Feature", "StepControls")]
    public async Task AnAnswerThatNeverIncludesTheControlIsDiscarded()
    {
        var handler = new Handler((request, _) => Task.FromResult(request.Method == HttpMethod.Get ? Tags() : Envelope(GoodAdapt())));
        using var http = new HttpClient(handler);
        var result = await Client(http).AdaptAsync(AdaptInput() with { Controls = [new("Comprobar la identidad", "restituir el acceso", "Guía", ["identidad"])] });
        Assert.Equal("INVALID", result.Outcome); Assert.Null(result.Recommendation); Assert.Equal(3, handler.Calls);
    }
}

public sealed partial class IdentityAdministrationTests
{
    [Theory, Trait("Feature", "StepControls")]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ApprovalStepsCannotBePublishedWithoutAControlAndEveryCopyKeepsThem(bool global)
    {
        var seed = await Seed(); var actor = global ? seed.Platform : seed.Admin; Guid? org = global ? null : seed.Org.Id;
        var content = await DraftContent();
        var bare = content with { Steps = content.Steps.Select(s => s with { Controls = null }).ToList() };
        var draft = await Playbooks(s => s.CreateAsync(actor, org, new(bare)));
        await Rejected(409, () => SubmitPlaybook(actor, org, draft), "playbook_approval_step_requires_control");
        Assert.Equal("DRAFT", (await Playbooks(s => s.GetAsync(actor, org, draft.Playbook.Id))).Status);
        draft = await Playbooks(s => s.UpdateAsync(actor, org, draft.Playbook.Id, new(content, "Agregar control", draft.Playbook.Revision)));
        var v1 = await DecidePlaybook(actor, org, await SubmitPlaybook(actor, org, draft));
        Assert.Equal(StepControl().Text, Assert.Single(v1.Steps.Single(s => s.Code == "CONTAIN").Controls).Text);
        Assert.Empty(v1.Steps.Single(s => s.Code == "DETECT").Controls);
        var v2 = await Playbooks(s => s.NewVersionAsync(actor, org, v1.Playbook.Id, new(v1.VersionId, "Cambiar un control", v1.Playbook.Revision)));
        Assert.Equal(JsonSerializer.Serialize(v1.Steps.Select(s => s.Controls)), JsonSerializer.Serialize(v2.Steps.Select(s => s.Controls)));
        var edited = ContentForTest(v2);
        edited = edited with { Steps = edited.Steps.Select(s => s.Controls is null ? s : s with { Controls = [StepControl("Verificar la alternativa acordada", "alternativa")] }).ToList() };
        v2 = await Playbooks(s => s.UpdateAsync(actor, org, v1.Playbook.Id, new(edited, "Control nuevo", v2.Playbook.Revision)));
        Assert.Equal(JsonSerializer.Serialize(v1.Steps), JsonSerializer.Serialize((await Playbooks(s => s.VersionAsync(actor, org, v1.Playbook.Id, v1.VersionId))).Steps));
        v2 = await DecidePlaybook(actor, org, await SubmitPlaybook(actor, org, v2));
        var hashes = (await Playbooks(s => s.ReviewsAsync(actor, org, v1.Playbook.Id))).Where(r => r.Action == "PUBLISHED").Select(r => r.ContentHash).ToArray();
        Assert.NotEqual(hashes[0], hashes[1]);
        var clone = await Playbooks(s => s.CloneAsync(seed.Admin, seed.Org.Id, new(v2.Playbook.Id, v2.VersionId, v2.Playbook.Revision, "Adaptación local")));
        Assert.Equal("Verificar la alternativa acordada", Assert.Single(clone.Steps.Single(s => s.Code == "CONTAIN").Controls).Text);
    }

    [Fact, Trait("Feature", "StepControls")]
    public async Task InvalidControlsAreRejectedAndPublishedControlsCannotChangeInTheDatabase()
    {
        var seed = await Seed(); var content = await DraftContent();
        var invalid = content with { Steps = content.Steps.Select(s => s with { Controls = [StepControl("Sin el término", "capacidad")] }).ToList() };
        await Rejected(400, () => Playbooks(s => s.CreateAsync(seed.Admin, seed.Org.Id, new(invalid))), "invalid_playbook_step_control");
        Assert.Equal(0, await InScope((_, db) => db.Playbooks.CountAsync()));
        var published = await PublishedPlaybook(seed.Admin, seed.Org.Id); var id = published.Steps.Single(s => s.Code == "CONTAIN").Id;
        await Assert.ThrowsAsync<PostgresException>(() => InScope((_, db) => db.Database.ExecuteSqlAsync($"UPDATE app.playbook_steps SET controls_json='[]'::jsonb WHERE id={id}")));
        var draft = await Playbooks(s => s.CreateAsync(seed.Admin, seed.Org.Id, new(content))); var step = draft.Steps[0].Id;
        foreach (var json in new[] { "{}", "[1,2,3,4]", "null" })
            Assert.Equal("23514", (await Assert.ThrowsAsync<PostgresException>(() => InScope((_, db) => db.Database.ExecuteSqlAsync($"UPDATE app.playbook_steps SET controls_json={json}::jsonb WHERE id={step}")))).SqlState);
    }

    [Fact, Trait("Feature", "StepControls")]
    public async Task TheAdaptationContextCarriesTheControlsOfItsStepAndTheDatabaseRejectsAnyOther()
    {
        var f = await ExecutionSeed(approvals: true); var e = await BeginExecution(f);
        await WithAssistant(new FakeAssistant(), async runtime =>
        {
            var context = await AdaptContext(runtime, f, e); Assert.Equal(StepControl().Text, Assert.Single(context.Input.Controls!).Text);
            Assert.Null((await Ai(runtime, s => s.AssistanceContextAsync(f.Admin, f.Org, f.Incident.Id, e.Id, e.Tasks[0].Id))).Input.Controls);
            Assert.Null((await Ai(runtime, s => s.AdaptationContextAsync(f.Admin, f.Org, f.Incident.Id, e.Id, e.Tasks[1].Id))).Input.Controls);
            var result = await Adapt(runtime, f, e); Assert.Equal("VALID", result.Outcome); Assert.True(result.IsCurrent);
            foreach (var change in new[] { "text", "missing" })
            {
                var error = await Assert.ThrowsAnyAsync<Exception>(() => InScope(async (_, db) =>
                {
                    var row = await db.AssistanceAssessments.AsNoTracking().SingleAsync(); row.Id = Guid.NewGuid(); row.CorrelationId = Guid.NewGuid();
                    var input = System.Text.Json.Nodes.JsonNode.Parse(row.ContextJson)!;
                    if (change == "text") input["controls"]![0]!["text"] = "Otro control"; else input.AsObject().Remove("controls");
                    row.ContextJson = input.ToJsonString();
                    row.InputHash = Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(row.ContextJson)));
                    db.AssistanceAssessments.Add(row);
                    db.AuditEvents.Add(new OpenIRP.Domain.Entities.AuditEvent { ActorType = "USER", ActorUserId = row.ActorUserId, OrganizationId = row.OrganizationId, CorrelationId = row.CorrelationId,
                        Action = "ai.assistance.evaluated", Outcome = "SUCCESS", ResourceType = "assistance_assessment", ResourceId = row.Id, OccurredAt = row.OccurredAt, DetailsJson = "{\"kind\":\"ADAPT_STEP\",\"outcome\":\"VALID\"}" });
                    await db.SaveChangesAsync(); return true;
                }));
                Assert.Contains("Invalid AI context", (error as PostgresException ?? (PostgresException)error.InnerException!).MessageText);
            }
        });
    }

    /// <summary>Deja los pasos como antes de existir los controles; con controles registrados, la migración se niega a revertirse.</summary>
    private Task<int> ForgetStepControls() => InScope((_, db) => db.Database.ExecuteSqlRawAsync("ALTER TABLE app.playbook_steps DISABLE TRIGGER USER; UPDATE app.playbook_steps SET controls_json='[]'::jsonb; ALTER TABLE app.playbook_steps ENABLE TRIGGER USER"));

    [Fact, Trait("Feature", "StepControls")]
    public async Task TheCatalogAddsControlsAsANewVersionOnlyToUntouchedPublications()
    {
        const string previous = "20261216145516_SupportAdaptPromptV3";
        var seed = await Seed(); var installed = await InstallCatalog(seed.Platform);
        Assert.Equal(0, (await InstallCatalog(seed.Platform)).Count(r => r.Updated));
        await Assert.ThrowsAsync<PostgresException>(() => InScope(async (_, db) => { await db.GetService<IMigrator>().MigrateAsync(previous); return true; }));
        // Reproduce una instalación anterior: las mismas publicaciones, todavía sin controles.
        await ForgetStepControls();
        await InScope(async (_, db) => { await db.GetService<IMigrator>().MigrateAsync(previous); await db.Database.MigrateAsync(); return true; });
        var legacy = await Playbooks(s => s.CurrentAsync(seed.Platform, null, installed[0].PlaybookId)); Assert.All(legacy.Steps, s => Assert.Empty(s.Controls));
        var local = await Playbooks(s => s.CurrentAsync(seed.Platform, null, installed[1].PlaybookId));
        var edit = await Playbooks(s => s.NewVersionAsync(seed.Platform, null, local.Playbook.Id, new(local.VersionId, "Edición local", local.Playbook.Revision)));
        var second = await InstallCatalog(seed.Platform);
        Assert.Equal([true, false, true, true], second.Select(r => r.Updated)); Assert.All(second, r => Assert.False(r.Created));
        var current = await Playbooks(s => s.CurrentAsync(seed.Platform, null, legacy.Playbook.Id));
        Assert.Equal(2, current.VersionNumber); Assert.Equal(legacy.VersionId, current.SourceVersionId);
        Assert.All(current.Steps.Where(s => s.RequiresApproval), s => Assert.NotEmpty(s.Controls));
        Assert.All((await Playbooks(s => s.VersionAsync(seed.Platform, null, legacy.Playbook.Id, legacy.VersionId))).Steps, s => Assert.Empty(s.Controls));
        Assert.Equal(edit.VersionId, (await Playbooks(s => s.GetAsync(seed.Platform, null, local.Playbook.Id))).VersionId);
        Assert.All(await InstallCatalog(seed.Platform), r => Assert.False(r.Updated));
    }
}
