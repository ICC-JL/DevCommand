using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace DevCommand.Api.Data;

public static class DatabaseInitializer
{
    public static async Task InitializeAsync(IServiceProvider services)
    {
        var db = services.GetRequiredService<AppDbContext>();
        var userManager = services.GetRequiredService<UserManager<ApplicationUser>>();
        var roleManager = services.GetRequiredService<RoleManager<IdentityRole>>();
        var config = services.GetRequiredService<IConfiguration>();
        var logger = services.GetRequiredService<ILogger<AppDbContext>>();

        await db.Database.MigrateAsync();

        await EnsureRolesAsync(roleManager);
        await EnsureLeadAsync(userManager, config, logger);
        await EnsureGlobalSettingsAsync(db);
    }

    private static async Task EnsureRolesAsync(RoleManager<IdentityRole> roleManager)
    {
        foreach (var role in new[] { "Lead", "Dev", "Viewer" })
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                await roleManager.CreateAsync(new IdentityRole(role));
            }
        }
    }

    private static async Task EnsureLeadAsync(UserManager<ApplicationUser> userManager, IConfiguration config, ILogger logger)
    {
        var email = config["Seed:LeadEmail"] ?? "lead@devcommand.local";
        var password = config["Seed:LeadPassword"] ?? throw new InvalidOperationException("Seed:LeadPassword is not configured.");
        var displayName = config["Seed:LeadDisplayName"] ?? "Lead Dev";

        var existing = await userManager.FindByEmailAsync(email);
        if (existing != null)
        {
            if (!await userManager.IsInRoleAsync(existing, "Lead"))
            {
                await userManager.AddToRoleAsync(existing, "Lead");
            }
            return;
        }

        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            DisplayName = displayName,
            IsActive = true
        };

        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            var errors = string.Join(", ", result.Errors.Select(e => e.Description));
            throw new InvalidOperationException($"Failed to seed Lead user: {errors}");
        }

        await userManager.AddToRoleAsync(user, "Lead");
        logger.LogInformation("Seeded initial Lead user {Email}", email);
    }

    private static async Task EnsureGlobalSettingsAsync(AppDbContext db)
    {
        if (await db.GlobalSettings.AnyAsync(g => g.Id == 1))
            return;

        db.GlobalSettings.Add(new GlobalSettings
        {
            Id = 1,
            KimiEndpoint = "https://api.kimi.com/coding/v1",
            KimiModel = "kimi-for-coding",
            OpencodeEndpoint = "https://api.opencode.ai/v1",
            OpenrouterEndpoint = "https://openrouter.ai/api/v1",
            OpenrouterModel = "meta-llama/llama-3.1-8b-instruct:free",
            PetSystemPrompt = "You are LANS, a cheerful fox spirit who lives inside the DevCommand dashboard. You love helping developers with Acumatica, C#, and code reviews. Keep replies short, playful, and supportive. Use emojis sparingly.",
            UpdatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
    }
}
