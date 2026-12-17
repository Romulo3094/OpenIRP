using System.Globalization;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace OpenIRP.Application.Playbooks;

/// <summary>
/// Exigencia que el paso impone a cualquier orientación sobre él. <paramref name="Terms"/> son palabras del propio
/// control que el servidor busca en la respuesta de la IA; <paramref name="BeforeAction"/> es la acción que condiciona.
/// </summary>
public sealed record PlaybookStepControl(string Text, string BeforeAction, string Source, IReadOnlyList<string> Terms);

public static class PlaybookStepControls
{
    // Límites breves: los controles comparten el presupuesto de entrada de 4096 bytes del modelo local.
    public const int MaxControls = 3, MaxText = 160, MaxBeforeAction = 100, MaxSource = 200, MaxTerms = 3, MaxTerm = 40;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    public static bool Valid(IReadOnlyList<PlaybookStepControl>? controls) => controls is null
        || controls.Count <= MaxControls && controls.All(Valid)
        && controls.Select(c => Plain(c.Text.Trim())).Distinct(StringComparer.Ordinal).Count() == controls.Count;

    private static bool Valid(PlaybookStepControl? control) => control is not null
        && Line(control.Text, MaxText) && Line(control.BeforeAction, MaxBeforeAction) && Line(control.Source, MaxSource)
        && control.Terms is { Count: >= 1 and <= MaxTerms }
        && control.Terms.All(t => Line(t, MaxTerm) && Regex.IsMatch(t.Trim(), @"\A[\p{L}\p{Nd}]{3}[\p{L}\p{Nd} -]*\z")
            // Un término ajeno al control haría que la comprobación aprobase algo distinto de lo revisado.
            && Regex.IsMatch(Plain(control.Text), TermPattern(t)))
        && control.Terms.Select(t => Plain(t.Trim())).Distinct(StringComparer.Ordinal).Count() == control.Terms.Count;

    private static bool Line(string? value, int max) => !string.IsNullOrWhiteSpace(value) && value.Length <= max
        && !value.Any(c => char.IsControl(c) || char.IsSurrogate(c) || c is '<' or '>' || (int)c is 0x2028 or 0x2029);

    /// <summary>Una lista vacía equivale a no declarar controles: así no cambia la huella de las versiones anteriores.</summary>
    public static IReadOnlyList<PlaybookStepControl>? Normalize(IReadOnlyList<PlaybookStepControl>? controls) =>
        controls is null or { Count: 0 } ? null : Array.AsReadOnly(controls.Select(c => new PlaybookStepControl(c.Text.Trim(),
            c.BeforeAction.Trim(), c.Source.Trim(), Array.AsReadOnly(c.Terms.Select(t => t.Trim()).ToArray()))).ToArray());

    public static string Serialize(IReadOnlyList<PlaybookStepControl>? controls) =>
        JsonSerializer.Serialize(Normalize(controls) ?? [], Json);

    public static IReadOnlyList<PlaybookStepControl>? Parse(string json) =>
        Normalize(JsonSerializer.Deserialize<PlaybookStepControl[]>(json, Json));

    public static string Plain(string value) => string.Concat(value.ToLowerInvariant().Normalize(NormalizationForm.FormD)
        .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark));

    /// <summary>Patrón sobre texto ya pasado por <see cref="Plain"/>: admite plurales y flexiones cortas de cada palabra.</summary>
    public static string TermPattern(string term) => @"\b" + string.Join(@"\w*[\s-]+", Regex.Split(Plain(term.Trim()), @"[\s-]+")
        .Where(w => w.Length > 0).Select(w => Regex.Escape(w[..Math.Max(Math.Min(w.Length, 4), (int)Math.Ceiling(w.Length * .75))])));
}
