using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Dtos;

// Type is optional; a hall without one is a theatre.
public record CreateHallRequest(string Name, int Rows, int SeatsPerRow, HallType Type = HallType.Theatre);
