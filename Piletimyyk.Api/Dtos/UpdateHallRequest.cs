using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Dtos;

/* Type is optional and null keeps the hall's current type, so a request that only renames
   (like the admin page's rename field, which sends just the name) doesn't reset it to Theatre. */
public record UpdateHallRequest(string Name, HallType? Type = null);
