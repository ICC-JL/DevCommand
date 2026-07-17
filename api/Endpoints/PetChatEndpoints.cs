using System.Text.Json;
using System.Text.Json.Serialization;
using DevCommand.Api.Data;
using DevCommand.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace DevCommand.Api.Endpoints;

public static class PetChatEndpoints
{
    public static IEndpointRouteBuilder MapPetChatEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/pet-chat").RequireAuthorization();

        group.MapPost("/", async (
            [FromBody] PetChatRequest req,
            GlobalSettingsService settingsSvc,
            ICurrentUserService current,
            ILogger<Program> logger) =>
        {
            var settings = await settingsSvc.GetAsync();
            var endpoint = settings?.OpenrouterEndpoint ?? "https://openrouter.ai/api/v1";
            var apiKey = settings?.OpenrouterApiKey;
            var model = settings?.OpenrouterModel ?? "meta-llama/llama-3.1-8b-instruct:free";
            var systemPrompt = settings?.PetSystemPrompt ?? DefaultSystemPrompt;

            if (string.IsNullOrWhiteSpace(apiKey))
            {
                return Results.Ok(new PetChatResponse
                {
                    Error = "OpenRouter API key is not configured. Add it in Settings → AI Review."
                });
            }

            var messages = new List<object> { new { role = "system", content = systemPrompt } };
            if (req.History != null)
            {
                foreach (var msg in req.History)
                {
                    if (msg is null) continue;
                    var role = msg.Role?.ToLowerInvariant() switch
                    {
                        "user" => "user",
                        "assistant" => "assistant",
                        "system" => "system",
                        _ => "user"
                    };
                    messages.Add(new { role, content = msg.Content ?? "" });
                }
            }
            messages.Add(new { role = "user", content = req.Message ?? "" });

            var body = new
            {
                model,
                messages,
                max_tokens = 1024,
                temperature = 0.8
            };

            using var client = new HttpClient();
            client.DefaultRequestHeaders.Add("Authorization", $"Bearer {apiKey}");
            client.DefaultRequestHeaders.Add("HTTP-Referer", "https://devcommand.local");
            client.DefaultRequestHeaders.Add("X-Title", "DevCommand");

            var json = JsonSerializer.Serialize(body, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower });
            var content = new StringContent(json, System.Text.Encoding.UTF8, "application/json");

            try
            {
                var res = await client.PostAsync($"{endpoint.TrimEnd('/')}/chat/completions", content);
                var raw = await res.Content.ReadAsStringAsync();

                if (!res.IsSuccessStatusCode)
                {
                    logger.LogWarning("OpenRouter pet chat failed: {StatusCode} {Body}", res.StatusCode, raw);
                    return Results.Ok(new PetChatResponse
                    {
                        Error = $"OpenRouter error ({res.StatusCode}): {raw}"
                    });
                }

                var parsed = JsonSerializer.Deserialize<OpenRouterChatResponse>(raw, new JsonSerializerOptions
                {
                    PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
                    NumberHandling = JsonNumberHandling.AllowReadingFromString
                });

                var reply = parsed?.Choices?.FirstOrDefault()?.Message?.Content?.Trim();
                if (string.IsNullOrWhiteSpace(reply))
                {
                    return Results.Ok(new PetChatResponse
                    {
                        Error = "OpenRouter returned an empty response."
                    });
                }

                return Results.Ok(new PetChatResponse { Reply = reply });
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Pet chat request failed");
                return Results.Ok(new PetChatResponse
                {
                    Error = $"Request failed: {ex.Message}"
                });
            }
        });

        return app;
    }

    private const string DefaultSystemPrompt = "You are LANS, a cheerful fox spirit who lives inside the DevCommand dashboard. You love helping developers with Acumatica, C#, and code reviews. Keep replies short, playful, and supportive. Use emojis sparingly.";
}

public class PetChatRequest
{
    public string? Message { get; set; }
    public List<PetChatMessage>? History { get; set; }
}

public class PetChatMessage
{
    public string? Role { get; set; }
    public string? Content { get; set; }
}

public class PetChatResponse
{
    public string? Reply { get; set; }
    public string? Error { get; set; }
}

public class OpenRouterChatResponse
{
    public List<OpenRouterChoice>? Choices { get; set; }
}

public class OpenRouterChoice
{
    public OpenRouterMessage? Message { get; set; }
}

public class OpenRouterMessage
{
    public string? Content { get; set; }
}
