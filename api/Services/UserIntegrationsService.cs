using DevCommand.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DevCommand.Api.Services;

public class UserIntegrationsService
{
    private readonly AppDbContext _db;
    private readonly ICurrentUserService _current;

    public UserIntegrationsService(AppDbContext db, ICurrentUserService current)
    {
        _db = db;
        _current = current;
    }

    public async Task<UserIntegration?> GetForCurrentUserAsync()
    {
        var userId = _current.UserId ?? throw new InvalidOperationException("No authenticated user.");
        return await _db.UserIntegrations.AsNoTracking().FirstOrDefaultAsync(i => i.UserId == userId);
    }

    public async Task<UserIntegration> GetOrCreateForCurrentUserAsync()
    {
        var userId = _current.UserId ?? throw new InvalidOperationException("No authenticated user.");
        var integration = await _db.UserIntegrations.FirstOrDefaultAsync(i => i.UserId == userId);
        if (integration != null) return integration;

        integration = new UserIntegration { UserId = userId, UpdatedAt = DateTime.UtcNow };
        _db.UserIntegrations.Add(integration);
        await _db.SaveChangesAsync();
        return integration;
    }

    public async Task<UserIntegration> SaveForCurrentUserAsync(UserIntegration integration)
    {
        var userId = _current.UserId ?? throw new InvalidOperationException("No authenticated user.");
        var existing = await _db.UserIntegrations.FirstOrDefaultAsync(i => i.UserId == userId);
        if (existing == null)
        {
            integration.UserId = userId;
            integration.UpdatedAt = DateTime.UtcNow;
            _db.UserIntegrations.Add(integration);
        }
        else
        {
            integration.Id = existing.Id;
            integration.UserId = userId;
            integration.UpdatedAt = DateTime.UtcNow;
            _db.Entry(existing).CurrentValues.SetValues(integration);
        }

        await _db.SaveChangesAsync();
        return integration;
    }

    public async Task<string?> GetGitHubPatForCurrentUserAsync()
    {
        var integration = await GetForCurrentUserAsync();
        return integration?.GitHubPat;
    }

    public static string? Mask(string? value)
    {
        if (string.IsNullOrEmpty(value)) return value;
        if (value.Length <= 8) return "••••••••";
        return value[..4] + "••••" + value[^4..];
    }

    public static string? PreserveSecret(string? incoming, string? existing)
    {
        if (string.IsNullOrWhiteSpace(incoming)) return existing;
        if (incoming.Contains('•')) return existing;
        return incoming;
    }
}
