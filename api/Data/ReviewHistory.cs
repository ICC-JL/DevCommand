namespace DevCommand.Api.Data;

public class ReviewHistory
{
    public int Id { get; set; }
    public int PrNumber { get; set; }
    public string RepoName { get; set; } = "";
    public string PrTitle { get; set; } = "";
    public string Provider { get; set; } = "";
    public string PromptLabel { get; set; } = "";
    public string ResultSummary { get; set; } = "";
    public string? Critical { get; set; }
    public string? Major { get; set; }
    public string? Minor { get; set; }
    public int TokensUsed { get; set; }
    public string? FullResult { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
