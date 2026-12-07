using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Piletimyyk.Api.Migrations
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
                type: "TEXT",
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
