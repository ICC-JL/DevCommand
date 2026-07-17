namespace DevCommand.Api.Data;

public class UserIntegration
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public ApplicationUser User { get; set; } = null!;

    // Per-user GitHub PAT (encrypted at rest via Always Encrypted)
    public string? GitHubPat { get; set; }
    public string GitHubAccountType { get; set; } = "personal";
    public string? GitHubOrg { get; set; }

    // Per-user Cases API key (encrypted at rest via Always Encrypted)
    public string? CasesApiKey { get; set; }

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
