using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace DevCommand.Api.Services;

public class GitHubProxyService
{
    private readonly HttpClient _httpClient;
    private readonly UserIntegrationsService _integrations;
    private readonly GlobalSettingsService _globalSettings;
    private readonly ICurrentUserService _current;
    private readonly ILogger<GitHubProxyService> _logger;

    public GitHubProxyService(
        HttpClient httpClient,
        UserIntegrationsService integrations,
        GlobalSettingsService globalSettings,
        ICurrentUserService current,
        ILogger<GitHubProxyService> logger)
    {
        _httpClient = httpClient;
        _integrations = integrations;
        _globalSettings = globalSettings;
        _current = current;
        _logger = logger;
        _httpClient.BaseAddress = new Uri("https://api.github.com/");
        _httpClient.DefaultRequestHeaders.UserAgent.ParseAdd("DevCommand/1.0");
    }

    private record GitHubContext(string Pat, string AccountType, string? Org);

    private async Task<GitHubContext> GetContextAsync()
    {
        if (_current.IsInRole("Viewer"))
        {
            var global = await _globalSettings.GetAsync()
                ?? throw new InvalidOperationException("Global settings are not configured.");
            if (string.IsNullOrWhiteSpace(global.ViewerGitHubPat))
                throw new InvalidOperationException("No shared GitHub PAT is configured for Viewers.");
            return new GitHubContext(global.ViewerGitHubPat, global.ViewerGitHubAccountType, global.ViewerGitHubOrg);
        }

        var integration = await _integrations.GetOrCreateForCurrentUserAsync();
        if (string.IsNullOrWhiteSpace(integration.GitHubPat))
            throw new InvalidOperationException("GitHub PAT is not configured. Add it in Settings → Integrations.");
        return new GitHubContext(integration.GitHubPat, integration.GitHubAccountType, integration.GitHubOrg);
    }

    private HttpRequestMessage CreateRequest(HttpMethod method, string url, string pat)
    {
        var req = new HttpRequestMessage(method, url);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", pat);
        return req;
    }

    public async Task<List<GitHubRepo>> GetReposAsync()
    {
        var ctx = await GetContextAsync();
        string? url = ctx.AccountType == "organization" && !string.IsNullOrWhiteSpace(ctx.Org)
            ? $"orgs/{Uri.EscapeDataString(ctx.Org)}/repos?per_page=100&sort=updated&direction=desc"
            : "user/repos?per_page=100&sort=updated&direction=desc&affiliation=owner,collaborator,organization_member";

        var repos = new List<GitHubRepo>();
        while (!string.IsNullOrEmpty(url))
        {
            using var req = CreateRequest(HttpMethod.Get, url, ctx.Pat);
            using var response = await _httpClient.SendAsync(req);
            await EnsureSuccessOrThrowAsync(response, "repos");

            var content = await response.Content.ReadAsStringAsync();
            var pageRepos = JsonSerializer.Deserialize<List<GitHubRepoDto>>(content, JsonOptions);
            if (pageRepos != null)
            {
                repos.AddRange(
                    pageRepos.Select(r => new GitHubRepo(r.Name, r.Owner.Login, r.Permissions?.Admin ?? false))
                );
            }

            url = GetNextPageUrl(response);
        }

        return repos;
    }

    public async Task<List<GitHubPullRequest>> GetPullRequestsAsync(string owner, string repo)
    {
        var ctx = await GetContextAsync();
        string? url = $"repos/{Uri.EscapeDataString(owner)}/{Uri.EscapeDataString(repo)}/pulls?state=open&per_page=100";

        var prs = new List<GitHubPullRequest>();
        while (!string.IsNullOrEmpty(url))
        {
            using var req = CreateRequest(HttpMethod.Get, url, ctx.Pat);
            using var response = await _httpClient.SendAsync(req);
            await EnsureSuccessOrThrowAsync(response, $"pulls for {owner}/{repo}");

            var content = await response.Content.ReadAsStringAsync();
            var pagePrs = JsonSerializer.Deserialize<List<GitHubPullRequestDto>>(content, JsonOptions);
            if (pagePrs != null)
            {
                prs.AddRange(pagePrs.Select(MapToPullRequest));
            }

            url = GetNextPageUrl(response);
        }

        return prs;
    }

    public async Task<List<GitHubPullRequest>> GetMergedPullRequestsAsync(string owner, string repo)
    {
        var ctx = await GetContextAsync();
        string? url = $"repos/{Uri.EscapeDataString(owner)}/{Uri.EscapeDataString(repo)}/pulls?state=closed&per_page=100";

        var prs = new List<GitHubPullRequest>();
        while (!string.IsNullOrEmpty(url))
        {
            using var req = CreateRequest(HttpMethod.Get, url, ctx.Pat);
            using var response = await _httpClient.SendAsync(req);
            await EnsureSuccessOrThrowAsync(response, $"merged pulls for {owner}/{repo}");

            var content = await response.Content.ReadAsStringAsync();
            var pagePrs = JsonSerializer.Deserialize<List<GitHubPullRequestDto>>(content, JsonOptions);
            if (pagePrs != null)
            {
                prs.AddRange(pagePrs.Where(p => p.MergedAt.HasValue).Select(MapToPullRequest));
            }

            url = GetNextPageUrl(response);
        }

        return prs;
    }

    public async Task<GitHubPullRequestDetail> GetPullRequestDetailAsync(string owner, string repo, int number)
    {
        var ctx = await GetContextAsync();

        using var prReq = CreateRequest(HttpMethod.Get, $"repos/{Uri.EscapeDataString(owner)}/{Uri.EscapeDataString(repo)}/pulls/{number}", ctx.Pat);
        using var prResponse = await _httpClient.SendAsync(prReq);
        await EnsureSuccessOrThrowAsync(prResponse, $"PR #{number}");
        var prContent = await prResponse.Content.ReadAsStringAsync();
        var prDto = JsonSerializer.Deserialize<GitHubPullRequestDetailDto>(prContent, JsonOptions)
            ?? throw new InvalidOperationException("Failed to deserialize PR detail.");

        var files = new List<GitHubChangedFile>();
        using var filesReq = CreateRequest(HttpMethod.Get, $"repos/{Uri.EscapeDataString(owner)}/{Uri.EscapeDataString(repo)}/pulls/{number}/files?per_page=100", ctx.Pat);
        using var filesResponse = await _httpClient.SendAsync(filesReq);
        if (filesResponse.IsSuccessStatusCode)
        {
            var filesContent = await filesResponse.Content.ReadAsStringAsync();
            var filesDtos = JsonSerializer.Deserialize<List<GitHubFileDto>>(filesContent, JsonOptions);
            files = filesDtos?.Select(f => new GitHubChangedFile(f.Filename, f.Additions, f.Deletions, f.Patch)).ToList() ?? new List<GitHubChangedFile>();
        }

        var reviews = new List<GitHubReview>();
        using var reviewsReq = CreateRequest(HttpMethod.Get, $"repos/{Uri.EscapeDataString(owner)}/{Uri.EscapeDataString(repo)}/pulls/{number}/reviews?per_page=100", ctx.Pat);
        using var reviewsResponse = await _httpClient.SendAsync(reviewsReq);
        if (reviewsResponse.IsSuccessStatusCode)
        {
            var reviewsContent = await reviewsResponse.Content.ReadAsStringAsync();
            var reviewsDtos = JsonSerializer.Deserialize<List<GitHubReviewDto>>(reviewsContent, JsonOptions);
            reviews = reviewsDtos?.Select(r => new GitHubReview(r.User?.Login ?? "Unknown", r.State)).ToList() ?? new List<GitHubReview>();
        }

        string checksStatus = "Skipped";
        using var checksReq = CreateRequest(HttpMethod.Get, $"repos/{Uri.EscapeDataString(owner)}/{Uri.EscapeDataString(repo)}/commits/{prDto.Head.Sha}/check-runs?per_page=100", ctx.Pat);
        using var checksResponse = await _httpClient.SendAsync(checksReq);
        if (checksResponse.IsSuccessStatusCode)
        {
            var checksContent = await checksResponse.Content.ReadAsStringAsync();
            var checksDto = JsonSerializer.Deserialize<GitHubCheckRunsDto>(checksContent, JsonOptions);
            if (checksDto?.CheckRuns?.Count > 0)
            {
                var statuses = checksDto.CheckRuns.Select(c => c.Conclusion ?? c.Status).ToList();
                if (statuses.Any(s => s == "failure" || s == "failed")) checksStatus = "Failing";
                else if (statuses.Any(s => s == "pending" || s == "in_progress" || s == "queued")) checksStatus = "Pending";
                else checksStatus = "Passing";
            }
        }

        return new GitHubPullRequestDetail(
            prDto.Number,
            prDto.Title,
            prDto.User?.Login ?? "Unknown",
            prDto.Head.Ref,
            prDto.CreatedAt,
            prDto.State == "open" ? (prDto.Draft ? "Draft" : "Open") : "Closed",
            prDto.Body ?? "",
            files,
            prDto.Comments,
            reviews.Select(r => r.User).ToList(),
            checksStatus,
            prDto.HtmlUrl
        );
    }

    public async Task<(bool Ok, string Message)> TestConnectionAsync()
    {
        try
        {
            var ctx = await GetContextAsync();
            using var req = CreateRequest(HttpMethod.Get, "user", ctx.Pat);
            using var response = await _httpClient.SendAsync(req);
            if (response.StatusCode == System.Net.HttpStatusCode.Unauthorized)
                return (false, "Authentication failed. Check your Personal Access Token.");
            if (response.StatusCode == System.Net.HttpStatusCode.Forbidden)
            {
                var resetHeader = response.Headers.TryGetValues("X-RateLimit-Reset", out var values) ? values.FirstOrDefault() : null;
                if (!string.IsNullOrEmpty(resetHeader))
                {
                    var resetTime = DateTimeOffset.FromUnixTimeSeconds(long.Parse(resetHeader)).LocalDateTime;
                    return (false, $"GitHub API rate limit exceeded. Retry after {resetTime:g}.");
                }
                return (false, "GitHub API rate limit exceeded.");
            }
            response.EnsureSuccessStatusCode();
            var content = await response.Content.ReadAsStringAsync();
            var user = JsonSerializer.Deserialize<GitHubUserDto>(content, JsonOptions);
            return (true, $"Connected as {user?.Login ?? "GitHub user"}.");
        }
        catch (InvalidOperationException ex) when (ex.Message.Contains("PAT is not configured") || ex.Message.Contains("GitHub PAT"))
        {
            return (false, ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "GitHub test connection failed");
            return (false, $"Connection failed: {ex.Message}");
        }
    }

    private static async Task EnsureSuccessOrThrowAsync(HttpResponseMessage response, string context)
    {
        if (response.IsSuccessStatusCode) return;

        var body = await response.Content.ReadAsStringAsync();
        var safe = string.IsNullOrWhiteSpace(body) ? response.StatusCode.ToString() : body;
        throw new HttpRequestException($"GitHub API error ({context}): {(int)response.StatusCode} {response.StatusCode} — {safe}");
    }

    private static string? GetNextPageUrl(HttpResponseMessage response)
    {
        if (!response.Headers.TryGetValues("Link", out var linkValues)) return null;
        var linkHeader = linkValues.FirstOrDefault() ?? "";
        var nextMatch = System.Text.RegularExpressions.Regex.Match(linkHeader, @"<([^>]+)>;\s*rel=""next""");
        return nextMatch.Success ? nextMatch.Groups[1].Value : null;
    }

    private static GitHubPullRequest MapToPullRequest(GitHubPullRequestDto dto)
    {
        string status;
        if (dto.MergedAt.HasValue) status = "Merged";
        else if (dto.State == "open") status = dto.Draft ? "Draft" : "Open";
        else status = "Closed";

        return new GitHubPullRequest(
            dto.Number,
            dto.Title,
            dto.User?.Login ?? "Unknown",
            dto.Head.Ref,
            dto.CreatedAt,
            status,
            dto.Body ?? "",
            new List<GitHubChangedFile>(),
            dto.Comments,
            new List<string>(),
            "Skipped",
            dto.HtmlUrl,
            dto.Head.Repo?.FullName ?? $"{dto.Head.Repo?.Owner?.Login ?? "unknown"}/{dto.Head.Repo?.Name ?? "unknown"}",
            dto.MergedAt,
            dto.ClosedAt,
            dto.Merged
        );
    }

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };
}

// DTOs
public class GitHubPermissionsDto
{
    public bool Admin { get; set; }
    public bool Maintain { get; set; }
    public bool Push { get; set; }
    public bool Triage { get; set; }
    public bool Pull { get; set; }
}

public record GitHubRepoDto(string Name, string FullName, GitHubOwnerDto Owner, GitHubPermissionsDto? Permissions);
public record GitHubOwnerDto(string Login);
public record GitHubUserDto(string Login);

public record GitHubPullRequestDto(
    int Number,
    string Title,
    GitHubUserDto? User,
    string State,
    bool Draft,
    bool Merged,
    DateTime? MergedAt,
    DateTime? ClosedAt,
    string Body,
    int Comments,
    DateTime CreatedAt,
    string HtmlUrl,
    GitHubHeadDto Head
);
public record GitHubHeadDto(string Ref, string Sha, GitHubRepoDto? Repo);

public record GitHubPullRequestDetailDto(
    int Number,
    string Title,
    GitHubUserDto? User,
    string State,
    bool Draft,
    string Body,
    int Comments,
    DateTime CreatedAt,
    string HtmlUrl,
    GitHubHeadDto Head
);

public record GitHubFileDto(string Filename, int Additions, int Deletions, string? Patch);
public record GitHubReviewDto(GitHubUserDto? User, string State);
public record GitHubCheckRunsDto(List<GitHubCheckRunDto> CheckRuns);
public record GitHubCheckRunDto(string Status, string? Conclusion);

// Domain models
public record GitHubRepo(string Name, string Owner, bool IsAdmin);
public record GitHubChangedFile(string Name, int Additions, int Deletions, string? Patch);
public record GitHubReview(string User, string State);

public record GitHubPullRequest(
    int Number,
    string Title,
    string Author,
    string Branch,
    DateTime CreatedAt,
    string Status,
    string Description,
    List<GitHubChangedFile> ChangedFiles,
    int Comments,
    List<string> Reviewers,
    string ChecksStatus,
    string HtmlUrl,
    string Repo,
    DateTime? MergedAt,
    DateTime? ClosedAt,
    bool Merged
);

public record GitHubPullRequestDetail(
    int Number,
    string Title,
    string Author,
    string Branch,
    DateTime CreatedAt,
    string Status,
    string Description,
    List<GitHubChangedFile> ChangedFiles,
    int Comments,
    List<string> Reviewers,
    string ChecksStatus,
    string HtmlUrl
);
