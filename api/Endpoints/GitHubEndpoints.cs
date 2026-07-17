using DevCommand.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace DevCommand.Api.Endpoints;

public static class GitHubEndpoints
{
    public static IEndpointRouteBuilder MapGitHubEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/github").RequireAuthorization();

        group.MapGet("/repos", async (GitHubProxyService github) =>
        {
            try
            {
                var repos = await github.GetReposAsync();
                return Results.Ok(repos);
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { error = ex.Message });
            }
            catch (HttpRequestException ex)
            {
                return Results.Problem(ex.Message, statusCode: 502);
            }
        });

        group.MapGet("/repos/{owner}/{repo}/pulls", async (string owner, string repo, GitHubProxyService github) =>
        {
            try
            {
                var prs = await github.GetPullRequestsAsync(owner, repo);
                return Results.Ok(prs);
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { error = ex.Message });
            }
            catch (HttpRequestException ex)
            {
                return Results.Problem(ex.Message, statusCode: 502);
            }
        });

        group.MapGet("/repos/{owner}/{repo}/pulls/{number:int}", async (string owner, string repo, int number, GitHubProxyService github) =>
        {
            try
            {
                var detail = await github.GetPullRequestDetailAsync(owner, repo, number);
                return Results.Ok(detail);
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { error = ex.Message });
            }
            catch (HttpRequestException ex)
            {
                return Results.Problem(ex.Message, statusCode: 502);
            }
        });

        group.MapGet("/repos/{owner}/{repo}/pulls/merged", async (string owner, string repo, GitHubProxyService github) =>
        {
            try
            {
                var prs = await github.GetMergedPullRequestsAsync(owner, repo);
                return Results.Ok(prs);
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { error = ex.Message });
            }
            catch (HttpRequestException ex)
            {
                return Results.Problem(ex.Message, statusCode: 502);
            }
        });

        return app;
    }
}
