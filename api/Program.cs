using DevCommand.Api.Data;
using DevCommand.Api.Endpoints;
using DevCommand.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Read database configuration
var dbPath = builder.Configuration["Database:DbPath"] ?? "App_Data/devcommand.db";
var keyFilePath = builder.Configuration["Database:KeyFilePath"] ?? "C:\\DevCommand\\secrets\\db.key";

// Ensure App_Data directory exists
var dbFullPath = Path.Combine(builder.Environment.ContentRootPath, dbPath);
var dbDir = Path.GetDirectoryName(dbFullPath);
if (!string.IsNullOrEmpty(dbDir) && !Directory.Exists(dbDir))
{
    Directory.CreateDirectory(dbDir);
}

// Register services
builder.Services.AddSingleton<EncryptionService>(new EncryptionService(keyFilePath));
builder.Services.AddScoped<SettingsService>();
builder.Services.AddScoped<GitHubProxyService>();
builder.Services.AddHttpClient<GitHubProxyService>();

// Register EF Core with encrypted SQLite
builder.Services.AddDbContext<AppDbContext>((serviceProvider, options) =>
{
    var encryptionService = serviceProvider.GetRequiredService<EncryptionService>();
    var key = encryptionService.GetKey();
    var connectionString = $"Data Source={dbFullPath};Password={key};";
    options.UseSqlite(connectionString);
});

// CORS for local development
builder.Services.AddCors(options =>
{
    options.AddPolicy("Dev", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

var app = builder.Build();

// Ensure database is created and seeded
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var settingsService = scope.ServiceProvider.GetRequiredService<SettingsService>();
    DatabaseInit.EnsureCreated(db, settingsService);
}

// Middleware
if (app.Environment.IsDevelopment())
{
    app.UseCors("Dev");
}

app.UseStaticFiles();
app.UseRouting();

// Map API endpoints
app.MapHealthEndpoints();
app.MapSettingsEndpoints();
app.MapGitHubEndpoints();
app.MapAIReviewEndpoints();
app.MapReviewHistoryEndpoints();

// SPA fallback for non-API routes
app.MapFallbackToFile("index.html");

app.Run();
