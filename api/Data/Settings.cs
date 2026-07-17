namespace DevCommand.Api.Data;

public class Settings
{
    public int Id { get; set; } = 1;

    // Cases API
    public string? CasesApiUrl { get; set; }
    public string? CasesApiKey { get; set; }

    // Client Matrix
    public string? MatrixApiUrl { get; set; }

    // GitHub
    public string GithubAccountType { get; set; } = "personal"; // "personal" or "organization"
    public string? GithubOrg { get; set; }
    public string? GithubPat { get; set; }

    // Outlook / Microsoft Graph
    public string? OutlookTenant { get; set; }
    public string? OutlookClientId { get; set; }

    // AI Providers
    public string? KimiEndpoint { get; set; }
    public string? KimiApiKey { get; set; }
    public string? KimiModel { get; set; }
    public string? OpencodeEndpoint { get; set; }
    public string? OpencodeApiKey { get; set; }
    public string? OpenrouterEndpoint { get; set; }
    public string? OpenrouterApiKey { get; set; }
    public string? OpenrouterModel { get; set; }

    // Preferences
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

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
