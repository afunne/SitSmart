#Requires -Version 7.0
#Requires -Modules @{ ModuleName = 'Pester'; ModuleVersion = '5.0.0' }
<#
.SYNOPSIS
    Negative counter-tests of Piletimyyk.Api.http: at least one request with invalid data, or data
    in the wrong format, for every request in that file.

.DESCRIPTION
    Expected: the API rejects each one with the given 4xx code, an error body is ProblemDetails (never
    the React page), and halls, events, holds and tickets are the same as before.

    The test builds and starts its own API on a free port with a temporary database, so nothing has to
    be running and sitsmart.db is never touched.

    The setup in BeforeAll sends the valid versions of the requests, so it also shows that they work.

    A new request in the .http file needs a Case here; the last test fails until it has one.

.EXAMPLE
    Invoke-Pester ./tests/http-negative.Tests.ps1 -Output Detailed
#>

BeforeDiscovery {
    $longText = 'x' * 5000

    # A valid body except for the given JSON value of one field.
    function EventBody($Name = '"X"', $StartsAt = '"$in30days"', $HallId = '$hall', $Price = '1', $ImageUrl = 'null', $Description = '""') {
        "{ `"name`": $Name, `"description`": $Description, `"imageUrl`": $ImageUrl, `"startsAt`": $StartsAt, `"hallId`": $HallId, `"price`": $Price }"
    }

    function HallBody($Name = '"X"', $Rows = '2', $SeatsPerRow = '2', $Type = '"Theatre"') {
        "{ `"name`": $Name, `"rows`": $Rows, `"seatsPerRow`": $SeatsPerRow, `"type`": $Type }"
    }

    <# Number and Request: position and title of the request in Piletimyyk.Api.http. Who: a token from
       BeforeAll, none when left out. $names in Path and Body (in single quotes) are filled in by the test. #>
    function Case($Number, $Request, $Problem, $Method, $Path, $Expected, $Who, $Body, $ContentType = 'application/json') {
        @{
            Number = $Number; Request = $Request; Problem = $Problem; Method = $Method; Path = $Path
            Expected = $Expected; Who = $Who; Body = $Body; ContentType = $ContentType
        }
    }

    $cases = @(
        # ---- 1. Login ----
        Case 1 'Admin' 'password is a number' 'POST' '/api/auth/login' 400 -Body '{ "email": "admin@sitsmart.ee", "password": 123 }'
        Case 2 'Buyer' 'JSON is cut off' 'POST' '/api/auth/login' 400 -Body '{ "email": "buyer@sits'
        Case 3 'Second buyer' 'body is an array' 'POST' '/api/auth/login' 400 -Body '["buyer2@sitsmart.ee", "Buyer123!"]'
        Case 4 'Controller (checks tickets at the door)' 'e-mail is null' 'POST' '/api/auth/login' 400 -Body '{ "email": null, "password": "Control123!" }'
        Case 5 'Service (used by Piletimyyk.Worker)' 'sent as plain text' 'POST' '/api/auth/login' 415 -Body 'service@sitsmart.ee Service123!' -ContentType 'text/plain'
        Case 6 'Wrong password' 'password is missing' 'POST' '/api/auth/login' 400 -Body '{ "email": "buyer@sitsmart.ee" }'
        Case 6 'Wrong password' 'password is not valid text' 'POST' '/api/auth/login' 400 -Body '{ "email": "buyer@sitsmart.ee", "password": "\ud800" }'
        Case 6 'Wrong password' 'SQL in the e-mail' 'POST' '/api/auth/login' 401 -Body '{ "email": "'' OR 1=1 --", "password": "x" }'
        Case 6 'Wrong password' 'NUL character in the e-mail' 'POST' '/api/auth/login' 401 -Body '{ "email": "buyer@sitsmart.ee\u0000", "password": "Buyer123!" }'
        Case 7 'Who am I' 'token is not a JWT' 'GET' '/api/auth/me' 401 -Who 'garbage'
        Case 7 'Who am I' 'token has expired' 'GET' '/api/auth/me' 401 -Who 'expired'
        Case 8 'Who am I, without a token' 'Basic instead of Bearer' 'GET' '/api/auth/me' 401 -Who 'basic'
        Case 9 'Register a new buyer (random e-mail, so the file can be run again)' 'NUL character in the e-mail' 'POST' '/api/auth/register' 400 -Body '{ "email": "a\u0000b@sitsmart.ee", "password": "Uus12345", "confirmPassword": "Uus12345" }'
        Case 9 'Register a new buyer (random e-mail, so the file can be run again)' 'body is empty' 'POST' '/api/auth/register' 400 -Body ''
        Case 9 'Register a new buyer (random e-mail, so the file can be run again)' 'all fields missing' 'POST' '/api/auth/register' 400 -Body '{}'
        Case 9 'Register a new buyer (random e-mail, so the file can be run again)' 'e-mail too long' 'POST' '/api/auth/register' 400 -Body ('{ "email": "' + $longText + '@sitsmart.ee", "password": "Uus12345", "confirmPassword": "Uus12345" }')
        Case 10 'The new account works: who am I' 'role in the token changed by hand' 'GET' '/api/auth/me' 401 -Who 'forged'
        Case 11 'The new account can log in' 'body is null' 'POST' '/api/auth/login' 400 -Body 'null'
        Case 12 'Register the same e-mail again (in upper case: e-mails are compared without case)' 'e-mail is an array' 'POST' '/api/auth/register' 400 -Body '{ "email": ["BUYER@SITSMART.EE"], "password": "Uus12345", "confirmPassword": "Uus12345" }'
        Case 13 'Register with a short password, a bad e-mail and passwords that don''t match' 'passwords are not text' 'POST' '/api/auth/register' 400 -Body '{ "email": "uus@sitsmart.ee", "password": 12345678, "confirmPassword": true }'

        # ---- 2. Admin: halls ----
        Case 14 'List halls' 'token is not a JWT' 'GET' '/api/halls' 401 -Who 'garbage'
        Case 15 'Create a hall (3 rows × 4 seats)' 'rows is a word' 'POST' '/api/halls' 400 -Who 'admin' -Body (HallBody -Rows '"three"')
        Case 15 'Create a hall (3 rows × 4 seats)' 'zero rows' 'POST' '/api/halls' 400 -Who 'admin' -Body (HallBody -Rows '0')
        Case 15 'Create a hall (3 rows × 4 seats)' '51 seats in a row' 'POST' '/api/halls' 400 -Who 'admin' -Body (HallBody -SeatsPerRow '51')
        Case 15 'Create a hall (3 rows × 4 seats)' 'half a row' 'POST' '/api/halls' 400 -Who 'admin' -Body (HallBody -Rows '2.5')
        Case 15 'Create a hall (3 rows × 4 seats)' 'rows don''t fit in an int' 'POST' '/api/halls' 400 -Who 'admin' -Body (HallBody -Rows '99999999999')
        Case 15 'Create a hall (3 rows × 4 seats)' 'unknown type' 'POST' '/api/halls' 400 -Who 'admin' -Body (HallBody -Type '"Circus"')
        Case 15 'Create a hall (3 rows × 4 seats)' 'type is a number' 'POST' '/api/halls' 400 -Who 'admin' -Body (HallBody -Type '1')
        Case 15 'Create a hall (3 rows × 4 seats)' 'name is null' 'POST' '/api/halls' 400 -Who 'admin' -Body (HallBody -Name 'null')
        Case 16 'Get the hall' 'id is a word' 'GET' '/api/halls/abc' 404 -Who 'admin'
        Case 17 'Rename the hall' 'name is only spaces' 'PUT' '/api/halls/$hall' 400 -Who 'admin' -Body '{ "name": "   " }'
        Case 17 'Rename the hall' 'name is too long' 'PUT' '/api/halls/$hall' 400 -Who 'admin' -Body ('{ "name": "' + $longText + '" }')
        Case 17 'Rename the hall' 'name is an object' 'PUT' '/api/halls/$hall' 400 -Who 'admin' -Body '{ "name": { "et": "Saal" } }'
        Case 18 'Halls without a token' 'Basic instead of Bearer' 'GET' '/api/halls' 401 -Who 'basic'
        Case 19 'Halls as a buyer' 'role in the token changed to Admin by hand' 'GET' '/api/halls' 401 -Who 'forged'
        Case 20 'Unknown hall' 'negative id' 'GET' '/api/halls/-1' 404 -Who 'admin'
        Case 20 'Unknown hall' 'id doesn''t fit in an int' 'GET' '/api/halls/2147483648' 404 -Who 'admin'

        # ---- 3. Admin: events ----
        Case 21 'Create an event in the new hall, 30 days from now' 'start is a word' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -StartsAt '"tomorrow"')
        Case 21 'Create an event in the new hall, 30 days from now' '30 February' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -StartsAt '"2027-02-30T19:00:00Z"')
        Case 21 'Create an event in the new hall, 30 days from now' 'start in the past' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -StartsAt '"2001-01-01T19:00:00Z"')
        Case 21 'Create an event in the new hall, 30 days from now' 'start at the end of the calendar' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -StartsAt '"9999-12-31T23:59:59Z"')
        Case 21 'Create an event in the new hall, 30 days from now' 'price with a comma' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -Price '"12,50 €"')
        Case 21 'Create an event in the new hall, 30 days from now' 'negative price' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -Price '-1')
        Case 21 'Create an event in the new hall, 30 days from now' 'price doesn''t fit in a decimal' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -Price '1e40')
        Case 21 'Create an event in the new hall, 30 days from now' 'price with 3 decimals' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -Price '1.005')
        Case 21 'Create an event in the new hall, 30 days from now' 'picture is a script' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -ImageUrl '"javascript:alert(1)"')
        Case 21 'Create an event in the new hall, 30 days from now' 'hall doesn''t exist' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -HallId '-5')
        Case 21 'Create an event in the new hall, 30 days from now' 'name is not valid text' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -Name '"\ud800"')
        Case 22 'Change the event (price 14.00)' 'price is a word' 'PUT' '/api/events/$event' 400 -Who 'admin' -Body (EventBody -Price '"free"')
        Case 22 'Change the event (price 14.00)' 'start at the end of the calendar' 'PUT' '/api/events/$event' 400 -Who 'admin' -Body (EventBody -StartsAt '"9999-12-31T23:59:59Z"')
        Case 22 'Change the event (price 14.00)' 'description is too long' 'PUT' '/api/events/$event' 400 -Who 'admin' -Body (EventBody -Description ('"' + $longText + '"'))
        Case 23 'Create an event without a token' 'start is a word' 'POST' '/api/events' 401 -Body (EventBody -StartsAt '"tomorrow"')
        Case 24 'Create an event as a buyer' 'JSON is cut off' 'POST' '/api/events' 403 -Who 'buyer' -Body '{ "name": '
        Case 25 'Change an unknown event' 'id is a word' 'PUT' '/api/events/abc' 404 -Who 'admin' -Body (EventBody)
        Case 25 'Change an unknown event' 'price is a word' 'PUT' '/api/events/999999' 400 -Who 'admin' -Body (EventBody -Price '"free"')

        # ---- 4. Anyone: browse events and seats ----
        Case 26 'All events (no token needed)' 'address is misspelled' 'GET' '/api/eventz' 404
        Case 26 'All events (no token needed)' 'method doesn''t exist there' 'PATCH' '/api/events' 405
        Case 27 'One event' 'id is a word' 'GET' '/api/events/abc' 404
        Case 28 'Seat map, anonymous: every seat Free' 'id is a word' 'GET' '/api/events/abc/seats' 404
        Case 29 'Unknown event' 'negative id' 'GET' '/api/events/-1' 404
        Case 29 'Unknown event' 'id doesn''t fit in an int' 'GET' '/api/events/2147483648' 404
        Case 30 'Seat map of an unknown event' 'id is a fraction' 'GET' '/api/events/1.5/seats' 404

        # ---- 5. Buyer: reserve a seat ----
        Case 31 'Buyer holds seat A (row 1, seat 1)' 'seat is a word' 'POST' '/api/events/$event/reservations' 400 -Who 'buyer' -Body '{ "seatId": "A1" }'
        Case 31 'Buyer holds seat A (row 1, seat 1)' 'seat is null' 'POST' '/api/events/$event/reservations' 400 -Who 'buyer' -Body '{ "seatId": null }'
        Case 31 'Buyer holds seat A (row 1, seat 1)' 'seat of another hall' 'POST' '/api/events/$event/reservations' 400 -Who 'buyer' -Body '{ "seatId": $otherHallSeat }'
        Case 31 'Buyer holds seat A (row 1, seat 1)' 'the token''s user no longer exists' 'POST' '/api/events/$event/reservations' 403 -Who 'ghost' -Body '{ "seatId": $seat4 }'
        Case 32 'Seat map as the buyer: seat A is Mine' 'id is a space' 'GET' '/api/events/%20/seats' 404 -Who 'buyer'
        Case 33 'Seat map as the second buyer: seat A is Reserved' 'id is 0' 'GET' '/api/events/0/seats' 404 -Who 'buyer2'
        Case 34 'Buyer''s active holds' 'token is not a JWT' 'GET' '/api/reservations/my' 401 -Who 'garbage'
        Case 35 'Second buyer tries the same seat' 'seat is a list' 'POST' '/api/events/$event/reservations' 400 -Who 'buyer2' -Body '{ "seatId": [$seat1] }'
        Case 36 'Reserve without a token' 'seat is a word' 'POST' '/api/events/$event/reservations' 401 -Body '{ "seatId": "A1" }'
        Case 37 'Reserve as an admin' 'seat is a word' 'POST' '/api/events/$event/reservations' 403 -Who 'admin' -Body '{ "seatId": "A1" }'
        Case 38 'Reserve in an unknown event' 'event id is a word' 'POST' '/api/events/abc/reservations' 404 -Who 'buyer' -Body '{ "seatId": $seat4 }'
        Case 39 'Reserve an unknown seat' 'negative seat' 'POST' '/api/events/$event/reservations' 404 -Who 'buyer' -Body '{ "seatId": -1 }'
        Case 39 'Reserve an unknown seat' 'seat doesn''t fit in an int' 'POST' '/api/events/$event/reservations' 400 -Who 'buyer' -Body '{ "seatId": 2147483648 }'
        Case 40 'My holds as an admin' 'role in the token changed by hand' 'GET' '/api/reservations/my' 401 -Who 'forged'

        # ---- 6. Buyer: cancel a hold ----
        Case 41 'Buyer holds seat B (row 1, seat 2)' 'JSON is cut off' 'POST' '/api/events/$event/reservations' 400 -Who 'buyer' -Body '{ "seatId": '
        Case 42 'Second buyer tries to cancel the buyer''s hold' 'id is a word' 'DELETE' '/api/reservations/abc' 404 -Who 'buyer2'
        Case 43 'Buyer cancels seat B' 'negative id' 'DELETE' '/api/reservations/-1' 404 -Who 'buyer'
        Case 44 'Cancel it again' 'id is 0' 'DELETE' '/api/reservations/0' 404 -Who 'buyer'
        Case 45 'Cancel without a token' 'negative id' 'DELETE' '/api/reservations/-1' 401

        # ---- 7. Buyer: buy seat A ----
        Case 46 'Second buyer tries to buy the buyer''s hold' 'negative id' 'POST' '/api/reservations/-1/purchase' 404 -Who 'buyer2'
        Case 47 'Buyer buys seat A: the hold becomes a ticket' 'id is a word' 'POST' '/api/reservations/abc/purchase' 404 -Who 'buyer'
        Case 47 'Buyer buys seat A: the hold becomes a ticket' 'the token''s user no longer exists' 'POST' '/api/reservations/$hold/purchase' 403 -Who 'ghost'
        Case 48 'Buy the same hold again' 'id is 0' 'POST' '/api/reservations/0/purchase' 404 -Who 'buyer'
        Case 49 'Second buyer tries the sold seat' 'seat is a fraction' 'POST' '/api/events/$event/reservations' 400 -Who 'buyer2' -Body '{ "seatId": 1.5 }'
        Case 50 'Buy without a token' 'negative id' 'POST' '/api/reservations/-1/purchase' 401
        Case 51 'Buy an unknown hold' 'id doesn''t fit in an int' 'POST' '/api/reservations/2147483648/purchase' 404 -Who 'buyer'

        # ---- 8. Tickets ----
        Case 52 'Buyer''s tickets' 'token is not a JWT' 'GET' '/api/tickets/my' 401 -Who 'garbage'
        Case 53 'My tickets without a token' 'Basic instead of Bearer' 'GET' '/api/tickets/my' 401 -Who 'basic'
        Case 54 'My tickets as a controller' 'role in the token changed by hand' 'GET' '/api/tickets/my' 401 -Who 'forged'
        Case 55 'QR code, as the ticket''s owner' 'code is HTML' 'GET' '/api/tickets/%3Cscript%3E/qr' 404 -Who 'buyer'
        Case 55 'QR code, as the ticket''s owner' 'code is 5000 characters' 'GET' ('/api/tickets/' + $longText + '/qr') 404 -Who 'buyer'
        Case 56 'QR code, as an admin' 'SQL in the code' 'GET' '/api/tickets/''%20OR%20''1''=''1/qr' 404 -Who 'admin'
        Case 57 'QR code of someone else''s ticket' 'code is a space' 'GET' '/api/tickets/%20/qr' 400 -Who 'buyer2'
        Case 58 'QR code without a token' 'code is HTML' 'GET' '/api/tickets/%3Cscript%3E/qr' 401
        Case 59 'QR code of an unknown ticket' 'code is an emoji' 'GET' '/api/tickets/%F0%9F%90%88/qr' 404 -Who 'admin'
        Case 59 'QR code of an unknown ticket' 'code has a NUL character' 'GET' '/api/tickets/A%00B/qr' 400 -Who 'admin'
        Case 60 'E-mail the ticket to its owner again (smtp4dev must be running, see README "E-post")' 'one character too many' 'POST' '/api/tickets/$ticketX/email' 404 -Who 'buyer'
        Case 61 'E-mail the same ticket again right away' 'SQL in the code' 'POST' '/api/tickets/''%20OR%20''1''=''1/email' 404 -Who 'buyer'
        Case 62 'E-mail someone else''s ticket' 'code is a space' 'POST' '/api/tickets/%20/email' 400 -Who 'buyer2'
        Case 63 'E-mail an unknown ticket' 'code is an emoji' 'POST' '/api/tickets/%F0%9F%90%88/email' 404 -Who 'buyer'
        Case 64 'E-mail a ticket as a controller' 'code is HTML' 'POST' '/api/tickets/%3Cscript%3E/email' 403 -Who 'controller'
        Case 65 'Check-in as a buyer' 'code is HTML' 'POST' '/api/tickets/%3Cscript%3E/check-in' 403 -Who 'buyer'
        Case 66 'Check-in without a token' 'code is HTML' 'POST' '/api/tickets/%3Cscript%3E/check-in' 401
        Case 67 'Controller checks in seat A, whose event is 30 days away' 'one character too many' 'POST' '/api/tickets/$ticketX/check-in' 404 -Who 'controller'
        Case 68 'Check-in of an unknown ticket' 'SQL in the code' 'POST' '/api/tickets/''%20OR%20''1''=''1/check-in' 404 -Who 'controller'
        Case 69 'Check-in after the entry window (start + 3 h) has closed' 'placeholder instead of a code' 'POST' '/api/tickets/PASTE_EXPIRED_CODE/check-in' 404 -Who 'controller'
        Case 70 'Today''s event: starts in 30 minutes, in the same hall' 'start in Estonian date format' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -StartsAt '"30.11.2030 19:00"')
        Case 71 'Buyer holds a seat at today''s event' 'seat is true' 'POST' '/api/events/$today/reservations' 400 -Who 'buyer' -Body '{ "seatId": true }'
        Case 72 'Buyer buys it' 'negative id' 'POST' '/api/reservations/-1/purchase' 404 -Who 'buyer'
        Case 73 'Controller checks today''s ticket in (on time: the doors opened 60 min before the start)' 'code is a space' 'POST' '/api/tickets/%20/check-in' 400 -Who 'controller'
        Case 74 'Check the same ticket in again' 'used code with a character too many' 'POST' '/api/tickets/$usedTicketX/check-in' 404 -Who 'controller'
        Case 75 'Later today: an event in 3 hours, so the doors (60 min before) open in 2 hours' 'start is a number' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -StartsAt '1893456000')
        Case 76 'Buyer holds a seat at the later event' 'body is empty' 'POST' '/api/events/$event/reservations' 400 -Who 'buyer' -Body ''
        Case 77 'Buyer buys it' 'id is a word' 'POST' '/api/reservations/abc/purchase' 404 -Who 'buyer'
        Case 78 'Controller checks it in before the doors open' 'code is 5000 characters' 'POST' ('/api/tickets/' + $longText + '/check-in') 404 -Who 'controller'

        # ---- 9. Expired hold ----
        Case 79 'Buyer holds seat C (row 1, seat 3)' 'sent as a form' 'POST' '/api/events/$event/reservations' 415 -Who 'buyer' -Body 'seatId=$seat4' -ContentType 'application/x-www-form-urlencoded'
        Case 80 'Wait until the hold has expired, then buy it' 'id is a fraction' 'POST' '/api/reservations/$hold.5/purchase' 404 -Who 'buyer'

        # ---- 10. Worker ----
        Case 81 'Release expired holds as the service user (seat C is in the list)' 'GET instead of POST' 'GET' '/api/reservations/release-expired' 404 -Who 'service'
        Case 82 'Release as a buyer' 'role in the token changed by hand' 'POST' '/api/reservations/release-expired' 401 -Who 'forged'
        Case 83 'Release without a token' 'token is not a JWT' 'POST' '/api/reservations/release-expired' 401 -Who 'garbage'

        # ---- 11. Admin: stats ----
        Case 84 'Stats of the event (1 sold, 14.00 revenue)' 'id is a word' 'GET' '/api/events/abc/stats' 404 -Who 'admin'
        Case 85 'Stats of the event as a controller (for the counters on the check-in page)' 'negative id' 'GET' '/api/events/-1/stats' 404 -Who 'controller'
        Case 86 'Stats of the event as a buyer' 'negative id' 'GET' '/api/events/-1/stats' 403 -Who 'buyer'
        Case 87 'Stats of all events' 'address is misspelled' 'GET' '/api/events/statz' 404 -Who 'admin'
        Case 88 'Stats as a buyer' 'role in the token changed to Admin by hand' 'GET' '/api/events/stats' 401 -Who 'forged'
        Case 89 'Stats of all events as a controller' 'token has expired' 'GET' '/api/events/stats' 401 -Who 'expired'
        Case 90 'Stats without a token' 'Basic instead of Bearer' 'GET' '/api/events/stats' 401 -Who 'basic'
        Case 91 'Stats of an unknown event' 'id doesn''t fit in an int' 'GET' '/api/events/2147483648/stats' 404 -Who 'admin'

        # ---- 12. Admin: cancel an event ----
        Case 92 'Create an event to cancel, 45 days from now' 'name is only spaces' 'POST' '/api/events' 400 -Who 'admin' -Body (EventBody -Name '"   "')
        Case 93 'Buyer holds a seat at it' 'seat is an object' 'POST' '/api/events/$cancelled/reservations' 400 -Who 'buyer' -Body '{ "seatId": {} }'
        Case 94 'Buyer buys it' 'id is 0' 'POST' '/api/reservations/0/purchase' 404 -Who 'buyer'
        Case 95 'Second buyer holds another seat (the cancel deletes it and sends SeatReleased)' 'seat is a word' 'POST' '/api/events/$cancelled/reservations' 400 -Who 'buyer2' -Body '{ "seatId": "A2" }'
        Case 96 'Cancel as a buyer' 'negative id' 'POST' '/api/events/-1/cancel' 403 -Who 'buyer'
        Case 97 'Cancel it' 'id is a word' 'POST' '/api/events/abc/cancel' 404 -Who 'admin'
        Case 98 'Cancel it again' 'id is 0' 'POST' '/api/events/0/cancel' 404 -Who 'admin'
        Case 99 'Cancel an unknown event' 'id doesn''t fit in an int' 'POST' '/api/events/2147483648/cancel' 404 -Who 'admin'
        Case 100 'The event now says it''s cancelled' 'id with a letter at the end' 'GET' '/api/events/$cancelledx' 404
        Case 101 'The buyer''s ticket is refunded' 'token has expired' 'GET' '/api/tickets/my' 401 -Who 'expired'
        Case 102 'Hold a seat at the cancelled event' 'seat doesn''t fit in an int' 'POST' '/api/events/$cancelled/reservations' 400 -Who 'buyer2' -Body '{ "seatId": 2147483648 }'
        Case 103 'Check in a ticket of the cancelled event' 'one character too many' 'POST' '/api/tickets/$refundedTicketX/check-in' 404 -Who 'controller'
        Case 104 'E-mail a ticket of the cancelled event again' 'one character too many' 'POST' '/api/tickets/$refundedTicketX/email' 404 -Who 'buyer'
        Case 105 'Change the cancelled event' 'body is a list' 'PUT' '/api/events/$cancelled' 400 -Who 'admin' -Body '[]'
        Case 106 'Its stats: refunded, no revenue' 'id with a letter at the end' 'GET' '/api/events/$cancelledx/stats' 404 -Who 'admin'

        # ---- 13. Admin: delete ----
        Case 107 'Delete the event that has a sold ticket' 'negative id' 'DELETE' '/api/events/-1' 404 -Who 'admin'
        Case 108 'Delete the hall that has an event' 'id is a word' 'DELETE' '/api/halls/abc' 404 -Who 'admin'
        Case 109 'Create an event to delete' 'name is missing' 'POST' '/api/events' 400 -Who 'admin' -Body '{ "description": "", "startsAt": "$in30days", "hallId": $hall, "price": 5 }'
        Case 110 'Delete it as a buyer' 'role in the token changed to Admin by hand' 'DELETE' '/api/events/$throwaway' 401 -Who 'forged'
        Case 111 'Delete it' 'id with a letter at the end' 'DELETE' '/api/events/$throwawayx' 404 -Who 'admin'
        Case 112 'Delete it again' 'id is 0' 'DELETE' '/api/events/0' 404 -Who 'admin'
        Case 113 'Create an empty hall to delete' 'negative rows' 'POST' '/api/halls' 400 -Who 'admin' -Body (HallBody -Rows '-1')
        Case 114 'Delete it' 'id doesn''t fit in an int' 'DELETE' '/api/halls/2147483648' 404 -Who 'admin'
        Case 115 'Delete an unknown hall' 'negative id' 'DELETE' '/api/halls/-1' 404 -Who 'admin'
    )

    $covered = $cases | ForEach-Object { "$($_.Number). $($_.Request)" } | Select-Object -Unique
}

Describe 'Piletimyyk.Api.http with invalid data' {
    BeforeAll {
        $root = Split-Path $PSScriptRoot
        $jwtKey = 'only-for-the-automated-tests-0123456789'

        # ---- Start the API: own build folder (works while the API is running), port and database ----

        $build = dotnet build "$root/Piletimyyk.Api" -o "$TestDrive/api" -v q 2>&1
        if ($LASTEXITCODE -ne 0) { throw "The API doesn't build:`n$($build -join "`n")" }

        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
        $listener.Start()
        $baseUrl = "http://127.0.0.1:$($listener.LocalEndpoint.Port)"
        $listener.Stop()

        # Not Development: that would load user-secrets and the smtp4dev settings.
        $api = Start-Process dotnet -PassThru -NoNewWindow -RedirectStandardOutput "$TestDrive/api.log" -ArgumentList @(
            "`"$TestDrive/api/Piletimyyk.Api.dll`"", '--environment', 'Testing', '--urls', $baseUrl
            '--contentRoot', "`"$root/Piletimyyk.Api`"", '--Database:Provider', 'Sqlite'
            "`"--ConnectionStrings:Default=Data Source=$TestDrive/test.db;Pooling=False`""
            '--Jwt:Key', $jwtKey, '--Email:Enabled', 'false'
        )

        # HttpClient, not Invoke-WebRequest: it sends an empty or broken body exactly as given.
        $client = [System.Net.Http.HttpClient]::new()

        function Send($Method, $Path, $Who, $Body, $ContentType = 'application/json') {
            $request = [System.Net.Http.HttpRequestMessage]::new($Method, "$baseUrl$Path")
            if ($Who -eq 'basic') { $request.Headers.Add('Authorization', 'Basic YWRtaW46YWRtaW4=') }
            elseif ($Who) { $request.Headers.Add('Authorization', "Bearer $($tokens[$Who])") }
            if ($null -ne $Body) {
                $request.Content = [System.Net.Http.StringContent]::new($Body, [System.Text.Encoding]::UTF8, $ContentType)
            }
            $response = $client.Send($request)
            [pscustomobject]@{
                Status = [int]$response.StatusCode
                Type   = $response.Content.Headers.ContentType.MediaType
                Text   = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
            }
        }

        # A request of the setup, which must succeed. Returns the parsed JSON.
        function Invoke-Valid($Method, $Path, $Who, $Body) {
            $response = Send $Method $Path $Who ($Body ? ($Body | ConvertTo-Json) : $null)
            if ($response.Status -ge 300) { throw "Setup: $Method $Path gave $($response.Status). $($response.Text)" }
            $response.Text | ConvertFrom-Json
        }

        $deadline = (Get-Date).AddSeconds(60)
        while ($true) {
            try { $null = Send GET '/api/events'; break }
            catch {
                if ($api.HasExited -or (Get-Date) -gt $deadline) { throw "The API didn't start:`n$(Get-Content "$TestDrive/api.log" -Raw)" }
                Start-Sleep -Milliseconds 200
            }
        }

        # ---- Tokens ----

        $tokens = @{}
        # The users of DbSeeder.
        $logins = @{
            admin      = @{ email = 'admin@sitsmart.ee'; password = 'Admin123!' }
            buyer      = @{ email = 'buyer@sitsmart.ee'; password = 'Buyer123!' }
            buyer2     = @{ email = 'buyer2@sitsmart.ee'; password = 'Buyer123!' }
            controller = @{ email = 'control@sitsmart.ee'; password = 'Control123!' }
            service    = @{ email = 'service@sitsmart.ee'; password = 'Service123!' }
        }
        foreach ($who in $logins.Keys) {
            $tokens[$who] = (Invoke-Valid POST '/api/auth/login' $null $logins[$who]).token
        }

        function ConvertTo-Base64Url([byte[]]$Bytes) { [Convert]::ToBase64String($Bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_') }

        # A token with a valid signature.
        function New-Token($UserId, $Role, $ExpiresInMinutes) {
            $claims = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'
            $roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'
            $payload = @{
                $claims = "$UserId"; $roleClaim = $Role; iss = 'SitSmart'; aud = 'SitSmart'
                exp = [DateTimeOffset]::UtcNow.AddMinutes($ExpiresInMinutes).ToUnixTimeSeconds()
            } | ConvertTo-Json -Compress
            $utf8 = [System.Text.Encoding]::UTF8
            $unsigned = "$(ConvertTo-Base64Url $utf8.GetBytes('{"alg":"HS256","typ":"JWT"}')).$(ConvertTo-Base64Url $utf8.GetBytes($payload))"
            $signature = [System.Security.Cryptography.HMACSHA256]::HashData($utf8.GetBytes($jwtKey), $utf8.GetBytes($unsigned))
            "$unsigned.$(ConvertTo-Base64Url $signature)"
        }

        $tokens.garbage = 'this-is-not-a-jwt'
        $tokens.expired = New-Token 1 'Admin' -60
        # The user was deleted since (e.g. sitsmart.db was recreated).
        $tokens.ghost = New-Token 987654 'Buyer' 60
        # Says Admin, but has the signature of the buyer's token.
        $tokens.forged = (New-Token 1 'Admin' 60) -replace '[^.]+$', $tokens.buyer.Split('.')[2]

        # ---- A hall, events, holds and tickets, made with valid requests ----

        $values = @{ in30days = [DateTime]::UtcNow.AddDays(30).ToString('o') }

        function New-Event($Name, $StartsAt, $HallId) {
            (Invoke-Valid POST '/api/events' admin @{
                name = $Name; description = ''; imageUrl = $null; startsAt = $StartsAt.ToString('o'); hallId = $HallId; price = 12.5
            }).id
        }
        function New-Hold($EventId, $SeatId) { (Invoke-Valid POST "/api/events/$EventId/reservations" buyer @{ seatId = $SeatId }).id }
        function Buy($EventId, $SeatId) { (Invoke-Valid POST "/api/reservations/$(New-Hold $EventId $SeatId)/purchase" buyer).code }

        $now = [DateTime]::UtcNow
        $values.hall = (Invoke-Valid POST '/api/halls' admin @{ name = 'Testisaal'; rows = 3; seatsPerRow = 4 }).id
        $otherHall = (Invoke-Valid POST '/api/halls' admin @{ name = 'Teine saal'; rows = 1; seatsPerRow = 1 }).id
        $values.event = New-Event 'Proovikontsert' $now.AddDays(30) $values.hall
        $values.today = New-Event 'Tänane' $now.AddMinutes(30) $values.hall
        $values.cancelled = New-Event 'Tühistatud' $now.AddDays(45) $values.hall
        $values.throwaway = New-Event 'Kustutatav' $now.AddDays(60) $values.hall
        $otherEvent = New-Event 'Teises saalis' $now.AddDays(30) $otherHall

        $seats = (Invoke-Valid GET "/api/events/$($values.event)/seats").seats.seatId
        $values.seat1 = $seats[1]
        $values.seat4 = $seats[4]
        $values.otherHallSeat = (Invoke-Valid GET "/api/events/$otherEvent/seats").seats[0].seatId

        $values.ticket = Buy $values.event $seats[0]
        $values.hold = New-Hold $values.event $seats[1]
        $values.usedTicket = Buy $values.today $seats[0]
        $null = Invoke-Valid POST "/api/tickets/$($values.usedTicket)/check-in" controller
        $values.refundedTicket = Buy $values.cancelled $seats[0]
        $null = Invoke-Valid POST "/api/events/$($values.cancelled)/cancel" admin

        # $event, $seat1 ... in a path or body; the longest name first, so $hall can't match part of another.
        function Expand-Values($Text) {
            if ($null -eq $Text) { return $null }
            foreach ($name in $values.Keys | Sort-Object Length -Descending) { $Text = $Text.Replace("`$$name", "$($values[$name])") }
            $Text
        }

        # Everything a request could change that the API shows, as text.
        function Get-ApiState {
            $tickets = foreach ($buyer in 'buyer', 'buyer2') {
                (Invoke-Valid GET '/api/tickets/my' $buyer) | ForEach-Object { "$($_.code) $($_.usedAt) $($_.refundedAt)" }
            }
            @(
                (Send GET '/api/halls' admin).Text, (Send GET '/api/events').Text, (Send GET '/api/events/stats' admin).Text
                (Send GET '/api/reservations/my' buyer).Text, (Send GET '/api/reservations/my' buyer2).Text
            ) + $tickets -join "`n"
        }
    }

    AfterAll {
        # Before Pester deletes TestDrive, which has the API's files and database.
        if ($api -and -not $api.HasExited) {
            $api.Kill()
            $api.WaitForExit()
        }
        if ($client) { $client.Dispose() }
    }

    It '<Number>. <Request>: <Problem>' -ForEach $cases {
        $before = Get-ApiState

        $response = Send $Method (Expand-Values $Path) $Who (Expand-Values $Body) $ContentType

        $response.Status | Should -Be $Expected -Because "the body was: $($response.Text)"
        if ($response.Text) { $response.Type | Should -Be 'application/problem+json' }
        Get-ApiState | Should -BeExactly $before
    }

    It 'has a case for every request in the .http file' -ForEach @{ Covered = $covered } {
        $number = 0
        # "### Title", but not the "### ===== section =====" lines.
        $requests = Get-Content "$PSScriptRoot/../Piletimyyk.Api/Piletimyyk.Api.http" |
            Where-Object { $_ -match '^### (?!=)(.+)$' } |
            ForEach-Object { $number++; "$number. $($Matches[1].Trim())" }

        $requests | Should -Not -BeNullOrEmpty
        $Covered | Should -BeExactly $requests
    }
}
