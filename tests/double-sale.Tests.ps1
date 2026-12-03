#Requires -Version 7.0
#Requires -Modules @{ ModuleName = 'Pester'; ModuleVersion = '5.0.0' }
<#
.SYNOPSIS
    Checks that a seat can't be sold twice: buyer and buyer2 try to reserve and buy the
    same seat at the same moment.

.DESCRIPTION
    Picks the first free seat of the first upcoming event (or of -EventId), then runs both
    buyers in parallel. Each one reserves the seat and, if that worked, buys it.

    Expected: exactly one buyer ends with a ticket (purchase 200) and the other gets 409.
    The 409 normally comes at the reserve step, since only one hold per seat can exist.

    Note: this really buys a ticket in the database the API runs on, and each run uses up
    another seat. Point it at a test copy if that matters.

.PARAMETER BaseUrl
    API base URL.

.PARAMETER EventId
    Event to use. Default: the first event that hasn't started yet.

.EXAMPLE
    Invoke-Pester ./tests/double-sale.Tests.ps1 -Output Detailed

.EXAMPLE
    $data = @{ BaseUrl = 'https://localhost:7083'; EventId = 2 }
    Invoke-Pester -Container (New-PesterContainer -Path ./tests/double-sale.Tests.ps1 -Data $data)
#>
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidUsingPlainTextForPassword', 'Password',
    Justification = 'Password of the seeded test buyers (DbSeeder), not a real secret.')]
param(
    [string]$BaseUrl = 'http://localhost:5237',
    [int]$EventId,
    [string]$Password = 'Buyer123!'
)

Describe 'Double sale' {
    BeforeAll {
        $BaseUrl = $BaseUrl.TrimEnd('/')

        try {
            $null = Invoke-WebRequest -Uri "$BaseUrl/api/events" -SkipHttpErrorCheck
        }
        catch {
            throw "Can't reach the API at $BaseUrl. Start it first (dotnet run --project Piletimyyk.Api) or pass BaseUrl."
        }

        # Log in before the race, so password hashing doesn't skew who starts first.
        $buyers = 'buyer@sitsmart.ee', 'buyer2@sitsmart.ee' | ForEach-Object {
            $login = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/auth/login" `
                -ContentType 'application/json' `
                -Body (@{ email = $_; password = $Password } | ConvertTo-Json)
            [pscustomobject]@{ Email = $_; Token = $login.token }
        }

        if (-not $EventId) {
            $now = [DateTimeOffset]::UtcNow
            # Assign first: Invoke-RestMethod pipes a JSON array as one object, not item by item.
            $events = Invoke-RestMethod -Uri "$BaseUrl/api/events"
            $upcoming = $events |
                Where-Object { [DateTimeOffset]$_.startsAt -gt $now } |
                Sort-Object { [DateTimeOffset]$_.startsAt } |
                Select-Object -First 1
            if (-not $upcoming) { throw 'No upcoming event found. Pass EventId.' }
            $EventId = $upcoming.id
        }

        $seat = (Invoke-RestMethod -Uri "$BaseUrl/api/events/$EventId/seats").seats |
            Where-Object state -eq 'Free' |
            Select-Object -First 1
        if (-not $seat) { throw "Event $EventId has no free seats." }

        # Both threads wait here until the other one is ready too, then fire at the same time.
        $barrier = [System.Threading.Barrier]::new($buyers.Count)

        $results = $buyers | ForEach-Object -ThrottleLimit $buyers.Count -Parallel {
            $base = $using:BaseUrl
            $eventId = $using:EventId
            $seatId = ($using:seat).seatId
            $barrier = $using:barrier   # the same object in both threads, not a copy
            $headers = @{ Authorization = "Bearer $($_.Token)" }
            $reserveStatus = $null
            $purchaseStatus = $null

            [void]$barrier.SignalAndWait([TimeSpan]::FromSeconds(30))

            $response = Invoke-RestMethod -Method Post -Uri "$base/api/events/$eventId/reservations" `
                -Headers $headers -ContentType 'application/json' `
                -Body (@{ seatId = $seatId } | ConvertTo-Json) `
                -SkipHttpErrorCheck -StatusCodeVariable reserveStatus

            if ($reserveStatus -eq 201) {
                $null = Invoke-RestMethod -Method Post -Uri "$base/api/reservations/$($response.id)/purchase" `
                    -Headers $headers -SkipHttpErrorCheck -StatusCodeVariable purchaseStatus
            }

            [pscustomobject]@{ Buyer = $_.Email; Reserve = $reserveStatus; Purchase = $purchaseStatus }
        }

        # Shown when a test fails, so it says who got what.
        $summary = ($results | ForEach-Object { "$($_.Buyer): reserve $($_.Reserve), purchase $($_.Purchase)" }) -join '; '
    }

    It 'sells the seat to exactly one buyer' {
        @($results | Where-Object Purchase -eq 200) | Should -HaveCount 1 -Because $summary
    }

    It 'answers 409 to the other buyer' {
        @($results | Where-Object { $_.Reserve -eq 409 -or $_.Purchase -eq 409 }) | Should -HaveCount 1 -Because $summary
    }
}
