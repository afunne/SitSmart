using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        await SeedHallsAsync(db);
        await SeedUsersAsync(db);
    }

    /* One hall of each kind the seed data needs, so the client shows different stages: the concert
       in the big hall, the play in the small one, and a cinema with no event yet. Only runs on an
       empty database; an existing one keeps its halls (they became Theatre in the migration). */
    private static async Task SeedHallsAsync(AppDbContext db)
    {
        if (await db.Halls.AnyAsync())
        {
            return;
        }

        var bigHall = CreateHall("Suur saal", HallType.Concert, rows: 8, seatsPerRow: 12);
        var smallHall = CreateHall("Väike saal", HallType.Theatre, rows: 5, seatsPerRow: 8);
        var cinema = CreateHall("Kinosaal", HallType.Cinema, rows: 6, seatsPerRow: 10);

        var now = DateTime.UtcNow;

        bigHall.Events.Add(new Event
        {
            Name = "Kontsert",
            Description = "Õhtune kontsert suures saalis.",
            StartTime = now.AddDays(7),
            Price = 15.00m
        });

        smallHall.Events.Add(new Event
        {
            Name = "Teatrietendus",
            Description = "Teatrietendus väikeses saalis.",
            StartTime = now.AddDays(14),
            Price = 20.00m
        });

        db.Halls.AddRange(bigHall, smallHall, cinema);
        await db.SaveChangesAsync();
    }

    // A full grid of seats, like HallService.CreateAsync makes.
    private static Hall CreateHall(string name, HallType type, int rows, int seatsPerRow)
    {
        var hall = new Hall { Name = name, Type = type };

        for (var row = 1; row <= rows; row++)
        {
            for (var number = 1; number <= seatsPerRow; number++)
            {
                hall.Seats.Add(new Seat { Row = row, Number = number });
            }
        }

        return hall;
    }

    private static async Task SeedUsersAsync(AppDbContext db)
    {
        if (await db.Users.AnyAsync())
        {
            return;
        }

        var hasher = new PasswordHasher<User>();

        (string Email, string Password, string Role)[] testUsers =
        {
            ("admin@sitsmart.ee", "Admin123!", Roles.Admin),
            ("buyer@sitsmart.ee", "Buyer123!", Roles.Buyer),
            ("buyer2@sitsmart.ee", "Buyer123!", Roles.Buyer),
            ("control@sitsmart.ee", "Control123!", Roles.Controller),
            ("service@sitsmart.ee", "Service123!", Roles.Service)
        };

        foreach (var (email, password, role) in testUsers)
        {
            var user = new User { Email = email, Role = role };
            user.PasswordHash = hasher.HashPassword(user, password);
            db.Users.Add(user);
        }

        await db.SaveChangesAsync();
    }
}
