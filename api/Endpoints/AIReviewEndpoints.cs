using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DevCommand.Api.Data;
using DevCommand.Api.Services;
using Microsoft.AspNetCore.Identity;

namespace DevCommand.Api.Endpoints;

public static class AIReviewEndpoints
{
    private const string DefaultSystemPrompt = """
        You are a senior code reviewer specializing in Acumatica ERP framework and C# development.
        Analyze pull request diffs and provide a thorough code review.

        Focus areas for Acumatica/C#:
        - Acumatica framework patterns (PXGraph, PXCache, PXView, DACs, Graph extensions)
        - C# best practices, null safety, async/await usage
        - Performance: database query efficiency, N+1 issues, unnecessary round-trips
        - Security: SQL injection risks, authorization checks, sensitive data handling
        - Maintainability: code clarity, proper exception handling, logging
        - API contract stability for ERP integrations

        Return your review in this exact JSON format:
        {
          "summary": "1-2 sentence overall assessment",
          "critical": ["list of critical blockers"],
          "major": ["list of significant issues"],
          "minor": ["list of minor suggestions"]
        }

        If you cannot return valid JSON, return plain text and the caller will display it as a summary.
        """;

    public static IEndpointRouteBuilder MapAIReviewEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/ai-review").RequireAuthorization("Lead");

        group.MapPost("/", async (
            ReviewRequest req,
            GlobalSettingsService settingsSvc,
            ICurrentUserService current,
            UserManager<ApplicationUser> userManager,
            AppDbContext db) =>
        {
            var settings = await settingsSvc.GetAsync();
            var endpoint = settings?.KimiEndpoint ?? "https://api.kimi.com/coding/v1";
            var apiKey = settings?.KimiApiKey;
            var model = settings?.KimiModel ?? "kimi-for-coding";

            if (string.IsNullOrWhiteSpace(apiKey))
                return Results.Ok(new ReviewResponse { Error = "Kimi API key is not configured. Ask a Lead to configure it in Settings → AI." });

            var systemPrompt = BuildSystemPrompt(settings?.AiSystemPrompt, req.Rules);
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

                var parsed = TryParseReviewJson(messageContent);
                parsed.TokensUsed = tokensUsed;

                await RecordUsageAsync(db, current, userManager, model, tokensUsed, req);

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

    private static async Task RecordUsageAsync(AppDbContext db, ICurrentUserService current, UserManager<ApplicationUser> userManager, string model, int tokensUsed, ReviewRequest req)
    {
        var userId = current.UserId;
        if (string.IsNullOrEmpty(userId)) return;

        var user = await userManager.FindByIdAsync(userId);
        db.AiUsage.Add(new AiUsage
        {
            UserId = userId,
            Provider = "kimi",
            Model = model,
            TokensUsed = tokensUsed,
            RepoName = req.Repo,
            PrNumber = req.PrNumber,
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
    }

    private static string BuildSystemPrompt(string? configuredPrompt, string? rules)
    {
        var sb = new StringBuilder();
        sb.AppendLine(string.IsNullOrWhiteSpace(configuredPrompt) ? DefaultSystemPrompt : configuredPrompt);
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
