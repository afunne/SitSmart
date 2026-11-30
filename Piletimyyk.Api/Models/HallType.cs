namespace Piletimyyk.Api.Models;

// What kind of hall it is; the client picks the stage picture and default event image from it.
// Stored and sent as the name ("Theatre"), so the values can be reordered without breaking data.
public enum HallType
{
    Theatre,
    Cinema,
    Concert,
    StandUp
}
