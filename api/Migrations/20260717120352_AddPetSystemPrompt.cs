using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevCommand.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddPetSystemPrompt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "PetSystemPrompt",
                table: "GlobalSettings",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PetSystemPrompt",
                table: "GlobalSettings");
        }
    }
}
