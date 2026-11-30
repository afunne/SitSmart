using Piletimyyk.Api.Models;

namespace Piletimyyk.Api.Dtos;

public record HallDto(int Id, string Name, HallType Type, int Rows, int SeatsPerRow, int SeatCount);
