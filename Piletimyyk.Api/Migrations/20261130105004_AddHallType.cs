using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Piletimyyk.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddHallType : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Type",
                table: "Halls",
                type: "TEXT",
                maxLength: 20,
                nullable: false,
                defaultValue: "Theatre");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Type",
                table: "Halls");
        }
    }
}
