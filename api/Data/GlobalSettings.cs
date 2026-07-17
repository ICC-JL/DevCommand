namespace DevCommand.Api.Data;

public class GlobalSettings
{
    public int Id { get; set; } = 1;

    // Shared integration endpoints (non-secret)
    public string? CasesApiUrl { get; set; }
    public string? MatrixApiUrl { get; set; }

    // Shared read-only GitHub PAT used for Viewer role repo/merged-PR visibility
    public string? ViewerGitHubPat { get; set; }
    public string ViewerGitHubAccountType { get; set; } = "personal";
    public string? ViewerGitHubOrg { get; set; }

    // AI provider configuration (Lead-only)
    public string ActiveAiProvider { get; set; } = "kimi";
    public string? AiSystemPrompt { get; set; }

    // Pet companion configuration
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

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public byte[] RowVersion { get; set; } = [];
}
