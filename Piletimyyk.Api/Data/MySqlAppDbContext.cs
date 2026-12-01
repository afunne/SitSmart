using Microsoft.EntityFrameworkCore;

namespace Piletimyyk.Api.Data;

/* AppDbContext on MariaDB (Database:Provider = "MySql"). A context of its own only so that EF keeps
   its migrations apart from the SQLite ones: they are in Data/Migrations/MySql. The services still
   ask for AppDbContext; Program.cs registers this class for it. */
public class MySqlAppDbContext : AppDbContext
{
    /* Fixed, not detected from the server: migrations can then be created without a database, and
       the generated SQL doesn't depend on which server they were created against. */
    public static readonly ServerVersion ServerVersion = new MariaDbServerVersion(new Version(10, 11));

    public MySqlAppDbContext(DbContextOptions<MySqlAppDbContext> options) : base(options)
    {
    }

    // The one place the MariaDB options are set: Program.cs and the design-time factory.
    public static void Configure(DbContextOptionsBuilder options, string connectionString)
    {
        options.UseMySql(connectionString, ServerVersion);
    }
}
