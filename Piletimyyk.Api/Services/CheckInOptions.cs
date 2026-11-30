namespace Piletimyyk.Api.Services;

public class CheckInOptions
{
    public const string SectionName = "CheckIn";

    // The time zone that decides what "today" is for a ticket. The database stores UTC.
    public string TimeZone { get; set; } = "Europe/Tallinn";

    // How long before the start the doors open.
    public int OpensMinutesBefore { get; set; } = 60;

    // How long after the start a ticket can still be checked in.
    public int ClosesHoursAfter { get; set; } = 3;
}
