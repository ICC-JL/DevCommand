using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevCommand.Api.Migrations
{
    /// <inheritdoc />
    public partial class FixOpenRouterDefaultModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE [GlobalSettings]
                SET [OpenrouterModel] = 'meta-llama/llama-3.1-8b-instruct:free'
                WHERE [OpenrouterModel] = 'deepseek/deepseek-chat:free'
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE [GlobalSettings]
                SET [OpenrouterModel] = 'deepseek/deepseek-chat:free'
                WHERE [OpenrouterModel] = 'meta-llama/llama-3.1-8b-instruct:free'
                """);
        }
    }
}
