using DevCommand.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DevCommand.Api.Services;

public class UserSettingsService
{
    private readonly AppDbContext _db;
    private readonly ICurrentUserService _current;

    public UserSettingsService(AppDbContext db, ICurrentUserService current)
    {
        _db = db;
        _current = current;
    }

    public async Task<UserSettings> GetForCurrentUserAsync()
    {
        var userId = _current.UserId ?? throw new InvalidOperationException("No authenticated user.");
        return await GetOrCreateAsync(userId);
    }

    public async Task<UserSettings> GetOrCreateAsync(string userId)
    {
        var settings = await _db.UserSettings.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId);
        if (settings != null) return settings;

        settings = new UserSettings { UserId = userId, UpdatedAt = DateTime.UtcNow };
        _db.UserSettings.Add(settings);
        await _db.SaveChangesAsync();
        return settings;
    }

    public async Task<UserSettings> SaveForCurrentUserAsync(UserSettings settings)
    {
        var userId = _current.UserId ?? throw new InvalidOperationException("No authenticated user.");
        var existing = await _db.UserSettings.FirstOrDefaultAsync(s => s.UserId == userId);
        if (existing == null)
        {
            settings.UserId = userId;
            settings.UpdatedAt = DateTime.UtcNow;
            _db.UserSettings.Add(settings);
        }
        else
        {
            settings.Id = existing.Id;
            settings.UserId = userId;
            settings.UpdatedAt = DateTime.UtcNow;
            _db.Entry(existing).CurrentValues.SetValues(settings);
        }

        await _db.SaveChangesAsync();
        return settings;
    }
}
