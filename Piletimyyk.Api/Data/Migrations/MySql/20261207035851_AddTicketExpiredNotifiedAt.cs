using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Piletimyyk.Api.Data.Migrations.MySql
{
    /// <inheritdoc />
    public partial class AddTicketExpiredNotifiedAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "ExpiredNotifiedAt",
                table: "Tickets",
                type: "datetime(6)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ExpiredNotifiedAt",
                table: "Tickets");
        }
    }
}
