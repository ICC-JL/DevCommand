using DevCommand.Api.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace DevCommand.Api.Endpoints;

public static class UserEndpoints
{
    public static IEndpointRouteBuilder MapUserEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/users").RequireAuthorization("Lead");

        group.MapGet("/", async (UserManager<ApplicationUser> userManager) =>
        {
            var users = userManager.Users.ToList();
            var result = new List<UserDto>();
            foreach (var u in users)
            {
                result.Add(new UserDto
                {
                    Id = u.Id,
                    Email = u.Email ?? "",
                    DisplayName = u.DisplayName ?? u.UserName ?? u.Email ?? "",
                    IsActive = u.IsActive,
                    CreatedAt = u.CreatedAt,
                    Roles = (await userManager.GetRolesAsync(u)).ToList()
                });
            }
            return Results.Ok(result);
        });

        group.MapPost("/", async (
            [FromBody] CreateUserRequest req,
            UserManager<ApplicationUser> userManager,
            RoleManager<IdentityRole> roleManager) =>
        {
            if (string.IsNullOrWhiteSpace(req.Email) || string.IsNullOrWhiteSpace(req.Password))
                return Results.BadRequest(new { error = "Email and password are required." });

            var role = req.Role ?? "Dev";
            if (!await roleManager.RoleExistsAsync(role))
                return Results.BadRequest(new { error = $"Unknown role: {role}" });

            var user = new ApplicationUser
            {
                UserName = req.Email,
                Email = req.Email,
                EmailConfirmed = true,
                DisplayName = string.IsNullOrWhiteSpace(req.DisplayName) ? req.Email : req.DisplayName,
                IsActive = true
            };

            var result = await userManager.CreateAsync(user, req.Password);
            if (!result.Succeeded)
                return Results.BadRequest(new { error = string.Join(", ", result.Errors.Select(e => e.Description)) });

            await userManager.AddToRoleAsync(user, role);
            return Results.Ok(new UserDto
            {
                Id = user.Id,
                Email = user.Email ?? "",
                DisplayName = user.DisplayName ?? user.Email ?? "",
                IsActive = user.IsActive,
                CreatedAt = user.CreatedAt,
                Roles = new List<string> { role }
            });
        });

        group.MapPut("/{id}", async (
            string id,
            [FromBody] UpdateUserRequest req,
            UserManager<ApplicationUser> userManager,
            RoleManager<IdentityRole> roleManager) =>
        {
            var user = await userManager.FindByIdAsync(id);
            if (user == null) return Results.NotFound();

            if (!string.IsNullOrWhiteSpace(req.DisplayName))
                user.DisplayName = req.DisplayName;

            if (req.IsActive.HasValue)
            {
                if (!req.IsActive.Value && await IsLastLeadAsync(userManager, user))
                    return Results.BadRequest(new { error = "Cannot disable the last Lead user." });
                user.IsActive = req.IsActive.Value;
                user.DisabledAt = req.IsActive.Value ? null : DateTime.UtcNow;
            }

            var updateResult = await userManager.UpdateAsync(user);
            if (!updateResult.Succeeded)
                return Results.BadRequest(new { error = string.Join(", ", updateResult.Errors.Select(e => e.Description)) });

            if (!string.IsNullOrWhiteSpace(req.Role))
            {
                if (!await roleManager.RoleExistsAsync(req.Role))
                    return Results.BadRequest(new { error = $"Unknown role: {req.Role}" });

                var currentRoles = await userManager.GetRolesAsync(user);
                if (!currentRoles.Contains(req.Role))
                {
                    if (currentRoles.Contains("Lead") && await IsLastLeadAsync(userManager, user, currentRoles))
                        return Results.BadRequest(new { error = "Cannot demote the last Lead user." });

                    await userManager.RemoveFromRolesAsync(user, currentRoles);
                    await userManager.AddToRoleAsync(user, req.Role);
                }
            }

            return Results.Ok(new UserDto
            {
                Id = user.Id,
                Email = user.Email ?? "",
                DisplayName = user.DisplayName ?? user.Email ?? "",
                IsActive = user.IsActive,
                CreatedAt = user.CreatedAt,
                Roles = (await userManager.GetRolesAsync(user)).ToList()
            });
        });

        group.MapPost("/{id}/reset-password", async (
            string id,
            [FromBody] ResetPasswordRequest req,
            UserManager<ApplicationUser> userManager) =>
        {
            var user = await userManager.FindByIdAsync(id);
            if (user == null) return Results.NotFound();

            var token = await userManager.GeneratePasswordResetTokenAsync(user);
            var result = await userManager.ResetPasswordAsync(user, token, req.NewPassword);
            if (!result.Succeeded)
                return Results.BadRequest(new { error = string.Join(", ", result.Errors.Select(e => e.Description)) });

            return Results.Ok(new { ok = true });
        });

        return app;
    }

    private static async Task<bool> IsLastLeadAsync(UserManager<ApplicationUser> userManager, ApplicationUser user, IList<string>? currentRoles = null)
    {
        currentRoles ??= await userManager.GetRolesAsync(user);
        if (!currentRoles.Contains("Lead")) return false;

        var leads = await userManager.GetUsersInRoleAsync("Lead");
        var activeLeads = leads.Where(u => u.IsActive && u.Id != user.Id).ToList();
        return activeLeads.Count == 0;
    }
}

public class UserDto
{
    public string Id { get; set; } = "";
    public string Email { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<string> Roles { get; set; } = [];
}

public class CreateUserRequest
{
    public string Email { get; set; } = "";
    public string Password { get; set; } = "";
    public string? DisplayName { get; set; }
    public string? Role { get; set; }
}

public class UpdateUserRequest
{
    public string? DisplayName { get; set; }
    public string? Role { get; set; }
    public bool? IsActive { get; set; }
}

public class ResetPasswordRequest
{
    public string NewPassword { get; set; } = "";
}
