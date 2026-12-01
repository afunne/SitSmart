using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Piletimyyk.Api.Data;

/* Used only by the dotnet ef tools, for the SQLite migrations in Migrations/:

     dotnet ef migrations add <Name> --context AppDbContext

   Needed because MySqlAppDbContextFactory exists: IDesignTimeDbContextFactory<out T> is covariant, so
   without a factory of its own EF would take that one for AppDbContext too and the SQLite commands
   would run against the MariaDB context and migrations. The connection string is the app's own
   (ConnectionStrings:Default), so database commands use the same file as the API. */
public class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        var configuration = new ConfigurationBuilder()
            .SetBasePath(Directory.GetCurrentDirectory())
            .AddJsonFile("appsettings.json", optional: true)
            .AddEnvironmentVariables()
            .Build();

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(configuration.GetConnectionString("Default") ?? "Data Source=sitsmart.db")
            .Options;
        return new AppDbContext(options);
    }
}
