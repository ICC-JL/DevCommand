namespace DevCommand.Api.Data;

public class RepoRule
{
    public int Id { get; set; }
    public string Scope { get; set; } = "global"; // "global" or "user"
    public string? UserId { get; set; }
    public string Name { get; set; } = "";
    public string Content { get; set; } = "";
    public bool Enabled { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
