using DevCommand.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DevCommand.Api.Services;

public class GlobalSettingsService
{
    private readonly AppDbContext _db;

    public GlobalSettingsService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<GlobalSettings?> GetAsync()
    {
        return await _db.GlobalSettings.AsNoTracking().FirstOrDefaultAsync(g => g.Id == 1);
    }

    public async Task<GlobalSettings> SaveAsync(GlobalSettings settings)
    {
        settings.Id = 1;
        settings.UpdatedAt = DateTime.UtcNow;

        var existing = await _db.GlobalSettings.FindAsync(1);
        if (existing == null)
        {
            _db.GlobalSettings.Add(settings);
        }
        else
        {
            _db.Entry(existing).CurrentValues.SetValues(settings);
            existing.RowVersion = existing.RowVersion;
        }

        await _db.SaveChangesAsync();
        return settings;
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
