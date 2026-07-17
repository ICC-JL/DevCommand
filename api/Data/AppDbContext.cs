using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;

namespace DevCommand.Api.Data;

public class AppDbContext : IdentityDbContext<ApplicationUser, IdentityRole, string>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<GlobalSettings> GlobalSettings => Set<GlobalSettings>();
    public DbSet<UserSettings> UserSettings => Set<UserSettings>();
    public DbSet<UserIntegration> UserIntegrations => Set<UserIntegration>();
    public DbSet<ReviewHistory> ReviewHistory => Set<ReviewHistory>();
    public DbSet<AiUsage> AiUsage => Set<AiUsage>();
    public DbSet<RepoRule> RepoRules => Set<RepoRule>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<GlobalSettings>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).ValueGeneratedNever();
            entity.Property(e => e.ViewerGitHubPat).HasColumnType("nvarchar(max)");
            entity.Property(e => e.KimiApiKey).HasColumnType("nvarchar(max)");
            entity.Property(e => e.OpencodeApiKey).HasColumnType("nvarchar(max)");
            entity.Property(e => e.OpenrouterApiKey).HasColumnType("nvarchar(max)");
            entity.Property(e => e.AiSystemPrompt).HasColumnType("nvarchar(max)");
            entity.Property(e => e.RowVersion).IsRowVersion();
            entity.Property(e => e.ViewerGitHubAccountType).HasDefaultValue("personal");
            entity.Property(e => e.ActiveAiProvider).HasDefaultValue("kimi");
            entity.Property(e => e.PetSystemPrompt).HasColumnType("nvarchar(max)");
        });

        modelBuilder.Entity<UserSettings>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.UserId).IsUnique();
            entity.HasOne(e => e.User)
                .WithOne()
                .HasForeignKey<UserSettings>(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(e => e.DefaultLanding).HasDefaultValue("home");
            entity.Property(e => e.AmbientCharacter).HasDefaultValue("soot");
            entity.Property(e => e.FontStyle).HasDefaultValue("default");
            entity.Property(e => e.Theme).HasDefaultValue("system");
            entity.Property(e => e.RefreshCases).HasDefaultValue(5);
            entity.Property(e => e.RefreshPrs).HasDefaultValue(2);
            entity.Property(e => e.RefreshEmails).HasDefaultValue(3);
            entity.Property(e => e.NotificationsNewPr).HasDefaultValue(true);
            entity.Property(e => e.NotificationsNewCase).HasDefaultValue(true);
            entity.Property(e => e.NotificationsNewEmail).HasDefaultValue(false);
            entity.Property(e => e.NotificationsSyncFailure).HasDefaultValue(true);
        });

        modelBuilder.Entity<UserIntegration>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.UserId).IsUnique();
            entity.HasOne(e => e.User)
                .WithOne()
                .HasForeignKey<UserIntegration>(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(e => e.GitHubPat).HasColumnType("nvarchar(max)");
            entity.Property(e => e.CasesApiKey).HasColumnType("nvarchar(max)");
            entity.Property(e => e.GitHubAccountType).HasDefaultValue("personal");
        });

        modelBuilder.Entity<ReviewHistory>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).ValueGeneratedOnAdd();
            entity.HasIndex(e => e.UserId);
            entity.HasIndex(e => e.CreatedAt);
            entity.Property(e => e.FullResult).HasColumnType("nvarchar(max)");
        });

        modelBuilder.Entity<AiUsage>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).ValueGeneratedOnAdd();
            entity.HasIndex(e => e.UserId);
            entity.HasIndex(e => e.CreatedAt);
        });

        modelBuilder.Entity<RepoRule>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).ValueGeneratedOnAdd();
            entity.Property(e => e.Content).HasColumnType("nvarchar(max)");
            entity.HasIndex(e => new { e.Scope, e.UserId });
        });
    }
}
