using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DevCommand.Api.Services;

namespace DevCommand.Api.Endpoints;

public static class AIReviewEndpoints
{
    public static IEndpointRouteBuilder MapAIReviewEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/ai-review");

        group.MapPost("/", async (ReviewRequest req, SettingsService settingsSvc) =>
        {
            var settings = await settingsSvc.GetAsync();
            var endpoint = settings?.KimiEndpoint ?? "https://api.kimi.com/coding/v1";
            var apiKey = settings?.KimiApiKey;
            var model = settings?.KimiModel ?? "kimi-for-coding";

            if (string.IsNullOrWhiteSpace(apiKey))
                return Results.Ok(new ReviewResponse { Error = "Kimi API key is not configured. Go to Settings → AI." });

            // Build system prompt with Acumatica ERP + C# context + repo rules
            var systemPrompt = BuildSystemPrompt(req.Rules);

            // Build user content with PR metadata + diffs
            var userContent = BuildUserContent(req);

            var body = new
            {
                model,
                messages = new[]
                {
                    new { role = "system", content = systemPrompt },
                    new { role = "user", content = userContent }
                },
                max_tokens = 16384
            };

            using var client = new HttpClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
            client.Timeout = TimeSpan.FromSeconds(120);

            var json = JsonSerializer.Serialize(body);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            try
            {
                var res = await client.PostAsync($"{endpoint.TrimEnd('/')}/chat/completions", content);
                var resBody = await res.Content.ReadAsStringAsync();

                if (!res.IsSuccessStatusCode)
                {
                    var status = (int)res.StatusCode;
                    var message = TryExtractErrorMessage(resBody) ?? resBody;
                    if (status == 401 || status == 403)
                        return Results.Ok(new ReviewResponse { Error = $"Kimi API key invalid or expired. ({message})" });
                    if (status == 429)
                        return Results.Ok(new ReviewResponse { Error = $"Kimi rate limit exceeded. ({message})" });
                    return Results.Ok(new ReviewResponse { Error = $"Kimi API error {status}: {message}" });
                }

                var doc = JsonDocument.Parse(resBody);
                var choice = doc.RootElement.GetProperty("choices")[0];
                var messageContent = choice.GetProperty("message").GetProperty("content").GetString() ?? "";
                var usage = doc.RootElement.TryGetProperty("usage", out var u) ? u : default;
                var tokensUsed = usage.ValueKind != JsonValueKind.Undefined && usage.TryGetProperty("total_tokens", out var t) ? t.GetInt32() : 0;

                // Try to parse as JSON first, fallback to raw text (Option A)
                var parsed = TryParseReviewJson(messageContent);
                parsed.TokensUsed = tokensUsed;
                return Results.Ok(parsed);
            }
            catch (TimeoutException)
            {
                return Results.Ok(new ReviewResponse { Error = "Kimi API request timed out after 120 seconds. Try with fewer files or a smaller PR." });
            }
            catch (Exception ex)
            {
                return Results.Ok(new ReviewResponse { Error = $"Kimi connection failed: {ex.Message}" });
            }
        });

        return app;
    }

    private static string BuildSystemPrompt(string? rules)
    {
        var sb = new StringBuilder();
        sb.AppendLine("You are a senior code reviewer specializing in Acumatica ERP framework and C# development.");
        sb.AppendLine("Analyze pull request diffs and provide a thorough code review.");
        sb.AppendLine();
        sb.AppendLine("Focus areas for Acumatica/C#:");
        sb.AppendLine("- Acumatica framework patterns (PXGraph, PXCache, PXView, DACs, Graph extensions)");
        sb.AppendLine("- C# best practices, null safety, async/await usage");
        sb.AppendLine("- Performance: database query efficiency, N+1 issues, unnecessary round-trips");
        sb.AppendLine("- Security: SQL injection risks, authorization checks, sensitive data handling");
        sb.AppendLine("- Maintainability: code clarity, proper exception handling, logging");
        sb.AppendLine("- API contract stability for ERP integrations");
        sb.AppendLine();
        sb.AppendLine("Return your review in this exact JSON format:");
        sb.AppendLine("{");
        sb.AppendLine("  \"summary\": \"1-2 sentence overall assessment\",");
        sb.AppendLine("  \"critical\": [\"list of critical blockers\"],");
        sb.AppendLine("  \"major\": [\"list of significant issues\"],");
        sb.AppendLine("  \"minor\": [\"list of minor suggestions\"]");
        sb.AppendLine("}");
        sb.AppendLine();
        sb.AppendLine("If you cannot return valid JSON, return plain text and the caller will display it as a summary.");
        sb.AppendLine();

        if (!string.IsNullOrWhiteSpace(rules))
        {
            sb.AppendLine("=== REPOSITORY-SPECIFIC RULES ===");
            sb.AppendLine(rules);
        }

        return sb.ToString();
    }

    private static string BuildUserContent(ReviewRequest req)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"Repository: {req.Repo}");
        sb.AppendLine($"PR Title: {req.Title}");
        sb.AppendLine($"PR Number: #{req.PrNumber}");
        sb.AppendLine();
        sb.AppendLine("=== DIFFS ===");

        var totalChars = 0;
        const int maxChars = 150_000;
        var truncated = false;

        foreach (var patch in req.DiffPatches ?? [])
        {
            if (string.IsNullOrWhiteSpace(patch)) continue;

            if (totalChars + patch.Length > maxChars)
            {
                var remaining = maxChars - totalChars;
                if (remaining > 0)
                    sb.AppendLine(patch[..remaining]);
                truncated = true;
                break;
            }

            sb.AppendLine(patch);
            totalChars += patch.Length;
        }

        if (truncated)
            sb.AppendLine("\n[... diff truncated due to length ...]");

        return sb.ToString();
    }

    private static ReviewResponse TryParseReviewJson(string content)
    {
        // Try to extract JSON from markdown code blocks
        var jsonText = content;
        if (content.Contains("```json"))
        {
            var start = content.IndexOf("```json") + 7;
            var end = content.LastIndexOf("```");
            if (end > start)
                jsonText = content[start..end].Trim();
        }
        else if (content.Contains("```"))
        {
            var start = content.IndexOf("```") + 3;
            var end = content.LastIndexOf("```");
            if (end > start)
                jsonText = content[start..end].Trim();
        }

        try
        {
            var doc = JsonDocument.Parse(jsonText);
            var root = doc.RootElement;

            return new ReviewResponse
            {
                Summary = root.TryGetProperty("summary", out var s) ? s.GetString() ?? "" : "",
                Critical = GetStringArray(root, "critical"),
                Major = GetStringArray(root, "major"),
                Minor = GetStringArray(root, "minor")
            };
        }
        catch
        {
            // Fallback: return raw text as summary (Option A)
            return new ReviewResponse
            {
                Summary = content.Trim(),
                Critical = [],
                Major = [],
                Minor = []
            };
        }
    }

    private static List<string> GetStringArray(JsonElement element, string propertyName)
    {
        if (!element.TryGetProperty(propertyName, out var prop) || prop.ValueKind != JsonValueKind.Array)
            return [];

        var list = new List<string>();
        foreach (var item in prop.EnumerateArray())
        {
            if (item.ValueKind == JsonValueKind.String)
                list.Add(item.GetString() ?? "");
        }
        return list;
    }

    private static string? TryExtractErrorMessage(string json)
    {
        try
        {
            var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("error", out var err))
            {
                if (err.ValueKind == JsonValueKind.String)
                    return err.GetString();
                if (err.TryGetProperty("message", out var msg))
                    return msg.GetString();
            }
        }
        catch { }
        return null;
    }
}

public class ReviewRequest
{
    public int PrNumber { get; set; }
    public string Repo { get; set; } = "";
    public string Title { get; set; } = "";
    public List<string>? DiffPatches { get; set; }
    public string? Rules { get; set; }
}

public class ReviewResponse
{
    public string Summary { get; set; } = "";
    public List<string> Critical { get; set; } = [];
    public List<string> Major { get; set; } = [];
    public List<string> Minor { get; set; } = [];
    public int TokensUsed { get; set; }
    public string? Error { get; set; }
}
