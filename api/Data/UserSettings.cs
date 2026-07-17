namespace DevCommand.Api.Data;

public class UserSettings
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public ApplicationUser User { get; set; } = null!;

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
