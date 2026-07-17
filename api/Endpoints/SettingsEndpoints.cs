using DevCommand.Api.Data;
using DevCommand.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace DevCommand.Api.Endpoints;

public static class SettingsEndpoints
{
    public static IEndpointRouteBuilder MapSettingsEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/settings");

        group.MapGet("/", async (SettingsService svc) =>
        {
            var settings = await svc.GetAsync();
            if (settings == null) return Results.NotFound();
            return Results.Ok(MapToDto(settings));
        });

        group.MapPost("/", async (SettingsDto dto, SettingsService svc) =>
        {
            var settings = new Settings
            {
                Id = 1,
                CasesApiUrl = dto.CasesApiUrl,
                CasesApiKey = dto.CasesApiKey,
                MatrixApiUrl = dto.MatrixApiUrl,
                GithubAccountType = dto.GithubAccountType ?? "personal",
                GithubOrg = dto.GithubOrg,
                GithubPat = dto.GithubPat,
                OutlookTenant = dto.OutlookTenant,
                OutlookClientId = dto.OutlookClientId,
                KimiEndpoint = dto.KimiEndpoint,
                KimiApiKey = dto.KimiApiKey,
                KimiModel = dto.KimiModel,
                OpencodeEndpoint = dto.OpencodeEndpoint,
                OpencodeApiKey = dto.OpencodeApiKey,
                OpenrouterEndpoint = dto.OpenrouterEndpoint,
                OpenrouterApiKey = dto.OpenrouterApiKey,
                OpenrouterModel = dto.OpenrouterModel,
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

            var existing = await svc.GetAsync();

            // Preserve secrets if the incoming value is empty, whitespace, or contains the mask character (•)
            // which means the frontend sent back a masked placeholder instead of a real value.
            settings.GithubPat = PreserveSecret(settings.GithubPat, existing?.GithubPat);
            settings.CasesApiKey = PreserveSecret(settings.CasesApiKey, existing?.CasesApiKey);
            settings.KimiApiKey = PreserveSecret(settings.KimiApiKey, existing?.KimiApiKey);
            settings.OpencodeApiKey = PreserveSecret(settings.OpencodeApiKey, existing?.OpencodeApiKey);
            settings.OpenrouterApiKey = PreserveSecret(settings.OpenrouterApiKey, existing?.OpenrouterApiKey);

            var saved = await svc.SaveAsync(settings);
            return Results.Ok(MapToDto(saved));
        });

        group.MapPost("/test-connection", async ([FromBody] TestConnectionRequest req, GitHubProxyService github, SettingsService settingsSvc) =>
        {
            if (req.Type == "github")
            {
                var result = await github.TestConnectionAsync();
                return Results.Ok(new { ok = result.Ok, message = result.Message });
            }

            if (req.Type == "kimi")
            {
                var settings = await settingsSvc.GetAsync();
                var endpoint = settings?.KimiEndpoint ?? "https://api.kimi.com/coding/v1";
                var apiKey = settings?.KimiApiKey;
                var model = settings?.KimiModel ?? "kimi-for-coding";

                if (string.IsNullOrWhiteSpace(apiKey))
                    return Results.Ok(new { ok = false, message = "Kimi API key is not configured." });

                using var client = new HttpClient();
                client.DefaultRequestHeaders.Add("Authorization", $"Bearer {apiKey}");
                var body = new
                {
                    model,
                    messages = new[] { new { role = "user", content = "Hi" } },
                    max_tokens = 5
                };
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

            // For other integrations, basic placeholder
            return Results.Ok(new { ok = true, message = $"{req.Type} connection test not yet implemented." });
        });

        return app;
    }

    private static SettingsDto MapToDto(Settings s)
    {
        return new SettingsDto
        {
            CasesApiUrl = s.CasesApiUrl,
            CasesApiKey = Mask(s.CasesApiKey),
            MatrixApiUrl = s.MatrixApiUrl,
            GithubAccountType = s.GithubAccountType,
            GithubOrg = s.GithubOrg,
            GithubPat = Mask(s.GithubPat),
            OutlookTenant = s.OutlookTenant,
            OutlookClientId = s.OutlookClientId,
            KimiEndpoint = s.KimiEndpoint,
            KimiApiKey = Mask(s.KimiApiKey),
            KimiModel = s.KimiModel,
            OpencodeEndpoint = s.OpencodeEndpoint,
            OpencodeApiKey = Mask(s.OpencodeApiKey),
            OpenrouterEndpoint = s.OpenrouterEndpoint,
            OpenrouterApiKey = Mask(s.OpenrouterApiKey),
            OpenrouterModel = s.OpenrouterModel,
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
    }

    private static string? Mask(string? value)
    {
        if (string.IsNullOrEmpty(value)) return value;
        if (value.Length <= 8) return "••••••••";
        return value[..4] + "••••" + value[^4..];
    }

    private static string? PreserveSecret(string? incoming, string? existing)
    {
        if (string.IsNullOrWhiteSpace(incoming)) return existing;
        if (incoming.Contains('•')) return existing; // masked placeholder from frontend
        return incoming;
    }
}

public class SettingsDto
{
    public string? CasesApiUrl { get; set; }
    public string? CasesApiKey { get; set; }
    public string? MatrixApiUrl { get; set; }
    public string? GithubAccountType { get; set; }
    public string? GithubOrg { get; set; }
    public string? GithubPat { get; set; }
    public string? OutlookTenant { get; set; }
    public string? OutlookClientId { get; set; }
    public string? KimiEndpoint { get; set; }
    public string? KimiApiKey { get; set; }
    public string? KimiModel { get; set; }
    public string? OpencodeEndpoint { get; set; }
    public string? OpencodeApiKey { get; set; }
    public string? OpenrouterEndpoint { get; set; }
    public string? OpenrouterApiKey { get; set; }
    public string? OpenrouterModel { get; set; }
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

public class TestConnectionRequest
{
    public string Type { get; set; } = "";
}
