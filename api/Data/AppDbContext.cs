using Microsoft.EntityFrameworkCore;

namespace DevCommand.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Settings> Settings => Set<Settings>();
    public DbSet<ReviewHistory> ReviewHistory => Set<ReviewHistory>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<ReviewHistory>(entity =>
        {
            entity.ToTable("ReviewHistory");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).ValueGeneratedOnAdd();
        });

        modelBuilder.Entity<Settings>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).ValueGeneratedNever(); // manual, always 1
            entity.Property(e => e.GithubAccountType).HasDefaultValue("personal");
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
    }
}
