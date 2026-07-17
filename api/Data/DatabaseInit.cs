using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace DevCommand.Api.Data;

public static class DatabaseInit
{
    public static void EnsureCreated(AppDbContext db, Services.SettingsService settingsService)
    {
        // Ensure database and schema are created
        db.Database.EnsureCreated();

        // Dev-only: ensure ReviewHistory table exists (migrations not used in this setup)
        EnsureReviewHistoryTable(db);

        // Seed default settings if none exist
        var settings = settingsService.GetAsync().Result;
        if (settings == null)
        {
            settingsService.SaveAsync(new Settings()).Wait();
        }
    }

    private static void EnsureReviewHistoryTable(AppDbContext db)
    {
        var connection = db.Database.GetDbConnection();
        if (connection.State != System.Data.ConnectionState.Open)
            connection.Open();

        using var cmd = connection.CreateCommand();
        cmd.CommandText = "SELECT name FROM sqlite_master WHERE type='table' AND name='ReviewHistory';";
        var result = cmd.ExecuteScalar();
        if (result != null) return; // table already exists

        using var createCmd = connection.CreateCommand();
        createCmd.CommandText = @"
            CREATE TABLE ReviewHistory (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                PrNumber INTEGER NOT NULL,
                RepoName TEXT NOT NULL,
                PrTitle TEXT NOT NULL,
                Provider TEXT NOT NULL,
                PromptLabel TEXT NOT NULL,
                ResultSummary TEXT NOT NULL,
                Critical TEXT,
                Major TEXT,
                Minor TEXT,
                TokensUsed INTEGER NOT NULL,
                FullResult TEXT,
                CreatedAt TEXT NOT NULL
            );
        ";
        createCmd.ExecuteNonQuery();
    }
}
