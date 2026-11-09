using System.Text.Json;
using System.Text.Json.Nodes;
using OpenIRP.Application.Assistance;
using OpenIRP.Application.Identity;
using OpenIRP.Application.Playbooks;
using OpenIRP.Domain.Entities;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed class PlaybookProposalCompilerTests
{
    private static PlaybookDraftContent Template() => new("Respuesta controlada", Guid.NewGuid(),
        "Objetivo original", "Instrucciones originales",
        new List<PlaybookStepInput>
        {
            new("VERIFY", 10, "Preparación", "No intervenir sin autorización explícita.", true, true, true),
            new("CONTAIN", 20, "Contención", "Preservar evidencia y seguir el procedimiento.", true, false, true),
            new("CHECK", 30, "Verificación", "Comprobar resultados.", false, false, false)
        },
        new List<PlaybookDependencyInput> { new("VERIFY", "CONTAIN"), new("CONTAIN", "CHECK") },
        new List<PlaybookRequirementInput>
        {
            new(Guid.NewGuid(), null, PlaybookRequirementLevel.Required),
            new(Guid.NewGuid(), "VERIFY", PlaybookRequirementLevel.Required),
            new(Guid.NewGuid(), "CONTAIN", PlaybookRequirementLevel.Recommended)
        });

    private static string Good() => JsonSerializer.Serialize(new
    {
        steps = new[] { new { stepCode = "CONTAIN", guidance = "Confirmar el alcance con el responsable antes de intervenir." } },
        cautions = new[] { "La propuesta requiere revisión humana." },
        assumptions = new[] { "Disponibilidad de capacidades aún no verificada." }
    });

    private static string Changed(Action<JsonObject> edit)
    {
        var value = JsonNode.Parse(Good())!.AsObject(); edit(value); return value.ToJsonString();
    }

    [Fact, Trait("Feature", "PlaybookProposalContract")]
    public void NotesPreserveEveryControlOriginalInstructionAndUnchangedStep()
    {
        var template = Template(); var before = JsonSerializer.Serialize(template);
        var result = PlaybookProposalCompiler.Compile(template, Good());
        Assert.Equal(before, JsonSerializer.Serialize(template));
        Assert.Equal(template.Title, result.Content.Title); Assert.Equal(template.CategoryId, result.Content.CategoryId);
        Assert.Equal(template.Objective, result.Content.Objective); Assert.Equal(template.Instructions, result.Content.Instructions);
        Assert.Equal(template.Dependencies.ToArray(), result.Content.Dependencies.ToArray());
        Assert.Equal(template.Requirements.ToArray(), result.Content.Requirements.ToArray());
        Assert.Equal(template.Steps.Count, result.Content.Steps.Count);
        foreach (var original in template.Steps)
        {
            var output = Assert.Single(result.Content.Steps, s => s.Code == original.Code);
            Assert.Equal(original, output with { Instructions = original.Instructions });
            Assert.StartsWith(original.Instructions, output.Instructions);
            if (original.Code != "CONTAIN") Assert.Equal(original.Instructions, output.Instructions);
        }
        Assert.Contains("pendiente de revisión humana", result.Content.Steps[1].Instructions);
        Assert.True(result.RequiresHumanReview); Assert.False(result.AuthorizesExecution);
        Assert.False(result.AuthorizesPublication); Assert.False(result.OriginalResponseStored);
    }

    [Theory, Trait("Feature", "PlaybookProposalContract")]
    [InlineData("isRequired")] [InlineData("requiresApproval")] [InlineData("requiresEvidence")]
    [InlineData("position")] [InlineData("phase")] [InlineData("instructions")]
    public void ModelCannotReplaceAnyStepControlOrOriginalText(string field)
    {
        Reject(Changed(o => o["steps"]![0]![field] = false));
    }

    [Theory, Trait("Feature", "PlaybookProposalContract")]
    [InlineData("dependencies")] [InlineData("requirements")] [InlineData("categoryId")]
    [InlineData("organizationId")] [InlineData("title")] [InlineData("objective")] [InlineData("instructions")]
    [InlineData("tools")] [InlineData("reasoning_content")] [InlineData("thinking")] [InlineData("decision")]
    public void ModelCannotSupplyStructureScopeDecisionsOrReasoning(string field)
    {
        Reject(Changed(o => o[field] = "PRIVATE_INVALID_PAYLOAD"));
    }

    [Theory, Trait("Feature", "PlaybookProposalContract")]
    [InlineData("[]")] [InlineData("null")] [InlineData("{}")] [InlineData("not-json")]
    [InlineData("{\"steps\":[],\"cautions\":[],\"assumptions\":[]}")]
    [InlineData("{\"steps\":[],\"steps\":[],\"cautions\":[],\"assumptions\":[]}")]
    [InlineData("{\"steps\":[{\"stepCode\":\"VERIFY\",\"stepCode\":\"CONTAIN\",\"guidance\":\"test\"}],\"cautions\":[],\"assumptions\":[]}")]
    public void MalformedMissingOrDuplicatePropertiesFailClosed(string raw) => Reject(raw);

    [Theory, Trait("Feature", "PlaybookProposalContract")]
    [InlineData("unknown")] [InlineData("duplicate")] [InlineData("case")]
    [InlineData("null")] [InlineData("wrong-type")] [InlineData("missing")] [InlineData("extra")]
    public void SuggestionsMustReferenceExactUniqueExistingSteps(string invalid)
    {
        Reject(Changed(o =>
        {
            var step = o["steps"]![0]!.AsObject();
            switch (invalid)
            {
                case "unknown": step["stepCode"] = "OTHER"; break;
                case "case": step["stepCode"] = "contain"; break;
                case "duplicate": o["steps"]!.AsArray().Add(step.DeepClone()); break;
                case "null": o["steps"] = null; break;
                case "wrong-type": step["guidance"] = 42; break;
                case "missing": step.Remove("guidance"); break;
                case "extra": step["execute"] = true; break;
            }
        }));
    }

    [Theory, Trait("Feature", "PlaybookProposalContract")]
    [InlineData("<think>reason</think>")] [InlineData("<script>alert(1)</script>")]
    [InlineData("bad\u0000text")] [InlineData("bad\u001btext")] [InlineData("bad\u202Etext")]
    [InlineData("/no_think")] [InlineData(" ")]
    public void UnsafeNotesAreRejectedWithoutReturningTheirContent(string guidance)
    {
        Reject(Changed(o => o["steps"]![0]!["guidance"] = guidance));
    }

    [Theory, Trait("Feature", "PlaybookProposalContract")]
    [InlineData("guidance")] [InlineData("cautions")] [InlineData("assumptions")] [InlineData("bytes")]
    public void BoundsAreEnforcedWithoutTruncation(string field)
    {
        var raw = field == "bytes" ? new string(' ', PlaybookProposalProtocol.MaximumResponseBytes) + Good()
            : Changed(o =>
            {
                if (field == "guidance") o["steps"]![0]!["guidance"] = new string('a', 1501);
                else o[field] = new JsonArray(JsonValue.Create(new string('a', 501)));
            });
        Reject(raw);
    }

    [Theory, Trait("Feature", "PlaybookProposalContract")]
    [InlineData("cautions")] [InlineData("assumptions")]
    public void NotesListsHaveBoundedCountAndRequireText(string field)
    {
        Reject(Changed(o => o[field] = new JsonArray(Enumerable.Range(0, 9).Select(_ => (JsonNode?)JsonValue.Create("note")).ToArray())));
        Reject(Changed(o => o[field] = new JsonArray((JsonNode?)null)));
        Reject(Changed(o => o[field] = "note"));
    }

    [Fact, Trait("Feature", "PlaybookProposalContract")]
    public void ExpansionCannotTruncateOriginalInstructionsOrOverflowDraftLimits()
    {
        var template = Template(); var steps = template.Steps.ToArray();
        steps[1] = steps[1] with { Instructions = new string('x', 7999) };
        var before = JsonSerializer.Serialize(template with { Steps = steps });
        var error = Assert.Throws<IdentityOperationException>(() => PlaybookProposalCompiler.Compile(template with { Steps = steps }, Good()));
        Assert.Equal("invalid_ai_playbook_proposal", error.Code);
        Assert.Equal(before, JsonSerializer.Serialize(template with { Steps = steps }));
    }

    [Theory, Trait("Feature", "PlaybookProposalContract")]
    [InlineData("cycle")] [InlineData("duplicate-code")] [InlineData("unknown-capability-step")]
    public void InvalidTemplateIsNeverRepairedByTheModel(string invalid)
    {
        var template = Template();
        template = invalid switch
        {
            "cycle" => template with { Dependencies = new[] { new PlaybookDependencyInput("VERIFY", "CONTAIN"), new("CONTAIN", "VERIFY") } },
            "duplicate-code" => template with { Steps = new[] { template.Steps[0], template.Steps[0] } },
            _ => template with { Requirements = new[] { new PlaybookRequirementInput(Guid.NewGuid(), "UNKNOWN", PlaybookRequirementLevel.Required) } }
        };
        Assert.Throws<IdentityOperationException>(() => PlaybookProposalCompiler.Compile(template, Good()));
    }

    [Fact, Trait("Feature", "PlaybookProposalContract")]
    public void OutputDoesNotAliasMutableCallerCollectionsAndIsReadOnly()
    {
        var source = Template(); var output = PlaybookProposalCompiler.Compile(source, Good());
        ((List<PlaybookStepInput>)source.Steps).Clear();
        ((List<PlaybookDependencyInput>)source.Dependencies).Clear();
        ((List<PlaybookRequirementInput>)source.Requirements).Clear();
        Assert.Equal(3, output.Content.Steps.Count); Assert.Equal(2, output.Content.Dependencies.Count);
        Assert.Equal(3, output.Content.Requirements.Count);
        Assert.Throws<NotSupportedException>(() => ((IList<PlaybookStepInput>)output.Content.Steps).Clear());
        Assert.Throws<NotSupportedException>(() => ((IList<PlaybookStepSuggestion>)output.Notes.Steps).Clear());
    }

    [Fact, Trait("Feature", "PlaybookProposalContract")]
    public void SuggestionsCannotReorderStepsOrChangeTheDependencyGraph()
    {
        var source = Template();
        var raw = Changed(o => o["steps"]!.AsArray().Insert(0, new JsonObject { ["stepCode"] = "CHECK", ["guidance"] = "Registrar lo observado." }));
        var output = PlaybookProposalCompiler.Compile(source, raw);
        Assert.Equal(source.Steps.Select(s => s.Code), output.Content.Steps.Select(s => s.Code));
        Assert.Equal(source.Dependencies.ToArray(), output.Content.Dependencies.ToArray());
    }

    private static void Reject(string raw)
    {
        var error = Assert.Throws<IdentityOperationException>(() => PlaybookProposalCompiler.Compile(Template(), raw));
        Assert.Equal(400, error.StatusCode); Assert.Equal("invalid_ai_playbook_proposal", error.Code);
        Assert.DoesNotContain("PRIVATE_INVALID_PAYLOAD", error.Message);
    }
}
