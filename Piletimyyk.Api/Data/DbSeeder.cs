using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Piletimyyk.Api.Models;
using Piletimyyk.Api.Services;

namespace Piletimyyk.Api.Data;

/* Demo data for an EMPTY database. Users go first because the seeded tickets and reservations
   belong to the test buyers. Each part only runs when its table is empty, so an existing
   database is never changed: delete sitsmart.db to get fresh demo data. */
public static class DbSeeder
{
    private const string TimeZoneId = "Europe/Tallinn";

    // Fixed seed, so the sold seats are the same on every fresh database.
    private const int RandomSeed = 20261201;

    // Seed-only holds last long enough for a demo; normal holds are still ReservationOptions.HoldMinutes.
    private static readonly TimeSpan DemoHoldDuration = TimeSpan.FromDays(9);

    private const string BuyerEmail = "buyer@sitsmart.ee";
    private const string Buyer2Email = "buyer2@sitsmart.ee";

    // A buyer whose only tickets are for tomorrow: scanning them today shows "Pilet kehtib alles ...".
    private const string TomorrowBuyerEmail = "homme@sitsmart.ee";

    public static async Task SeedAsync(AppDbContext db)
    {
        await SeedUsersAsync(db);
        await SeedEventsAsync(db);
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
            (BuyerEmail, "Buyer123!", Roles.Buyer),
            (Buyer2Email, "Buyer123!", Roles.Buyer),
            (TomorrowBuyerEmail, "Buyer123!", Roles.Buyer),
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

    /* Four halls (one of each type), nine events over the next three weeks, one that is over,
       one today and one tomorrow (for the check-in demo), sold tickets with different fill levels,
       and a few long seat holds. */
    private static async Task SeedEventsAsync(AppDbContext db)
    {
        if (await db.Halls.AnyAsync())
        {
            return;
        }

        var buyers = await db.Users
            .Where(u => u.Email == BuyerEmail || u.Email == Buyer2Email || u.Email == TomorrowBuyerEmail)
            .ToDictionaryAsync(u => u.Email);

        if (buyers.Count < 3)
        {
            // Halls without demo tickets are still useful; this only happens if users were changed by hand.
            buyers.Clear();
        }

        var bigHall = CreateHall("Suur saal", HallType.Concert, rows: 8, seatsPerRow: 12);
        var smallHall = CreateHall("Väike saal", HallType.Theatre, rows: 5, seatsPerRow: 8);
        var cinema = CreateHall("Kinosaal", HallType.Cinema, rows: 6, seatsPerRow: 10);
        var comedyClub = CreateHall("Komöödiaklubi", HallType.StandUp, rows: 6, seatsPerRow: 10);

        var tallinn = TimeZoneInfo.FindSystemTimeZoneById(TimeZoneId);
        var now = DateTime.UtcNow;

        // (hall, name, description, days from today, Tallinn hour, price, share of seats sold)
        var plan = new (Hall Hall, string Name, string Description, int Days, int Hour, decimal Price, double Fill)[]
        {
            (bigHall, "Sügiskontsert: puhkpilliorkester",
                "Puhkpilliorkestri hooaja lõpukontsert marsside, filmimuusika ja tuntud lugude seadetega.",
                -3, 19, 18.00m, 0.80),
            (comedyClub, "Stand-up: reede õhtu klubis",
                "Neli koomikut, üks mikrofon ja nädala parimad lood. Klassikaline reede õhtu klubis.",
                3, 20, 14.00m, 0.75),
            (smallHall, "Improteater: publik otsustab",
                "Improvisatsiooniline etendus, kus saali ettepanekutest sünnivad stseenid otse laval. Iga õhtu on erinev.",
                4, 19, 12.00m, 0.60),
            (cinema, "Filmiõhtu: Eesti lühifilmid",
                "Valik viimaste aastate Eesti lühifilme. Pärast seanssi vestlus tegijatega.",
                5, 19, 8.00m, 0.25),
            (bigHall, "Talvekontsert: klaver ja keelpillid",
                "Kammermuusika õhtu klaveri ja keelpillikvartetiga. Kavas romantikute teosed ja talvised palad.",
                7, 19, 22.00m, 0.40),
            (comedyClub, "Komöödiaõhtu: uued koomikud",
                "Uued näod Tallinna komöödialaval proovivad oma parimat materjali. Lõpus valib publik õhtu lemmiku.",
                9, 20, 10.00m, 0.10),
            (smallHall, "Etendus: Vana maja saladus",
                "Kammerlik draama perekonnast, kes kolib tagasi vanaisa majja ja leiab pööningult kirjad, mida keegi ei pidanud lugema.",
                11, 19, 20.00m, 0.50),
            (cinema, "Kinoklassika: mustvalge õhtu",
                "Restaureeritud mustvalge klassika suurel ekraanil. Enne seanssi lühike sissejuhatus filmiajalukku.",
                13, 19, 9.00m, 0.30),
            (comedyClub, "Open mic",
                "Avatud mikrofon: igaüks võib proovida viis minutit stand-up'i. Tule esinema või lihtsalt naerma.",
                16, 20, 8.00m, 0.15),
            (bigHall, "Jõulukontsert: koor ja orkester",
                "Pidulik jõulukontsert koori ja orkestriga. Tuntud jõululaulud ja üks üllatuskülaline.",
                19, 18, 30.00m, 0.90)
        };

        var events = new List<(Event Event, Hall Hall, double Fill)>();

        foreach (var item in plan)
        {
            var ev = new Event
            {
                Name = item.Name,
                Description = item.Description,
                StartTime = TallinnTimeToUtc(tallinn, now, item.Days, item.Hour),
                Price = item.Price
            };

            item.Hall.Events.Add(ev);
            events.Add((ev, item.Hall, item.Fill));
        }

        var todayEvent = new Event
        {
            Name = "Stand-up: täna õhtul",
            Description = "Tänane stand-up õhtu Komöödiaklubis. Selle ürituse piletitega saab sissepääsu kontrolli kohe proovida.",
            StartTime = TodayDemoStart(tallinn, now),
            Price = 12.00m
        };
        comedyClub.Events.Add(todayEvent);

        // Tomorrow 19:00 Tallinn time ("tomorrow" is fixed at seed time, like "today" above).
        var tomorrowEvent = new Event
        {
            Name = "Stand-up: homme õhtul",
            Description = "Homne stand-up õhtu Komöödiaklubis. Selle pileteid täna sisse ei lasta.",
            StartTime = TallinnTimeToUtc(tallinn, now, days: 1, hour: 19),
            Price = 12.00m
        };
        comedyClub.Events.Add(tomorrowEvent);

        db.Halls.AddRange(bigHall, smallHall, cinema, comedyClub);

        if (buyers.Count == 3)
        {
            AddTicketsAndHolds(db, events, buyers[BuyerEmail], buyers[Buyer2Email], now);
            AddTodayTickets(db, todayEvent, comedyClub, buyers[BuyerEmail], buyers[Buyer2Email], now);
            AddTomorrowTickets(db, tomorrowEvent, comedyClub, buyers[TomorrowBuyerEmail], now);
        }

        await db.SaveChangesAsync();
    }

    /* The check-in demo event: about an hour after seeding (rounded down to 5 minutes, so the
       doors, 60 minutes before the start, are already open), but at the latest 23:59 Tallinn time,
       so it is still today there.
       "Today" is fixed when the database is seeded: delete sitsmart.db before a demo on another
       day (or drop the tables on the server) to get an event for that day. */
    private static DateTime TodayDemoStart(TimeZoneInfo tallinn, DateTime utcNow)
    {
        var start = utcNow.AddHours(1);
        start = new DateTime(start.Year, start.Month, start.Day, start.Hour, start.Minute / 5 * 5, 0, DateTimeKind.Utc);

        var localToday = TimeZoneInfo.ConvertTimeFromUtc(utcNow, tallinn).Date;
        var lastMinuteLocal = DateTime.SpecifyKind(localToday.AddDays(1).AddMinutes(-1), DateTimeKind.Unspecified);
        var lastMinute = TimeZoneInfo.ConvertTimeToUtc(lastMinuteLocal, tallinn);

        return start < lastMinute ? start : lastMinute;
    }

    /* Unused tickets for the event today: buyer@ has four seats together (shown green at the
       door), buyer2@ has a few more, so the controller's counters aren't empty. */
    private static void AddTodayTickets(AppDbContext db, Event ev, Hall hall, User buyer, User buyer2, DateTime now)
    {
        (int Row, int Number, User Owner)[] seats =
        {
            (3, 4, buyer), (3, 5, buyer), (3, 6, buyer), (3, 7, buyer),
            (2, 8, buyer2), (2, 9, buyer2), (5, 1, buyer2), (5, 2, buyer2), (5, 3, buyer2)
        };

        var codeGenerator = new TicketCodeGenerator();

        foreach (var (row, number, owner) in seats)
        {
            db.Tickets.Add(new Ticket
            {
                Code = codeGenerator.Generate(),
                Event = ev,
                Seat = hall.Seats.Single(s => s.Row == row && s.Number == number),
                User = owner,
                Price = ev.Price,
                PurchasedAt = now.AddDays(-1)
            });
        }
    }

    /* Sold tickets for every event and a few holds for buyer2@. Seats are shuffled once per event,
       the first ones are sold and the next ones are held, so a seat never has both a ticket and
       a reservation (both have a unique index on event + seat). */
    private static void AddTicketsAndHolds(AppDbContext db, List<(Event Event, Hall Hall, double Fill)> events,
        User buyer, User buyer2, DateTime now)
    {
        var random = new Random(RandomSeed);
        var codeGenerator = new TicketCodeGenerator();

        // Which events get demo holds, and how many seats.
        var holds = new Dictionary<string, int>
        {
            ["Talvekontsert: klaver ja keelpillid"] = 2,
            ["Etendus: Vana maja saladus"] = 1
        };

        foreach (var (ev, hall, fill) in events)
        {
            var seats = hall.Seats.OrderBy(_ => random.Next()).ToList();
            var soldCount = (int)Math.Round(seats.Count * fill);
            var isPast = ev.StartTime < now;

            // On the past event 70% of the tickets were scanned at the door.
            var usedCount = isPast ? (int)Math.Round(soldCount * 0.7) : 0;

            for (var i = 0; i < soldCount; i++)
            {
                // Bought 1 - 6 days before the start, but never in the future.
                var purchasedAt = ev.StartTime.AddDays(-random.Next(1, 7)).AddMinutes(-random.Next(0, 600));
                if (purchasedAt > now)
                {
                    purchasedAt = now.AddDays(-random.Next(0, 4)).AddMinutes(-random.Next(5, 600));
                }

                db.Tickets.Add(new Ticket
                {
                    Code = codeGenerator.Generate(),
                    Event = ev,
                    Seat = seats[i],
                    User = i % 2 == 0 ? buyer : buyer2,
                    Price = ev.Price,
                    PurchasedAt = purchasedAt,
                    UsedAt = i < usedCount ? ev.StartTime.AddMinutes(10) : null
                });
            }

            if (holds.TryGetValue(ev.Name, out var holdCount))
            {
                foreach (var seat in seats.Skip(soldCount).Take(holdCount))
                {
                    db.Reservations.Add(new Reservation
                    {
                        Event = ev,
                        Seat = seat,
                        User = buyer2,
                        CreatedAt = now,
                        ExpiresAt = now + DemoHoldDuration
                    });
                }
            }
        }
    }

    // Two unused tickets side by side for homme@, the only tickets that account has.
    private static void AddTomorrowTickets(AppDbContext db, Event ev, Hall hall, User owner, DateTime now)
    {
        var codeGenerator = new TicketCodeGenerator();

        foreach (var number in new[] { 5, 6 })
        {
            db.Tickets.Add(new Ticket
            {
                Code = codeGenerator.Generate(),
                Event = ev,
                Seat = hall.Seats.Single(s => s.Row == 4 && s.Number == number),
                User = owner,
                Price = ev.Price,
                PurchasedAt = now.AddHours(-2)
            });
        }
    }

    // A local Tallinn date and hour (days counted from today in Tallinn) as UTC for the database.
    private static DateTime TallinnTimeToUtc(TimeZoneInfo tallinn, DateTime utcNow, int days, int hour)
    {
        var localToday = TimeZoneInfo.ConvertTimeFromUtc(utcNow, tallinn).Date;
        var local = DateTime.SpecifyKind(localToday.AddDays(days).AddHours(hour), DateTimeKind.Unspecified);
        return TimeZoneInfo.ConvertTimeToUtc(local, tallinn);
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
}
