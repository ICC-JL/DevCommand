using DevCommand.Api.Data;
using DevCommand.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace DevCommand.Api.Endpoints;

public static class SettingsEndpoints
{
    public static IEndpointRouteBuilder MapSettingsEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/settings").RequireAuthorization();

        // ─── Global settings (Lead only) ───
        group.MapGet("/global", async (GlobalSettingsService svc) =>
        {
            var settings = await svc.GetAsync();
            if (settings == null) return Results.NotFound();
            return Results.Ok(MapToGlobalDto(settings));
        }).RequireAuthorization("Lead");

        group.MapPost("/global", async ([FromBody] GlobalSettingsDto dto, GlobalSettingsService svc) =>
        {
            var existing = await svc.GetAsync();
            var settings = new GlobalSettings
            {
                Id = 1,
                CasesApiUrl = dto.CasesApiUrl,
                MatrixApiUrl = dto.MatrixApiUrl,
                ViewerGitHubPat = dto.ViewerGitHubPat,
                ViewerGitHubAccountType = dto.ViewerGitHubAccountType ?? "personal",
                ViewerGitHubOrg = dto.ViewerGitHubOrg,
                ActiveAiProvider = dto.ActiveAiProvider ?? "kimi",
                AiSystemPrompt = dto.AiSystemPrompt,
                PetSystemPrompt = dto.PetSystemPrompt,
                KimiEndpoint = dto.KimiEndpoint,
                KimiApiKey = dto.KimiApiKey,
                KimiModel = dto.KimiModel,
                OpencodeEndpoint = dto.OpencodeEndpoint,
                OpencodeApiKey = dto.OpencodeApiKey,
                OpencodeModel = dto.OpencodeModel,
                OpenrouterEndpoint = dto.OpenrouterEndpoint,
                OpenrouterApiKey = dto.OpenrouterApiKey,
                OpenrouterModel = dto.OpenrouterModel
            };

            settings.ViewerGitHubPat = GlobalSettingsService.PreserveSecret(settings.ViewerGitHubPat, existing?.ViewerGitHubPat);
            settings.KimiApiKey = GlobalSettingsService.PreserveSecret(settings.KimiApiKey, existing?.KimiApiKey);
            settings.OpencodeApiKey = GlobalSettingsService.PreserveSecret(settings.OpencodeApiKey, existing?.OpencodeApiKey);
            settings.OpenrouterApiKey = GlobalSettingsService.PreserveSecret(settings.OpenrouterApiKey, existing?.OpenrouterApiKey);

            var saved = await svc.SaveAsync(settings);
            return Results.Ok(MapToGlobalDto(saved));
        }).RequireAuthorization("Lead");

        // ─── Per-user preferences (all roles) ───
        group.MapGet("/preferences", async (UserSettingsService svc) =>
        {
            var settings = await svc.GetForCurrentUserAsync();
            return Results.Ok(MapToPreferencesDto(settings));
        });

        group.MapPost("/preferences", async ([FromBody] PreferencesDto dto, UserSettingsService svc) =>
        {
            var settings = new UserSettings
            {
                RefreshCases = dto.RefreshCases,
                RefreshPrs = dto.RefreshPrs,
                RefreshEmails = dto.RefreshEmails,
                NotificationsNewPr = dto.NotificationsNewPr,
                NotificationsNewCase = dto.NotificationsNewCase,
                NotificationsNewEmail = dto.NotificationsNewEmail,
                NotificationsSyncFailure = dto.NotificationsSyncFailure,
                DefaultLanding = dto.DefaultLanding,
                AmbientCharacter = dto.AmbientCharacter,
                FontStyle = dto.FontStyle,
                Theme = dto.Theme
            };
            var saved = await svc.SaveForCurrentUserAsync(settings);
            return Results.Ok(MapToPreferencesDto(saved));
        });

        // ─── Per-user integrations (Lead + Dev only) ───
        group.MapGet("/integrations", async (UserIntegrationsService svc) =>
        {
            var integration = await svc.GetForCurrentUserAsync();
            return Results.Ok(integration == null ? new IntegrationsDto() : MapToIntegrationsDto(integration));
        }).RequireAuthorization("DevOrLead");

        group.MapPost("/integrations", async ([FromBody] IntegrationsDto dto, UserIntegrationsService svc) =>
        {
            var existing = await svc.GetForCurrentUserAsync();
            var integration = new UserIntegration
            {
                GitHubPat = dto.GitHubPat,
                GitHubAccountType = dto.GitHubAccountType ?? "personal",
                GitHubOrg = dto.GitHubOrg,
                CasesApiKey = dto.CasesApiKey
            };

            integration.GitHubPat = UserIntegrationsService.PreserveSecret(integration.GitHubPat, existing?.GitHubPat);
            integration.CasesApiKey = UserIntegrationsService.PreserveSecret(integration.CasesApiKey, existing?.CasesApiKey);

            var saved = await svc.SaveForCurrentUserAsync(integration);
            return Results.Ok(MapToIntegrationsDto(saved));
        }).RequireAuthorization("DevOrLead");

        // ─── Test connection ───
        group.MapPost("/test-connection", async (
            [FromBody] TestConnectionRequest req,
            GitHubProxyService github,
            GlobalSettingsService globalSettings,
            ICurrentUserService current) =>
        {
            if (req.Type == "github")
            {
                if (!current.IsInRole("Lead") && !current.IsInRole("Dev") && !current.IsInRole("Viewer"))
                    return Results.Forbid();
                var result = await github.TestConnectionAsync();
                return Results.Ok(new { ok = result.Ok, message = result.Message });
            }

            if (req.Type == "kimi")
            {
                if (!current.IsInRole("Lead"))
                    return Results.Forbid();
                var settings = await globalSettings.GetAsync();
                var endpoint = settings?.KimiEndpoint ?? "https://api.kimi.com/coding/v1";
                var apiKey = settings?.KimiApiKey;
                var model = settings?.KimiModel ?? "kimi-for-coding";

                if (string.IsNullOrWhiteSpace(apiKey))
                    return Results.Ok(new { ok = false, message = "Kimi API key is not configured." });

                using var client = new HttpClient();
                client.DefaultRequestHeaders.Add("Authorization", $"Bearer {apiKey}");
                var body = new { model, messages = new[] { new { role = "user", content = "Hi" } }, max_tokens = 5 };
                var json = System.Text.Json.JsonSerializer.Serialize(body);
                var content = new StringContent(json, System.Text.Encoding.UTF8, "application/json");
                try
                {
                    var res = await client.PostAsync($"{endpoint.TrimEnd('/')}/chat/completions", content);
                    if (res.IsSuccessStatusCode)
                        return Results.Ok(new { ok = true, message = $"Kimi connection OK. Model: {model}" });
                    var err = await res.Content.ReadAsStringAsync();
                    return Results.Ok(new { ok = false, message = $"Kimi API error ({res.StatusCode}): {err}" });
                }
                catch (Exception ex)
                {
                    return Results.Ok(new { ok = false, message = $"Kimi connection failed: {ex.Message}" });
                }
            }

            if (req.Type == "openrouter")
            {
                if (!current.IsInRole("Lead"))
                    return Results.Forbid();
                var settings = await globalSettings.GetAsync();
                var endpoint = settings?.OpenrouterEndpoint ?? "https://openrouter.ai/api/v1";
                var apiKey = settings?.OpenrouterApiKey;
                var model = settings?.OpenrouterModel ?? "meta-llama/llama-3.1-8b-instruct:free";

                if (string.IsNullOrWhiteSpace(apiKey))
                    return Results.Ok(new { ok = false, message = "OpenRouter API key is not configured." });

                using var client = new HttpClient();
                client.DefaultRequestHeaders.Add("Authorization", $"Bearer {apiKey}");
                client.DefaultRequestHeaders.Add("HTTP-Referer", "https://devcommand.local");
                client.DefaultRequestHeaders.Add("X-Title", "DevCommand");
                var body = new { model, messages = new[] { new { role = "user", content = "Hi" } }, max_tokens = 5 };
                var json = System.Text.Json.JsonSerializer.Serialize(body, new System.Text.Json.JsonSerializerOptions { PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.SnakeCaseLower });
                var content = new StringContent(json, System.Text.Encoding.UTF8, "application/json");
                try
                {
                    var res = await client.PostAsync($"{endpoint.TrimEnd('/')}/chat/completions", content);
                    if (res.IsSuccessStatusCode)
                        return Results.Ok(new { ok = true, message = $"OpenRouter connection OK. Model: {model}" });
                    var err = await res.Content.ReadAsStringAsync();
                    return Results.Ok(new { ok = false, message = $"OpenRouter API error ({res.StatusCode}): {err}" });
                }
                catch (Exception ex)
                {
                    return Results.Ok(new { ok = false, message = $"OpenRouter connection failed: {ex.Message}" });
                }
            }

            return Results.Ok(new { ok = true, message = $"{req.Type} connection test not yet implemented." });
        });

        return app;
    }

    private static GlobalSettingsDto MapToGlobalDto(GlobalSettings s) => new()
    {
        CasesApiUrl = s.CasesApiUrl,
        MatrixApiUrl = s.MatrixApiUrl,
        ViewerGitHubPat = GlobalSettingsService.Mask(s.ViewerGitHubPat),
        ViewerGitHubAccountType = s.ViewerGitHubAccountType,
        ViewerGitHubOrg = s.ViewerGitHubOrg,
        ActiveAiProvider = s.ActiveAiProvider,
        AiSystemPrompt = s.AiSystemPrompt,
        PetSystemPrompt = s.PetSystemPrompt,
        KimiEndpoint = s.KimiEndpoint,
        KimiApiKey = GlobalSettingsService.Mask(s.KimiApiKey),
        KimiModel = s.KimiModel,
        OpencodeEndpoint = s.OpencodeEndpoint,
        OpencodeApiKey = GlobalSettingsService.Mask(s.OpencodeApiKey),
        OpencodeModel = s.OpencodeModel,
        OpenrouterEndpoint = s.OpenrouterEndpoint,
        OpenrouterApiKey = GlobalSettingsService.Mask(s.OpenrouterApiKey),
        OpenrouterModel = s.OpenrouterModel,
        UpdatedAt = s.UpdatedAt
    };

    private static PreferencesDto MapToPreferencesDto(UserSettings s) => new()
    {
        RefreshCases = s.RefreshCases,
        RefreshPrs = s.RefreshPrs,
        RefreshEmails = s.RefreshEmails,
        NotificationsNewPr = s.NotificationsNewPr,
        NotificationsNewCase = s.NotificationsNewCase,
        NotificationsNewEmail = s.NotificationsNewEmail,
        NotificationsSyncFailure = s.NotificationsSyncFailure,
        DefaultLanding = s.DefaultLanding,
        AmbientCharacter = s.AmbientCharacter,
        FontStyle = s.FontStyle,
        Theme = s.Theme,
        UpdatedAt = s.UpdatedAt
    };

    private static IntegrationsDto MapToIntegrationsDto(UserIntegration i) => new()
    {
        GitHubPat = UserIntegrationsService.Mask(i.GitHubPat),
        GitHubAccountType = i.GitHubAccountType,
        GitHubOrg = i.GitHubOrg,
        CasesApiKey = UserIntegrationsService.Mask(i.CasesApiKey),
        UpdatedAt = i.UpdatedAt
    };
}

public class GlobalSettingsDto
{
    public string? CasesApiUrl { get; set; }
    public string? MatrixApiUrl { get; set; }
    public string? ViewerGitHubPat { get; set; }
    public string ViewerGitHubAccountType { get; set; } = "personal";
    public string? ViewerGitHubOrg { get; set; }
    public string ActiveAiProvider { get; set; } = "kimi";
    public string? AiSystemPrompt { get; set; }
    public string? PetSystemPrompt { get; set; }
    public string? KimiEndpoint { get; set; }
    public string? KimiApiKey { get; set; }
    public string? KimiModel { get; set; }
    public string? OpencodeEndpoint { get; set; }
    public string? OpencodeApiKey { get; set; }
    public string? OpencodeModel { get; set; }
    public string? OpenrouterEndpoint { get; set; }
    public string? OpenrouterApiKey { get; set; }
    public string? OpenrouterModel { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class PreferencesDto
{
    public int RefreshCases { get; set; } = 5;
    public int RefreshPrs { get; set; } = 2;
    public int RefreshEmails { get; set; } = 3;
    public bool NotificationsNewPr { get; set; } = true;
    public bool NotificationsNewCase { get; set; } = true;
    public bool NotificationsNewEmail { get; set; } = false;
    public bool NotificationsSyncFailure { get; set; } = true;
    public string DefaultLanding { get; set; } = "home";
    public string AmbientCharacter { get; set; } = "soot";
    public string FontStyle { get; set; } = "default";
    public string Theme { get; set; } = "system";
    public DateTime UpdatedAt { get; set; }
}

public class IntegrationsDto
{
    public string? GitHubPat { get; set; }
    public string GitHubAccountType { get; set; } = "personal";
    public string? GitHubOrg { get; set; }
    public string? CasesApiKey { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class TestConnectionRequest
{
    public string Type { get; set; } = "";
}
