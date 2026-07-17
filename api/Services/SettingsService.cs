using DevCommand.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DevCommand.Api.Services;

public class SettingsService
{
    private readonly AppDbContext _db;

    public SettingsService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<Settings?> GetAsync()
    {
        return await _db.Settings.AsNoTracking().FirstOrDefaultAsync();
    }

    public async Task<Settings> SaveAsync(Settings settings)
    {
        settings.Id = 1;
        settings.UpdatedAt = DateTime.UtcNow;

        var existing = await _db.Settings.FindAsync(1);
        if (existing == null)
        {
            _db.Settings.Add(settings);
        }
        else
        {
            _db.Entry(existing).CurrentValues.SetValues(settings);
        }

        await _db.SaveChangesAsync();
        return settings;
    }
}
