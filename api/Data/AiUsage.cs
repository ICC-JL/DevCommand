namespace DevCommand.Api.Data;

public class AiUsage
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public ApplicationUser User { get; set; } = null!;

    public string Provider { get; set; } = "";
    public string Model { get; set; } = "";
    public int TokensUsed { get; set; }
    public string RepoName { get; set; } = "";
    public int PrNumber { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
