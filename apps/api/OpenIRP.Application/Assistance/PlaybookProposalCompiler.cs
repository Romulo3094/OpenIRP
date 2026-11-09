using System.Globalization;
using System.Text;
using System.Text.Json;
using OpenIRP.Application.Identity;
using OpenIRP.Application.Playbooks;

namespace OpenIRP.Application.Assistance;

public static class PlaybookProposalProtocol
{
    public const string Kind = "PROPOSE_PLAYBOOK";
    public const string PromptVersion = "openirp-propose-playbook-notes-v1";
    public const string SchemaVersion = "openirp-playbook-proposal-notes-v1";
    public const int MaximumResponseBytes = 16384;
}

public sealed record PlaybookStepSuggestion(string StepCode, string Guidance);
public sealed record PlaybookProposalNotes(IReadOnlyList<PlaybookStepSuggestion> Steps,
    IReadOnlyList<string> Cautions, IReadOnlyList<string> Assumptions);

// This is an in-memory candidate, never a stored proposal, permission or published version.
public sealed record CompiledPlaybookProposal(PlaybookProposalNotes Notes, PlaybookDraftContent Content)
{
    public string Kind => PlaybookProposalProtocol.Kind;
    public string SchemaVersion => PlaybookProposalProtocol.SchemaVersion;
    public bool RequiresHumanReview => true;
    public bool AuthorizesExecution => false;
    public bool AuthorizesPublication => false;
    public bool OriginalResponseStored => false;
}

/// <summary>
/// Prepares additive notes against an already authorized template. Callers must acquire and
/// revalidate that template and current organization permissions before any persistence.
/// This pure compiler performs no authorization, inference, I/O or state transition.
/// </summary>
public static class PlaybookProposalCompiler
{
    private const string Separator = "\n\n[Propuesta de IA pendiente de revisión humana; no sustituye los controles del paso]\n";

    public static CompiledPlaybookProposal Compile(PlaybookDraftContent template, string response)
    {
        // Snapshot caller-owned collections before validation. No output aliases mutable lists.
        if (template is null || template.Steps is null || template.Dependencies is null || template.Requirements is null)
            throw new IdentityOperationException(400, "invalid_playbook_content");
        var source = template with
        {
            Steps = Array.AsReadOnly(template.Steps.ToArray()),
            Dependencies = Array.AsReadOnly(template.Dependencies.ToArray()),
            Requirements = Array.AsReadOnly(template.Requirements.ToArray())
        };
        PlaybookDraftValidator.Validate(source);
        var notes = Parse(source.Steps.Select(s => s.Code).ToArray(), response);
        var byCode = notes.Steps.ToDictionary(s => s.StepCode, StringComparer.Ordinal);
        // Copy every structural field from the template. The model cannot supply replacements
        // for flags, capabilities, category, phases, positions, edges or original instructions.
        var content = source with
        {
            Steps = Array.AsReadOnly(source.Steps.Select(s => byCode.TryGetValue(s.Code, out var note)
                ? s with { Instructions = s.Instructions + Separator + note.Guidance }
                : s with { }).ToArray())
        };
        // Refuse overflow instead of truncating original instructions or generated notes.
        if (content.Steps.Any(s => s.Instructions.Length > 8000)) throw Invalid();
        PlaybookDraftValidator.Validate(content);
        return new(notes, content);
    }

    public static PlaybookProposalNotes Parse(IReadOnlyCollection<string> allowedCodes, string response)
    {
        if (allowedCodes is null || allowedCodes.Count is < 1 or > 100
            || allowedCodes.Any(string.IsNullOrWhiteSpace) || allowedCodes.Distinct(StringComparer.Ordinal).Count() != allowedCodes.Count) throw Invalid();
        if (response is null || Encoding.UTF8.GetByteCount(response) > PlaybookProposalProtocol.MaximumResponseBytes)
            throw Invalid();
        PlaybookProposalNotes notes;
        try
        {
            using var document = JsonDocument.Parse(response, new JsonDocumentOptions { MaxDepth = 6 });
            var root = document.RootElement;
            ExactObject(root, "steps", "cautions", "assumptions");
            var steps = root.GetProperty("steps");
            if (steps.ValueKind != JsonValueKind.Array || steps.GetArrayLength() is < 1 or > 100) throw Invalid();
            var suggestions = new List<PlaybookStepSuggestion>();
            var codes = allowedCodes.ToHashSet(StringComparer.Ordinal);
            var seen = new HashSet<string>(StringComparer.Ordinal);
            foreach (var step in steps.EnumerateArray())
            {
                ExactObject(step, "stepCode", "guidance");
                var code = Text(step.GetProperty("stepCode"), 60);
                if (!codes.Contains(code) || !seen.Add(code)) throw Invalid();
                suggestions.Add(new(code, Text(step.GetProperty("guidance"), 1500)));
            }
            notes = new(suggestions.AsReadOnly(), Texts(root.GetProperty("cautions")), Texts(root.GetProperty("assumptions")));
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException) { throw Invalid(); }
        return notes;
    }

    private static IdentityOperationException Invalid() => new(400, "invalid_ai_playbook_proposal");

    private static void ExactObject(JsonElement value, params string[] fields)
    {
        if (value.ValueKind != JsonValueKind.Object) throw Invalid();
        var properties = value.EnumerateObject().ToArray();
        if (properties.Length != fields.Length || properties.Select(p => p.Name).Distinct(StringComparer.Ordinal).Count() != fields.Length
            || properties.Any(p => !fields.Contains(p.Name, StringComparer.Ordinal))) throw Invalid();
    }

    private static string Text(JsonElement value, int maximum)
    {
        if (value.ValueKind != JsonValueKind.String) throw Invalid();
        var text = value.GetString()!;
        if (string.IsNullOrWhiteSpace(text) || text.Length > maximum
            || text.Any(c => c is '<' or '>' || char.IsControl(c) && c is not ('\r' or '\n' or '\t')
                || char.GetUnicodeCategory(c) == UnicodeCategory.Format)
            || text.Contains("/no_think", StringComparison.OrdinalIgnoreCase)) throw Invalid();
        return text;
    }

    private static IReadOnlyList<string> Texts(JsonElement value)
    {
        if (value.ValueKind != JsonValueKind.Array || value.GetArrayLength() > 8) throw Invalid();
        return Array.AsReadOnly(value.EnumerateArray().Select(s => Text(s, 500)).ToArray());
    }
}
