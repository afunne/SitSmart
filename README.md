<p align="center">
  <img src="client/public/img/Sitsmart_logo.png" alt="SitSmart" width="420">
</p>

<p align="center">
  <strong>Piletimüük reaalajas kohavalikuga</strong><br>
  <em>Ticket sales with live seat selection</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white" alt=".NET 10">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/EF_Core-10-512BD4?logo=dotnet&logoColor=white" alt="EF Core 10">
  <img src="https://img.shields.io/badge/JWT-000000?logo=jsonwebtokens&logoColor=white" alt="JWT">
  <img src="https://img.shields.io/badge/WebSocket-4B2465" alt="WebSocket">
</p>

<p align="center">
  <img src="client/public/img/stage/front_concert_480px.gif" alt="Kontserdilava pikslikunstis / Pixel-art concert stage" width="480">
</p>

<p align="center"><a href="#eesti">Eesti</a> | <a href="#english">English</a></p>

# Eesti

## <img src="https://api.iconify.design/lucide/list-tree.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Sisukord

- [Mis see on?](#mis-see-on)
- [Kohtade olekud](#kohtade-olekud)
- [Arhitektuur](#arhitektuur)
- [Tehnoloogiad](#tehnoloogiad)
- [Dokumentatsioon](#dokumentatsioon)
- [Nõuded](#nõuded)
- [Käivitamine](#käivitamine)
- [Testkasutajad](#testkasutajad)
- [API otspunktid](#api-otspunktid)
- [WebSocket](#websocket)
- [Testimine](#testimine)
- [Projekti struktuur](#projekti-struktuur)

## <img src="https://api.iconify.design/lucide/ticket.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Mis see on?

SitSmart on piletimüügi rakendus, kus ostja valib saaliplaanilt koha, hoiab seda 10 minutit[^et-hoid] ja
ostab pileti QR-koodiga. Saaliplaan uueneb reaalajas: kui keegi teine koha broneerib või ostab,
näed seda kohe, ilma lehte uuesti laadimata. Administraator haldab saale ja üritusi ning näeb
müügistatistikat, kontrolör laseb ukse peal piletid sisse. Taustal töötav Worker[^et-worker]
vabastab aegunud broneeringud.

## <img src="https://api.iconify.design/lucide/armchair.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Kohtade olekud

<table>
  <tr>
    <td align="center"><img src="client/public/img/seats/seat_red_free.gif" alt="" width="48"><br>Vaba</td>
    <td align="center"><img src="client/public/img/seats/seat_red_mine.gif" alt="" width="48"><br>Sinu valik</td>
    <td align="center"><img src="client/public/img/seats/seat_red_reserved.gif" alt="" width="48"><br>Broneeritud (10 min)</td>
    <td align="center"><img src="client/public/img/seats/seat_red_sold_white.gif" alt="" width="48"><br>Müüdud</td>
  </tr>
</table>

Igal müüdud kohal istub kass, kokku on kuus eri kassi.[^et-kass]

## <img src="https://api.iconify.design/lucide/network.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Arhitektuur

```mermaid
flowchart LR
    B["Brauser<br/>React"]
    A["API<br/>ASP.NET Core"]
    D[("SQLite")]
    W["Worker<br/>.NET Worker Service"]

    B <-->|"REST /api (JWT)"| A
    B <-->|"WebSocket /ws/seats"| A
    A -.->|"SeatReserved / SeatReleased / SeatSold"| B
    A <-->|"EF Core"| D
    W -->|"POST release-expired<br/>iga minut, Service JWT"| A
```

- **Kontrollerid on õhukesed:** nad kutsuvad teenust ja teisendavad `ServiceResult`-i
  HTTP-vastuseks (404, 400, 409, 403 koos `ProblemDetails`-iga).
- **Äriloogika on teenustes** (`ReservationService`, `PurchaseService`, `CheckInService` jt):
  kontrollid, hinnad, broneeringu aegumine ja topeltmüügi püüdmine unikaalse indeksi kaudu.
- **Teenused teavitavad pärast salvestamist:** kohtade muutus läheb `SeatNotifier`-i kaudu
  WebSocketi gruppi alles siis, kui andmebaas on muudatuse vastu võtnud.

## <img src="https://api.iconify.design/lucide/layers.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Tehnoloogiad

<table>
  <tr>
    <th align="left">Backend</th>
    <td>
      <img src="https://img.shields.io/badge/ASP.NET_Core_10-512BD4?logo=dotnet&logoColor=white" alt="ASP.NET Core 10">
      <img src="https://img.shields.io/badge/JWT-000000?logo=jsonwebtokens&logoColor=white" alt="JWT">
    </td>
  </tr>
  <tr>
    <th align="left">Frontend</th>
    <td>
      <img src="https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=black" alt="React 19">
      <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
      <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white" alt="Vite">
      <img src="https://img.shields.io/badge/Radix_Themes-000000?logo=radixui&logoColor=white" alt="Radix Themes">
      <img src="https://img.shields.io/badge/Recharts-22B5BF" alt="Recharts">
    </td>
  </tr>
  <tr>
    <th align="left">Andmebaas</th>
    <td>
      <img src="https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white" alt="SQLite"> vaikimisi,
      <img src="https://img.shields.io/badge/MariaDB-003545?logo=mariadb&logoColor=white" alt="MariaDB"> serveris
      (<a href="#andmebaas-serveris">Andmebaas serveris</a>)<br>
      <img src="https://img.shields.io/badge/EF_Core_10-512BD4?logo=dotnet&logoColor=white" alt="EF Core 10"> migratsioonidega
    </td>
  </tr>
  <tr>
    <th align="left">Reaalaeg</th>
    <td>
      <img src="https://img.shields.io/badge/WebSocket-4B2465" alt="WebSocket"> <code>/ws/seats</code>, grupid ürituse kaupa
    </td>
  </tr>
  <tr>
    <th align="left">Taustatöö</th>
    <td>
      <img src="https://img.shields.io/badge/.NET_Worker_Service-512BD4?logo=dotnet&logoColor=white" alt=".NET Worker Service">
    </td>
  </tr>
</table>

## <img src="https://api.iconify.design/lucide/book-open.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Dokumentatsioon

- [Disainijuhend](docs/design.md): värvid, kirjad, pikslikunst, komponendid ja reeglid

<p>
  <a href="https://github.com/afunne/SitSmart/raw/main/docs/design/SitSmart-UI.psd"><img src="https://img.shields.io/badge/Lae_alla_disainifail_(PSD,_16_MB)-E0457B?logo=adobephotoshop&logoColor=white" alt="Lae alla disainifail (PSD, 16 MB)"></a>
</p>

## <img src="https://api.iconify.design/lucide/list-checks.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Nõuded

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org/) LTS
- [PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/installing-powershell) ja [Pester](https://pester.dev/) 5 või uuem (`tests/*.Tests.ps1` jaoks):
  `Install-Module Pester -MinimumVersion 5.0.0 -Scope CurrentUser -Force -SkipPublisherCheck`

## <img src="https://api.iconify.design/lucide/terminal.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Käivitamine

1. **Klooni repo:**

   ```bash
   git clone https://github.com/afunne/SitSmart.git
   cd SitSmart
   ```

2. **Käivita API.** Ühe korra määra vähemalt 32 märgi pikkune JWT-võti:

   ```bash
   cd Piletimyyk.Api
   dotnet user-secrets set "Jwt:Key" "<vähemalt 32 märki>"
   dotnet run --launch-profile http
   ```

   API töötab aadressil http://localhost:5237 ja Swagger aadressil http://localhost:5237/swagger
   (arenduskeskkonnas). Esimesel käivitamisel luuakse andmebaas ja lisatakse näidisandmed: saal,
   neli saali, üritused müüdud kohtadega (sh üks täna ja üks homme) ja [testkasutajad](#testkasutajad).

3. **Käivita Worker** teises terminalis, repo juurkaustast. Ühe korra määra Service-kasutaja parool:

   ```bash
   cd Piletimyyk.Worker
   dotnet user-secrets set "Worker:Password" "Service123!"
   dotnet run
   ```

4. **Käivita frontend** kolmandas terminalis, repo juurkaustast:

   ```bash
   cd client
   npm install
   npm run dev
   ```

   Ava http://localhost:5173. Vite suunab `/api` ja `/ws` päringud API-le edasi.

> [!TIP]
> Käivita API enne Workerit. Muidu logib Worker esimesel katsel vea ja proovib alles minuti pärast
> uuesti.

**Tootmisversioon:** `npm run build` kaustas `client` ehitab frontendi kausta
`Piletimyyk.Api/wwwroot`. Siis serveerib API kogu rakendust aadressil http://localhost:5237.

**Visual Studio:** lahenduse menüüst _Configure Startup Projects_ → _Multiple startup projects_ ja
pane nii `Piletimyyk.Api` kui ka `Piletimyyk.Worker` olekusse _Start_. Frontendi käivita ikka
`npm run dev`-iga.

### E-post

Pärast ostu saadab API piletid koos QR-koodiga e-postiga (taustal, nii et ost ei oota e-posti
järele ega ebaõnnestu selle pärast). Arenduses lähevad kõik kirjad testpostkasti
[smtp4dev](https://github.com/rnwood/smtp4dev), päris aadressidele midagi ei saadeta:

```bash
dotnet tool install -g Rnwood.Smtp4dev
smtp4dev --smtpport=2525
```

Kirjad on näha aadressil http://localhost:5000. Kui smtp4dev ei tööta, logib API vea ja ost
toimib ikka.

Seaded on `appsettings.json` jaotises `Email`: `Enabled` (vaikimisi `false`: kirju ei saadeta,
ainult logitakse), `Host`, `Port`, `UseSsl`, `User`, `From` ja `SiteUrl` (saidi aadress logo
jaoks). `appsettings.Development.json` suunab kirjad smtp4dev-i (`localhost:2525`, ilma TLS-ita).
Parool ei ole kunagi seadete failis:

```bash
dotnet user-secrets set "Email:Password" "<parool>"
```

Serveris annab sama seaded keskkonnamuutujatena, nt `Email__Enabled=true Email__Host=...
Email__Password=...`. Gmaili puhul on vaja **rakenduse parooli** (Google'i konto → Turvalisus →
App passwords, kaheastmeline kinnitus peab olema sees): `smtp.gmail.com`, port `587`, `User` ja
`From` on Gmaili aadress.

### Andmebaas serveris

Vaikimisi kasutab API SQLite'i (fail `sitsmart.db`), arenduseks pole midagi vaja seada. Serveris
saab sama rakendust käitada MariaDB-ga (10.11 või uuem). Andmebaasi valib seade
`Database:Provider`: `Sqlite` (vaikimisi) või `MySql`.

1. **Loo andmebaas ja kasutaja** MariaDB-s:

   ```sql
   CREATE DATABASE sitsmart CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'sitsmart'@'localhost' IDENTIFIED BY '<parool>';
   GRANT ALL PRIVILEGES ON sitsmart.* TO 'sitsmart'@'localhost';
   ```

2. **Vali MariaDB ja anna ühendus.** `ConnectionStrings:MySql` on `appsettings.json`-is tühi:
   parool ei käi seadete faili. Kaustas `Piletimyyk.Api`:

   ```bash
   dotnet user-secrets set "Database:Provider" "MySql"
   dotnet user-secrets set "ConnectionStrings:MySql" "Server=localhost;Database=sitsmart;User=sitsmart;Password=<parool>"
   ```

   Serveris keskkonnamuutujatena: `Database__Provider=MySql` ja
   `ConnectionStrings__MySql="Server=...;Database=sitsmart;User=...;Password=..."`.

3. **Käivita API.** Nagu SQLite'iga, loob see käivitamisel tabelid (migratsioonid) ja tühja
   andmebaasi korral lisab näidisandmed.

> [!WARNING]
> Näidisandmete hulgas on [testkasutajad](#testkasutajad), kelle paroolid on siinsamas README-s.
> Avalikus serveris muuda nende paroolid kohe ära või kustuta kontod.

MariaDB migratsioonid on eraldi kaustas `Piletimyyk.Api/Data/Migrations/MySql` (SQLite'i omad
on `Piletimyyk.Api/Migrations`), sest kaks andmebaasi vajavad erinevat SQL-i. Mudeli muutmisel
lisa migratsioon mõlemale:

```bash
dotnet ef migrations add <Nimi> --context AppDbContext
dotnet ef migrations add <Nimi> --context MySqlAppDbContext --output-dir Data/Migrations/MySql
```

MariaDB migratsiooni loomiseks pole andmebaasi vaja: serveri versioon (10.11) on koodis kirjas.
Ajad salvestatakse mõlemas andmebaasis UTC-s.

## <img src="https://api.iconify.design/lucide/users.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Testkasutajad

| E-post                | Parool        | Roll                         |
| --------------------- | ------------- | ---------------------------- |
| `admin@sitsmart.ee`   | `Admin123!`   | Admin                        |
| `buyer@sitsmart.ee`   | `Buyer123!`   | Buyer, piletid kehtivad täna |
| `buyer2@sitsmart.ee`  | `Buyer123!`   | Buyer                        |
| `homme@sitsmart.ee`   | `Buyer123!`   | Buyer, pilet kehtib homme    |
| `control@sitsmart.ee` | `Control123!` | Controller                   |
| `service@sitsmart.ee` | `Service123!` | Service (ainult Workerile)   |

> [!TIP]
> **Sissepääsu demo:** `control@` skaneerib `buyer@` pileti üritusele „Stand-up: täna õhtul”
> → roheline **„Lubatud”**. `homme@` pilet → kollane **„Pilet kehtib alles …”** ja pilet jääb
> kasutamata. „Täna” ja „homme” pannakse paika andmebaasi loomisel: enne demot teisel päeval
> kustuta `sitsmart.db*` ja käivita API uuesti.

> [!WARNING]
> Need on ainult testkontod, mille `DbSeeder` loob arenduse andmebaasi. Ära kasuta neid paroole
> päris keskkonnas.

## <img src="https://api.iconify.design/lucide/route.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;API otspunktid

<details>
<summary>Kõik otspunktid (23)</summary>

| Meetod   | Tee                                  | Roll             | Mida teeb                                               |
| -------- | ------------------------------------ | ---------------- | ------------------------------------------------------- |
| `POST`   | `/api/auth/register`                 | kõik             | Uus ostja konto (alati Buyer), tagastab kohe JWT (409, kui e-post on kasutusel) |
| `POST`   | `/api/auth/login`                    | kõik             | Sisselogimine, tagastab JWT                             |
| `GET`    | `/api/auth/me`                       | sisse logitud    | Sisse logitud kasutaja e-post ja roll                   |
| `GET`    | `/api/halls`                         | Admin            | Kõik saalid                                             |
| `GET`    | `/api/halls/{id}`                    | Admin            | Üks saal                                                |
| `POST`   | `/api/halls`                         | Admin            | Uus saal, kohad luuakse ridade ja kohtade arvu järgi    |
| `PUT`    | `/api/halls/{id}`                    | Admin            | Saali ümbernimetamine                                   |
| `DELETE` | `/api/halls/{id}`                    | Admin            | Saali kustutamine (409, kui saalis on üritusi)          |
| `GET`    | `/api/events`                        | kõik             | Kõik üritused, eelseisvad enne                          |
| `GET`    | `/api/events/{id}`                   | kõik             | Üks üritus                                              |
| `GET`    | `/api/events/{id}/seats`             | kõik             | Saaliplaan; tokeniga on enda broneeringud olekus "Mine" |
| `POST`   | `/api/events`                        | Admin            | Uus üritus                                              |
| `PUT`    | `/api/events/{id}`                   | Admin            | Ürituse muutmine                                        |
| `DELETE` | `/api/events/{id}`                   | Admin            | Ürituse kustutamine (409, kui pileteid on müüdud)       |
| `POST`   | `/api/events/{id}/cancel`            | Admin            | Ürituse tühistamine: piletid tagastatakse, ostjad saavad e-kirja (409, kui juba tühistatud või alanud) |
| `POST`   | `/api/events/{eventId}/reservations` | Buyer            | Koha broneerimine (409, kui koht on võetud)             |
| `GET`    | `/api/reservations/my`               | Buyer            | Enda kehtivad broneeringud                              |
| `DELETE` | `/api/reservations/{id}`             | Buyer            | Enda broneeringu tühistamine                            |
| `POST`   | `/api/reservations/{id}/purchase`    | Buyer            | Ostmine: broneeringust saab pilet (409, kui aegunud)    |
| `POST`   | `/api/reservations/release-expired`  | Service          | Aegunud broneeringute vabastamine (Worker)              |
| `GET`    | `/api/events/{id}/stats`             | Admin            | Ühe ürituse statistika                                  |
| `GET`    | `/api/events/stats`                  | Admin            | Kõigi ürituste statistika                               |
| `GET`    | `/api/tickets/my`                    | Buyer            | Enda piletid                                            |
| `GET`    | `/api/tickets/{code}/qr`             | omanik või Admin | Pileti QR-kood (PNG)                                    |
| `POST`   | `/api/tickets/{code}/email`          | omanik (Buyer)   | Pilet uuesti e-postile (202; 429, kui saadeti alla minuti tagasi) |
| `POST`   | `/api/tickets/{code}/check-in`       | Controller       | Pileti märkimine kasutatuks (409, kui juba kasutatud; 422 väljaspool sissepääsuaega) |

</details>

## <img src="https://api.iconify.design/lucide/radio.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;WebSocket

Saaliplaan saab kohtade muutused WebSocketi kaudu. Ühenduda saab iga sisse logitud kasutaja; kuna
brauser ei saa WebSocketile päist lisada, käib JWT aadressi sees:

```
ws://localhost:5237/ws/seats?access_token=<JWT>
```

Ürituse jälgimiseks saada pärast ühendumist (korraga saab jälgida ühte üritust, `{"type":"leave"}`
lõpetab):

```json
{ "type": "join", "eventId": 1 }
```

Server lisab ühenduse gruppi `event-{eventId}` ja saadab sinna iga kohamuutuse. `type` on
`SeatReserved`, `SeatReleased` või `SeatSold`:

```json
{ "type": "SeatSold", "eventId": 1, "seatId": 5 }
```

## <img src="https://api.iconify.design/lucide/flask-conical.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Testimine

- **`Piletimyyk.Api/Piletimyyk.Api.http`:** kõik otspunktid kõigi rollidega, iga päringu juures
  oodatud vastuse kood. Käivita Visual Studios või VS Code'is REST Client laiendiga.
- **`Invoke-Pester ./tests/double-sale.Tests.ps1`** (PowerShell 7): kaks ostjat proovivad sama kohta korraga broneerida ja osta.
  Oodatud tulemus: üks õnnestub, teine saab 409. Test ostab päriselt ühe pileti.

Negatiivsed vastutestid saadavad vigaseid või vales vormingus andmeid ja õnnestuvad siis, kui rakendus
need tagasi lükkab:

- **`Invoke-Pester ./tests/http-negative.Tests.ps1`** (PowerShell 7): iga `Piletimyyk.Api.http` päringu kohta vähemalt üks vigane päring.
  Test käivitab API ise, ajutise andmebaasiga. Uus päring `.http` failis vajab selles testis ka `Case` rida.
- **`npm test`** (kaustas `client`): vormid, lehed ja API vastused vigaste andmetega.
- **`Invoke-Pester ./tests/double-sale-negative.Tests.ps1`** (PowerShell 7): `double-sale.Tests.ps1` vastutest. API peab töötama; midagi ei osteta.

## <img src="https://api.iconify.design/lucide/folder-tree.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Projekti struktuur

```text
SitSmart/
├── Piletimyyk.Api/       ASP.NET Core Web API: kontrollerid, teenused, EF Core, WebSocket
│   └── Piletimyyk.Api.http   kõik otspunktid kõigi rollidega
├── Piletimyyk.Worker/    taustateenus, mis vabastab aegunud broneeringud
├── client/               React + TypeScript + Vite
├── docs/                 disainijuhend
└── tests/                http-negative.Tests.ps1, double-sale.Tests.ps1, double-sale-negative.Tests.ps1
```

[^et-hoid]: Hoidmise aega saab muuta API seadega `Reservations:HoldMinutes` (vaikimisi 10).

[^et-worker]: Worker käib kord minutis, seda saab muuta seadega `Worker:IntervalSeconds`.

[^et-kass]: Kass valitakse koha rea ja numbri järgi, nii et sama koht näitab alati sama kassi.

# English

## <img src="https://api.iconify.design/lucide/list-tree.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Contents

- [What is it?](#what-is-it)
- [Seat states](#seat-states)
- [Architecture](#architecture)
- [Technologies](#technologies)
- [Documentation](#documentation)
- [Requirements](#requirements)
- [Running](#running)
- [Test users](#test-users)
- [API endpoints](#api-endpoints)
- [WebSocket](#websocket-1)
- [Testing](#testing)
- [Project structure](#project-structure)

## <img src="https://api.iconify.design/lucide/ticket.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;What is it?

SitSmart is a ticket sales app where buyers pick a seat on the hall map, hold it for 10 minutes[^en-hold]
and buy a ticket with a QR code. The seat map updates live: when someone else reserves or buys a
seat, you see it right away, without reloading the page. Admins manage halls and events and see
the sales statistics, and controllers check tickets in at the door. A background Worker[^en-worker]
releases expired holds.

## <img src="https://api.iconify.design/lucide/armchair.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Seat states

<table>
  <tr>
    <td align="center"><img src="client/public/img/seats/seat_red_free.gif" alt="" width="48"><br>Free</td>
    <td align="center"><img src="client/public/img/seats/seat_red_mine.gif" alt="" width="48"><br>Your pick</td>
    <td align="center"><img src="client/public/img/seats/seat_red_reserved.gif" alt="" width="48"><br>Reserved (10 min)</td>
    <td align="center"><img src="client/public/img/seats/seat_red_sold_white.gif" alt="" width="48"><br>Sold</td>
  </tr>
</table>

Every sold seat has a cat on it, six different cats in all.[^en-cats]

## <img src="https://api.iconify.design/lucide/network.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Architecture

```mermaid
flowchart LR
    B["Browser<br/>React"]
    A["API<br/>ASP.NET Core"]
    D[("SQLite")]
    W["Worker<br/>.NET Worker Service"]

    B <-->|"REST /api (JWT)"| A
    B <-->|"WebSocket /ws/seats"| A
    A -.->|"SeatReserved / SeatReleased / SeatSold"| B
    A <-->|"EF Core"| D
    W -->|"POST release-expired<br/>every minute, Service JWT"| A
```

- **Thin controllers:** they call a service and turn its `ServiceResult` into an HTTP response
  (404, 400, 409, 403 with `ProblemDetails`).
- **The business logic lives in the services** (`ReservationService`, `PurchaseService`,
  `CheckInService` and others): checks, prices, hold expiry, and catching double sales through a
  unique index.
- **Services notify after saving:** a seat change reaches the WebSocket group through
  `SeatNotifier` only once the database has accepted it.

## <img src="https://api.iconify.design/lucide/layers.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Technologies

<table>
  <tr>
    <th align="left">Backend</th>
    <td>
      <img src="https://img.shields.io/badge/ASP.NET_Core_10-512BD4?logo=dotnet&logoColor=white" alt="ASP.NET Core 10">
      <img src="https://img.shields.io/badge/JWT-000000?logo=jsonwebtokens&logoColor=white" alt="JWT">
    </td>
  </tr>
  <tr>
    <th align="left">Frontend</th>
    <td>
      <img src="https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=black" alt="React 19">
      <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
      <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white" alt="Vite">
      <img src="https://img.shields.io/badge/Radix_Themes-000000?logo=radixui&logoColor=white" alt="Radix Themes">
      <img src="https://img.shields.io/badge/Recharts-22B5BF" alt="Recharts">
    </td>
  </tr>
  <tr>
    <th align="left">Database</th>
    <td>
      <img src="https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white" alt="SQLite"> by default,
      <img src="https://img.shields.io/badge/MariaDB-003545?logo=mariadb&logoColor=white" alt="MariaDB"> on the server
      (<a href="#database-on-the-server">Database on the server</a>)<br>
      <img src="https://img.shields.io/badge/EF_Core_10-512BD4?logo=dotnet&logoColor=white" alt="EF Core 10"> with migrations
    </td>
  </tr>
  <tr>
    <th align="left">Real time</th>
    <td>
      <img src="https://img.shields.io/badge/WebSocket-4B2465" alt="WebSocket"> <code>/ws/seats</code>, one group per event
    </td>
  </tr>
  <tr>
    <th align="left">Background work</th>
    <td>
      <img src="https://img.shields.io/badge/.NET_Worker_Service-512BD4?logo=dotnet&logoColor=white" alt=".NET Worker Service">
    </td>
  </tr>
</table>

## <img src="https://api.iconify.design/lucide/book-open.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Documentation

- [Design guide](docs/design.md): colors, type, pixel art, components and rules

<p>
  <a href="https://github.com/afunne/SitSmart/raw/main/docs/design/SitSmart-UI.psd"><img src="https://img.shields.io/badge/Download_the_design_file_(PSD,_16_MB)-E0457B?logo=adobephotoshop&logoColor=white" alt="Download the design file (PSD, 16 MB)"></a>
</p>

## <img src="https://api.iconify.design/lucide/list-checks.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Requirements

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org/) LTS
- [PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/installing-powershell) and [Pester](https://pester.dev/) 5 or newer (for `tests/*.Tests.ps1`):
  `Install-Module Pester -MinimumVersion 5.0.0 -Scope CurrentUser -Force -SkipPublisherCheck`

## <img src="https://api.iconify.design/lucide/terminal.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Running

1. **Clone the repo:**

   ```bash
   git clone https://github.com/afunne/SitSmart.git
   cd SitSmart
   ```

2. **Start the API.** Once, set a JWT key of at least 32 characters:

   ```bash
   cd Piletimyyk.Api
   dotnet user-secrets set "Jwt:Key" "<at least 32 characters>"
   dotnet run --launch-profile http
   ```

   The API runs at http://localhost:5237, Swagger at http://localhost:5237/swagger (in the
   Development environment). On the first start it creates the database and adds sample data: a
   four halls, events with sold seats (one of them today, one tomorrow) and the [test users](#test-users).

3. **Start the Worker** in a second terminal, from the repo root. Once, set the Service user's
   password:

   ```bash
   cd Piletimyyk.Worker
   dotnet user-secrets set "Worker:Password" "Service123!"
   dotnet run
   ```

4. **Start the frontend** in a third terminal, from the repo root:

   ```bash
   cd client
   npm install
   npm run dev
   ```

   Open http://localhost:5173. Vite forwards `/api` and `/ws` requests to the API.

> [!TIP]
> Start the API before the Worker. Otherwise the Worker logs an error on its first try and only
> tries again a minute later.

**Production build:** `npm run build` in `client` builds the frontend into
`Piletimyyk.Api/wwwroot`. The API then serves the whole app at http://localhost:5237.

**Visual Studio:** in the solution's _Configure Startup Projects_, choose _Multiple startup
projects_ and set both `Piletimyyk.Api` and `Piletimyyk.Worker` to _Start_. Run the frontend with
`npm run dev` as before.

### E-mail

After a purchase the API e-mails the tickets with their QR codes (in the background, so a purchase
never waits for e-mail or fails because of it). In development every e-mail goes to the test
mailbox [smtp4dev](https://github.com/rnwood/smtp4dev) and nothing reaches real addresses:

```bash
dotnet tool install -g Rnwood.Smtp4dev
smtp4dev --smtpport=2525
```

The e-mails show up at http://localhost:5000. If smtp4dev isn't running, the API logs the error
and the purchase still works.

The settings are in the `Email` section of `appsettings.json`: `Enabled` (`false` by default:
nothing is sent, only logged), `Host`, `Port`, `UseSsl`, `User`, `From` and `SiteUrl` (the site's
address, for the logo). `appsettings.Development.json` points at smtp4dev (`localhost:2525`,
no TLS). The password is never in a settings file:

```bash
dotnet user-secrets set "Email:Password" "<password>"
```

On the server, give the same settings as environment variables, e.g. `Email__Enabled=true
Email__Host=... Email__Password=...`. Gmail needs an **app password** (Google account → Security →
App passwords, with 2-step verification on): `smtp.gmail.com`, port `587`, and your Gmail address
as both `User` and `From`.

### Database on the server

By default the API uses SQLite (the file `sitsmart.db`), so development needs no setup. On a server
the same app can run on MariaDB (10.11 or newer). The setting `Database:Provider` picks the
database: `Sqlite` (the default) or `MySql`.

1. **Create the database and a user** in MariaDB:

   ```sql
   CREATE DATABASE sitsmart CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'sitsmart'@'localhost' IDENTIFIED BY '<password>';
   GRANT ALL PRIVILEGES ON sitsmart.* TO 'sitsmart'@'localhost';
   ```

2. **Pick MariaDB and give the connection.** `ConnectionStrings:MySql` is empty in
   `appsettings.json`: the password doesn't go in a settings file. In the `Piletimyyk.Api` folder:

   ```bash
   dotnet user-secrets set "Database:Provider" "MySql"
   dotnet user-secrets set "ConnectionStrings:MySql" "Server=localhost;Database=sitsmart;User=sitsmart;Password=<password>"
   ```

   On the server, as environment variables: `Database__Provider=MySql` and
   `ConnectionStrings__MySql="Server=...;Database=sitsmart;User=...;Password=..."`.

3. **Start the API.** As with SQLite, it creates the tables (migrations) on start and adds the demo
   data to an empty database.

> [!WARNING]
> The demo data includes the [test users](#test-users), whose passwords are right here in this
> README. On a public server, change their passwords straight away or delete the accounts.

The MariaDB migrations are in their own folder, `Piletimyyk.Api/Data/Migrations/MySql` (the
SQLite ones are in `Piletimyyk.Api/Migrations`), because the two databases need different SQL.
When the model changes, add a migration for both:

```bash
dotnet ef migrations add <Name> --context AppDbContext
dotnet ef migrations add <Name> --context MySqlAppDbContext --output-dir Data/Migrations/MySql
```

Creating a MariaDB migration needs no database: the server version (10.11) is set in the code.
Times are stored in UTC in both databases.

## <img src="https://api.iconify.design/lucide/users.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Test users

| Email                 | Password      | Role                          |
| --------------------- | ------------- | ----------------------------- |
| `admin@sitsmart.ee`   | `Admin123!`   | Admin                         |
| `buyer@sitsmart.ee`   | `Buyer123!`   | Buyer, tickets valid today    |
| `buyer2@sitsmart.ee`  | `Buyer123!`   | Buyer                         |
| `homme@sitsmart.ee`   | `Buyer123!`   | Buyer, ticket valid tomorrow  |
| `control@sitsmart.ee` | `Control123!` | Controller                    |
| `service@sitsmart.ee` | `Service123!` | Service (only for the Worker) |

> [!TIP]
> **Check-in demo:** `control@` scans a `buyer@` ticket for "Stand-up: täna õhtul"
> → green **"Lubatud"**. A `homme@` ticket → amber **"Pilet kehtib alles …"** and the ticket stays
> unused. "Today" and "tomorrow" are fixed when the database is created: before a demo on another
> day, delete `sitsmart.db*` and start the API again.

> [!WARNING]
> These are test accounts only, created by `DbSeeder` in the development database. Don't use these
> passwords anywhere real.

## <img src="https://api.iconify.design/lucide/route.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;API endpoints

<details>
<summary>All endpoints (23)</summary>

| Method   | Path                                 | Role           | What it does                                                |
| -------- | ------------------------------------ | -------------- | ----------------------------------------------------------- |
| `POST`   | `/api/auth/register`                 | anyone         | New buyer account (always Buyer), returns a JWT right away (409 if the email is taken) |
| `POST`   | `/api/auth/login`                    | anyone         | Log in, returns a JWT                                       |
| `GET`    | `/api/auth/me`                       | logged in      | The logged-in user's email and role                         |
| `GET`    | `/api/halls`                         | Admin          | All halls                                                   |
| `GET`    | `/api/halls/{id}`                    | Admin          | One hall                                                    |
| `POST`   | `/api/halls`                         | Admin          | New hall; seats are created from the rows and seats per row |
| `PUT`    | `/api/halls/{id}`                    | Admin          | Rename a hall                                               |
| `DELETE` | `/api/halls/{id}`                    | Admin          | Delete a hall (409 if it has events)                        |
| `GET`    | `/api/events`                        | anyone         | All events, upcoming first                                  |
| `GET`    | `/api/events/{id}`                   | anyone         | One event                                                   |
| `GET`    | `/api/events/{id}/seats`             | anyone         | Seat map; with a token, your own holds show as "Mine"       |
| `POST`   | `/api/events`                        | Admin          | New event                                                   |
| `PUT`    | `/api/events/{id}`                   | Admin          | Change an event                                             |
| `DELETE` | `/api/events/{id}`                   | Admin          | Delete an event (409 if tickets are sold)                   |
| `POST`   | `/api/events/{id}/cancel`            | Admin          | Cancel an event: tickets are refunded, buyers get an e-mail (409 if already cancelled or started) |
| `POST`   | `/api/events/{eventId}/reservations` | Buyer          | Hold a seat (409 if the seat is taken)                      |
| `GET`    | `/api/reservations/my`               | Buyer          | Your active holds                                           |
| `DELETE` | `/api/reservations/{id}`             | Buyer          | Cancel one of your holds                                    |
| `POST`   | `/api/reservations/{id}/purchase`    | Buyer          | Buy: the hold becomes a ticket (409 if it has expired)      |
| `POST`   | `/api/reservations/release-expired`  | Service        | Release expired holds (the Worker)                          |
| `GET`    | `/api/events/{id}/stats`             | Admin          | One event's statistics                                      |
| `GET`    | `/api/events/stats`                  | Admin          | Statistics of all events                                    |
| `GET`    | `/api/tickets/my`                    | Buyer          | Your tickets                                                |
| `GET`    | `/api/tickets/{code}/qr`             | owner or Admin | The ticket's QR code (PNG)                                  |
| `POST`   | `/api/tickets/{code}/email`          | owner (Buyer)  | E-mail the ticket again (202; 429 if sent less than a minute ago) |
| `POST`   | `/api/tickets/{code}/check-in`       | Controller     | Mark the ticket as used (409 if it already was; 422 outside the entry window) |

</details>

## <img src="https://api.iconify.design/lucide/radio.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;WebSocket

The seat map gets seat changes over a WebSocket. Any logged-in user can connect; browsers can't add
headers to a WebSocket, so the JWT goes in the URL:

```
ws://localhost:5237/ws/seats?access_token=<JWT>
```

To watch an event, send this after connecting (one event at a time; `{"type":"leave"}` stops):

```json
{ "type": "join", "eventId": 1 }
```

The server adds the connection to the group `event-{eventId}` and sends every seat change there.
`type` is `SeatReserved`, `SeatReleased` or `SeatSold`:

```json
{ "type": "SeatSold", "eventId": 1, "seatId": 5 }
```

## <img src="https://api.iconify.design/lucide/flask-conical.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Testing

- **`Piletimyyk.Api/Piletimyyk.Api.http`:** every endpoint with every role, each request with the
  status code it should get. Run it in Visual Studio, or in VS Code with the REST Client extension.
- **`Invoke-Pester ./tests/double-sale.Tests.ps1`** (PowerShell 7): two buyers try to reserve and buy the same seat at the same
  moment. Expected: one succeeds, the other gets 409. The test really buys a ticket.

The negative counter-tests send invalid data or data in the wrong format, and pass when the app
rejects it:

- **`Invoke-Pester ./tests/http-negative.Tests.ps1`** (PowerShell 7): at least one bad request for every request in `Piletimyyk.Api.http`.
  It starts the API itself, with a temporary database. A new request in the `.http` file also needs a `Case` line in this test.
- **`npm test`** (in `client`): forms, pages and API answers with invalid data.
- **`Invoke-Pester ./tests/double-sale-negative.Tests.ps1`** (PowerShell 7): counter-test of `double-sale.Tests.ps1`. The API must be running; nothing is bought.

## <img src="https://api.iconify.design/lucide/folder-tree.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Project structure

```text
SitSmart/
├── Piletimyyk.Api/       ASP.NET Core Web API: controllers, services, EF Core, WebSocket
│   └── Piletimyyk.Api.http   every endpoint with every role
├── Piletimyyk.Worker/    background service that releases expired holds
├── client/               React + TypeScript + Vite
├── docs/                 design guide
└── tests/                http-negative.Tests.ps1, double-sale.Tests.ps1, double-sale-negative.Tests.ps1
```

[^en-hold]: The hold time is set with the API setting `Reservations:HoldMinutes` (10 by default).

[^en-worker]: The Worker runs once a minute; change it with `Worker:IntervalSeconds`.

[^en-cats]: The cat is picked from the seat's row and number, so the same seat always shows the same cat.

<p align="center">
  <img src="client/public/img/seats/seat_red_sold_ginger.gif" alt="" width="48"><br>
  Tehtud ja armastus :3 - Hussein Tahmazov, TECHNO 2026
</p>