#Requires -Version 7.0
#Requires -Modules @{ ModuleName = 'Pester'; ModuleVersion = '5.0.0' }
<#
.SYNOPSIS
    Negative counter-test of double-sale.Tests.ps1: buyer and buyer2 send invalid reservations and
    purchases at the same moment, and nobody may get a hold or a ticket.

.DESCRIPTION
    Both buyers send each bad request in parallel: a seat or hold in the wrong format, one that
    doesn't exist, or a seat of another hall.

    Expected: every answer is 4xx (rejected, not 5xx), and the seat map and the buyers' holds and
    tickets are the same as before.

    Note: unlike double-sale.Tests.ps1 this changes nothing in the database when it passes. Don't
    let anyone else buy from the same event meanwhile, or the seat map differs.

.PARAMETER BaseUrl
    API base URL.

.PARAMETER EventId
    Event to use. Default: the first event that hasn't started yet.

.EXAMPLE
    Invoke-Pester ./tests/double-sale-negative.Tests.ps1 -Output Detailed

.EXAMPLE
    $data = @{ BaseUrl = 'https://localhost:7083'; EventId = 2 }
    Invoke-Pester -Container (New-PesterContainer -Path ./tests/double-sale-negative.Tests.ps1 -Data $data)
#>
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidUsingPlainTextForPassword', 'Password',
    Justification = 'Password of the seeded test buyers (DbSeeder), not a real secret.')]
param(
    [string]$BaseUrl = 'http://localhost:5237',
    [int]$EventId,
    [string]$Password = 'Buyer123!'
)

Describe 'Double sale with invalid data' {
    BeforeAll {
        $BaseUrl = $BaseUrl.TrimEnd('/')

        try {
            $null = Invoke-WebRequest -Uri "$BaseUrl/api/events" -SkipHttpErrorCheck
        }
        catch {
            throw "Can't reach the API at $BaseUrl. Start it first (dotnet run --project Piletimyyk.Api) or pass BaseUrl."
        }

        $buyers = 'buyer@sitsmart.ee', 'buyer2@sitsmart.ee' | ForEach-Object {
            $login = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/auth/login" `
                -ContentType 'application/json' `
                -Body (@{ email = $_; password = $Password } | ConvertTo-Json)
            [pscustomobject]@{ Email = $_; Token = $login.token }
        }

        # Assign first: Invoke-RestMethod pipes a JSON array as one object, not item by item.
        $events = Invoke-RestMethod -Uri "$BaseUrl/api/events"
        if (-not $EventId) {
            $now = [DateTimeOffset]::UtcNow
            $upcoming = $events |
                Where-Object { [DateTimeOffset]$_.startsAt -gt $now } |
                Sort-Object { [DateTimeOffset]$_.startsAt } |
                Select-Object -First 1
            if (-not $upcoming) { throw 'No upcoming event found. Pass EventId.' }
            $EventId = $upcoming.id
        }

        $hallId = ($events | Where-Object id -eq $EventId).hallId
        $otherEvent = $events | Where-Object hallId -ne $hallId | Select-Object -First 1
        if (-not $otherEvent) { throw 'An event in another hall is needed for the "seat of another hall" case.' }
        $otherSeatId = (Invoke-RestMethod -Uri "$BaseUrl/api/events/$($otherEvent.id)/seats").seats[0].seatId

        # The seat map and both buyers' holds and tickets, as text.
        function Get-SaleState {
            $state = @((Invoke-WebRequest -Uri "$BaseUrl/api/events/$EventId/seats").Content)
            foreach ($buyer in $buyers) {
                $headers = @{ Authorization = "Bearer $($buyer.Token)" }
                $state += (Invoke-WebRequest -Uri "$BaseUrl/api/reservations/my" -Headers $headers).Content
                $tickets = Invoke-RestMethod -Uri "$BaseUrl/api/tickets/my" -Headers $headers
                $state += ($tickets | ForEach-Object code) -join ','
            }
            $state -join "`n"
        }
    }

    # EVENT_ID and OTHER_SEAT_ID are only known once BeforeAll has run, so they are filled in by the test.
    It 'rejects both buyers and sells nothing when <Name>' -ForEach @(
        @{ Name = 'the seat is a word'; Path = '/api/events/EVENT_ID/reservations'; Body = '{ "seatId": "A1" }' }
        @{ Name = 'the seat is null'; Path = '/api/events/EVENT_ID/reservations'; Body = '{ "seatId": null }' }
        @{ Name = 'the seat does not exist'; Path = '/api/events/EVENT_ID/reservations'; Body = '{ "seatId": -1 }' }
        @{ Name = 'the seat is in another hall'; Path = '/api/events/EVENT_ID/reservations'; Body = '{ "seatId": OTHER_SEAT_ID }' }
        @{ Name = 'the JSON is cut off'; Path = '/api/events/EVENT_ID/reservations'; Body = '{ "seatId": ' }
        @{ Name = 'the hold is a word'; Path = '/api/reservations/abc/purchase'; Body = '' }
        @{ Name = 'the hold does not exist'; Path = '/api/reservations/-1/purchase'; Body = '' }
    ) {
        $uri = $BaseUrl + $Path.Replace('EVENT_ID', $EventId)
        $json = $Body.Replace('OTHER_SEAT_ID', $otherSeatId)
        $before = Get-SaleState

        # Both threads wait here until the other one is ready too, then fire at the same time.
        $barrier = [System.Threading.Barrier]::new($buyers.Count)

        $statuses = $buyers | ForEach-Object -ThrottleLimit $buyers.Count -Parallel {
            $barrier = $using:barrier   # the same object in both threads, not a copy
            [void]$barrier.SignalAndWait([TimeSpan]::FromSeconds(30))

            (Invoke-WebRequest -Method Post -Uri $using:uri -Headers @{ Authorization = "Bearer $($_.Token)" } `
                -ContentType 'application/json' -Body $using:json -SkipHttpErrorCheck).StatusCode
        }

        $statuses | Should -HaveCount $buyers.Count
        foreach ($status in $statuses) {
            $status | Should -BeGreaterOrEqual 400
            $status | Should -BeLessThan 500
        }
        Get-SaleState | Should -BeExactly $before
    }
}
