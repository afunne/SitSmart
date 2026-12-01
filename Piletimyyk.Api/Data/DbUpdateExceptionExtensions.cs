using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;
using SQLitePCL;

namespace Piletimyyk.Api.Data;

public static class DbUpdateExceptionExtensions
{
    // MariaDB / MySQL ER_DUP_ENTRY: "Duplicate entry ... for key ...".
    private const int MySqlDuplicateKey = 1062;

    /* True when the save failed because a row would break a unique index: SQLite error 19
       SQLITE_CONSTRAINT with extended code SQLITE_CONSTRAINT_UNIQUE, or MariaDB error 1062.
       Other constraint failures, e.g. foreign keys, are not matched. */
    public static bool IsUniqueViolation(this DbUpdateException ex)
    {
        return ex.InnerException switch
        {
            SqliteException sqlite => sqlite is
            {
                SqliteErrorCode: raw.SQLITE_CONSTRAINT,
                SqliteExtendedErrorCode: raw.SQLITE_CONSTRAINT_UNIQUE
            },
            MySqlException mySql => mySql.Number == MySqlDuplicateKey,
            _ => false
        };
    }
}
