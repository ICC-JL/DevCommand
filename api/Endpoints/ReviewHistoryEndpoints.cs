using DevCommand.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DevCommand.Api.Endpoints;

public static class ReviewHistoryEndpoints
{
    public static IEndpointRouteBuilder MapReviewHistoryEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/review-history");

        group.MapGet("/", async (AppDbContext db) =>
        {
            var rows = await db.ReviewHistory
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => MapToDto(r))
                .ToListAsync();
            return Results.Ok(rows);
        });

        group.MapPost("/", async (CreateReviewHistoryDto dto, AppDbContext db) =>
        {
            var entity = new ReviewHistory
            {
                PrNumber = dto.PrNumber,
                RepoName = dto.RepoName,
                PrTitle = dto.PrTitle,
                Provider = dto.Provider,
                PromptLabel = dto.PromptLabel,
                ResultSummary = dto.ResultSummary,
                Critical = dto.Critical,
                Major = dto.Major,
                Minor = dto.Minor,
                TokensUsed = dto.TokensUsed,
                FullResult = dto.FullResult,
                CreatedAt = DateTime.UtcNow
            };
            db.ReviewHistory.Add(entity);
            await db.SaveChangesAsync();
            return Results.Ok(MapToDto(entity));
        });

        group.MapDelete("/{id:int}", async (int id, AppDbContext db) =>
        {
            var entity = await db.ReviewHistory.FindAsync(id);
            if (entity == null) return Results.NotFound();
            db.ReviewHistory.Remove(entity);
            await db.SaveChangesAsync();
            return Results.Ok(new { deleted = true });
        });

        group.MapDelete("/", async (AppDbContext db) =>
        {
            await db.ReviewHistory.ExecuteDeleteAsync();
            return Results.Ok(new { deleted = true });
        });

        return app;
    }

    private static ReviewHistoryDto MapToDto(ReviewHistory r) => new()
    {
        Id = r.Id,
        PrNumber = r.PrNumber,
        RepoName = r.RepoName,
        PrTitle = r.PrTitle,
        Provider = r.Provider,
        PromptLabel = r.PromptLabel,
        ResultSummary = r.ResultSummary,
        Critical = r.Critical,
        Major = r.Major,
        Minor = r.Minor,
        TokensUsed = r.TokensUsed,
        FullResult = r.FullResult,
        CreatedAt = r.CreatedAt
    };
}

public class ReviewHistoryDto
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
    public DateTime CreatedAt { get; set; }
}

public class CreateReviewHistoryDto
{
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
}
