<p align="center">
  <img src="../client/public/img/Sitsmart_logo.png" alt="SitSmart" width="320">
</p>

<p align="center">
  <strong>Disainijuhend</strong><br>
  <em>Style guide</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Radix_Themes-000000?logo=radixui&logoColor=white" alt="Radix Themes">
  <img src="https://img.shields.io/badge/Poppins-E0457B" alt="Poppins">
  <img src="https://img.shields.io/badge/Inter-4B2465" alt="Inter">
  <img src="https://img.shields.io/badge/Tabler_Icons-3.51-2A1638" alt="Tabler Icons 3.51">
  <img src="https://img.shields.io/badge/pikslikunst-Aseprite-7D929E?logo=aseprite&logoColor=white" alt="Aseprite">
</p>

<p align="center">
  <img src="../client/public/img/seats/seat_royal_free.gif" alt="" width="48">
  <img src="../client/public/img/seats/seat_red_free.gif" alt="" width="48">
  <img src="../client/public/img/seats/seat_red_mine.gif" alt="" width="48">
  <img src="../client/public/img/seats/seat_red_reserved.gif" alt="" width="48">
  <img src="../client/public/img/seats/seat_red_sold_ginger.gif" alt="" width="48">
  <img src="../client/public/img/seats/seat_red_sold_black.gif" alt="" width="48">
</p>

<p align="center"><a href="#eesti">Eesti</a> | <a href="#english">English</a></p>

# Eesti

## <img src="https://api.iconify.design/lucide/list-tree.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Sisukord

- [Põhimõte](#põhimõte)
- [Disainifail (PSD)](#disainifail-psd)
- [Värvid](#värvid)
- [Kohtade olekud](#kohtade-olekud)
- [Olekuvärvid](#olekuvärvid)
- [Kontrolöri tulemused](#kontrolöri-tulemused)
- [Piletite olekud](#piletite-olekud)
- [Saalitüübid](#saalitüübid)
- [Radixi teema](#radixi-teema)
- [Kirjad](#kirjad)
- [Pikslikunst](#pikslikunst)
- [Ikoonid ja fookus](#ikoonid-ja-fookus)
- [Komponendid](#komponendid)
- [Reeglid](#reeglid)

## <img src="https://api.iconify.design/lucide/sparkles.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Põhimõte

Tume teema: tumelilla põhi ja heledad rubiinpunased rõhud. Lavender Mist on ainult heledate
pindade jaoks (pileti vaade, printimine).

Frontend on React + [Radix Themes](https://www.radix-ui.com/themes). Meie värvid on failis
`client/src/styles/theme.css`, `client/src/styles/radix-overrides.css` seob need Radixiga.

## <img src="https://api.iconify.design/lucide/file-down.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Disainifail (PSD)

Kogu kasutajaliidese disain ühes Photoshopi failis: kõik ekraanid (arvuti ja mobiil) ühel lõuendil
(6690 × 4800 px), iga ekraan oma kaustas ja tekstid muudetavate tekstikihtidena. Avaneb Photoshopis
ja tasuta [Photopeas](https://www.photopea.com/).

<p>
  <a href="https://github.com/afunne/SitSmart/raw/main/docs/design/SitSmart-UI.psd"><img src="https://img.shields.io/badge/Lae_alla-SitSmart--UI.psd_(16_MB)-E0457B?logo=adobephotoshop&logoColor=white" alt="Lae alla SitSmart-UI.psd (16 MB)"></a>
</p>

## <img src="https://api.iconify.design/lucide/palette.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Värvid

| | Muutuja | Nimi | Hex | Kasutus |
|:-:|---|---|---|---|
| <img src="https://placehold.co/24x24/1C0F26/1C0F26/png" alt="" width="24"> | `--ink` | Ink Purple | `#1C0F26` | Lehe taust, tekst heledal taustal ja rubiinpunastel nuppudel |
| <img src="https://placehold.co/24x24/2A1638/2A1638/png" alt="" width="24"> | `--plum` | Deep Plum | `#2A1638` | Kaardid / pinnad |
| <img src="https://placehold.co/24x24/3A1F4E/3A1F4E/png" alt="" width="24"> | `--plum-raised` | Raised Plum | `#3A1F4E` | Hõljumise / valiku taust (kaardid, tabeliread) |
| <img src="https://placehold.co/24x24/4B2465/4B2465/png" alt="" width="24"> | `--royal` | Royal Purple | `#4B2465` | Päis, dekoratiivsed ääred |
| <img src="https://placehold.co/24x24/E0457B/E0457B/png" alt="" width="24"> | `--ruby` | Light Ruby | `#E0457B` | Põhinupud, valitud koht |
| <img src="https://placehold.co/24x24/F27A9F/F27A9F/png" alt="" width="24"> | `--rose` | Rose Ruby | `#F27A9F` | Hõljumine, fookusraam, lingid |
| <img src="https://placehold.co/24x24/F7F2FA/F7F2FA/png" alt="" width="24"> | `--mist` | Lavender Mist | `#F7F2FA` | Heledad pinnad (pilet, printimine) |
| <img src="https://placehold.co/24x24/FBF7FC/FBF7FC/png" alt="" width="24"> | `--off-white` | Off White | `#FBF7FC` | Tekst tumedal taustal |
| <img src="https://placehold.co/24x24/8E7AA8/8E7AA8/png" alt="" width="24"> | `--border-strong` | – | `#8E7AA8` | Sisendväljade ääred, äärisega nupud |

## <img src="https://api.iconify.design/lucide/armchair.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Kohtade olekud

<table>
  <tr>
    <th></th>
    <th>Vaba</th>
    <th>Sinu valik</th>
    <th>Broneeritud</th>
    <th>Müüdud</th>
  </tr>
  <tr>
    <th align="left">Tavakoht</th>
    <td align="center"><img src="../client/public/img/seats/seat_red_free.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_red_mine.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_red_reserved.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_red_sold_white.gif" alt="" width="48"></td>
  </tr>
  <tr>
    <th align="left">VIP (read A-B)</th>
    <td align="center"><img src="../client/public/img/seats/seat_royal_free.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_royal_mine.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_royal_reserved.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_royal_sold_white.gif" alt="" width="48"></td>
  </tr>
</table>

| | Olek | Hex | Kohanumbri tekst |
|:-:|---|---|---|
| <img src="https://placehold.co/24x24/4CC38A/4CC38A/png" alt="" width="24"> | Vaba | `#4CC38A` | Ink Purple |
| <img src="https://placehold.co/24x24/8E7AA8/8E7AA8/png" alt="" width="24"> | Broneeritud | `#8E7AA8` | Ink Purple |
| <img src="https://placehold.co/24x24/6E2340/6E2340/png" alt="" width="24"> | Müüdud | `#6E2340` | Off White + X-ikoon |
| <img src="https://placehold.co/24x24/E0457B/E0457B/png" alt="" width="24"> | Valitud | `#E0457B` | Ink Purple |

Igal müüdud kohal istub kass. Kasse on kuus:

<p>
  <img src="../client/public/img/seats/seat_red_sold_white.gif" alt="valge" width="48">
  <img src="../client/public/img/seats/seat_red_sold_black.gif" alt="must" width="48">
  <img src="../client/public/img/seats/seat_red_sold_ginger.gif" alt="punane" width="48">
  <img src="../client/public/img/seats/seat_red_sold_grey.gif" alt="hall" width="48">
  <img src="../client/public/img/seats/seat_red_sold_siamese.gif" alt="siiami" width="48">
  <img src="../client/public/img/seats/seat_red_sold_tabby.gif" alt="vöödiline" width="48">
</p>

> [!NOTE]
> Graafikutes on Müüdud `--seat-sold-chart` `#C8384F`: `#6E2340` on Deep Plumi peal liiga tume
> (1.56:1).

## <img src="https://api.iconify.design/lucide/circle-check.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Olekuvärvid

| | Olek | Hex | Radixi värv |
|:-:|---|---|---|
| <img src="https://placehold.co/24x24/4CC38A/4CC38A/png" alt="" width="24"> | Õnnestus | `#4CC38A` | `green` |
| <img src="https://placehold.co/24x24/F5B947/F5B947/png" alt="" width="24"> | Hoiatus | `#F5B947` | `amber` |
| <img src="https://placehold.co/24x24/FF6464/FF6464/png" alt="" width="24"> | Viga | `#FF6464` (hõljumisel `#FF8A8A`) | `red` |
| <img src="https://placehold.co/24x24/7DB4F5/7DB4F5/png" alt="" width="24"> | Info | `#7DB4F5` | `blue` |

## <img src="https://api.iconify.design/lucide/scan-line.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Kontrolöri tulemused

Igal tulemusel on oma värv, ikoon ja sõna, nii et see ei sõltu ainult värvist.

| | Tulemus | Ikoon | Millal |
|:-:|---|---|---|
| <img src="https://placehold.co/24x24/4CC38A/4CC38A/png" alt="" width="24"> | **Lubatud** | `ti-check` | Pilet kehtib, märgitakse kasutatuks |
| <img src="https://placehold.co/24x24/FF6464/FF6464/png" alt="" width="24"> | **Juba kasutatud** / **Üritus on tühistatud** | `ti-x` | Pilet on juba kasutatud või üritus tühistatud |
| <img src="https://placehold.co/24x24/F5B947/F5B947/png" alt="" width="24"> | **Liiga vara** / **Pilet on aegunud** | `ti-clock` | Väljaspool sisenemise aega (60 min enne algust kuni 3 h pärast) |
| <img src="https://placehold.co/24x24/8E7AA8/8E7AA8/png" alt="" width="24"> | **Tundmatu pilet** | `ti-question-mark` | Sellist koodi pole |

## <img src="https://api.iconify.design/lucide/ticket.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Piletite olekud

"Minu piletid" on vahelehtedega **Täna · Tulevased · Kasutatud · Aegunud**.

| Olek | Välimus |
|---|---|
| Täna | Light Ruby ääris, silt "Kehtib täna", suur QR |
| Tulevased | Tavaline kaart, silt "Kehtib alates …" |
| Kasutatud / Aegunud | Hall kaart, QR peidetud |
| Tühistatud | Hall kaart, silt "Tühistatud · raha tagastatud", QR peidetud |

Kõik osad on päriselt näha ka rakenduse lehel **`/disain`**.

## <img src="https://api.iconify.design/lucide/theater.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Saalitüübid

Saali tüüp otsustab, milline lava on saaliplaani all ja milline vaikepilt on ürituse kaardil, kui
üritusel oma pilti pole. Kõik ühes kohas: `client/src/utils/hallType.ts`.

| Tüüp | Lava (`img/stage/`) | Ürituse vaikepilt (`img/events/`) |
|---|:-:|:-:|
| **Teater** (`Theatre`) | <img src="../client/public/img/stage/front_theatre_240px.gif" alt="" width="240"> | <img src="../client/public/img/events/event_default_theatre.gif" alt="" width="192"> |
| **Kino** (`Cinema`) | <img src="../client/public/img/stage/front_cinema_240px.gif" alt="" width="240"> | <img src="../client/public/img/events/event_default_cinema.gif" alt="" width="192"> |
| **Kontsert** (`Concert`) | <img src="../client/public/img/stage/front_concert_240px.gif" alt="" width="240"> | <img src="../client/public/img/events/event_default_concert.gif" alt="" width="192"> |
| **Stand-up** (`StandUp`) | <img src="../client/public/img/stage/front_standup_240px.gif" alt="" width="240"> | <img src="../client/public/img/events/event_default_standup.gif" alt="" width="192"> |

## <img src="https://api.iconify.design/lucide/swatch-book.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Radixi teema

```tsx
<Theme appearance="dark" accentColor="ruby" grayColor="mauve" radius="large" panelBackground="solid">
```

- `ruby` on ümber seotud Light Ruby / Rose Ruby'ga, `mauve` (hall) meie lillade toonidega.
- Vahed, ümarused ja kirjasuurused tulevad Radixist (`gap="3"`, `p="4"`, `size="6"`, ...).
- Varje ei kasutata.

## <img src="https://api.iconify.design/lucide/type.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Kirjad

- **Pealkirjad:** Poppins 600 (`<Heading>`)
- **Tekst, sildid, sisendid:** Inter 400, rõhutamiseks ja nuppudel 500 (`<Text>`)
- Laaditakse Google Fontsist failis `client/index.html`

| Element | Radixi suurus |
|---|---|
| h1 | `8` (35px) |
| h2 | `7` (28px) |
| h3 | `6` (24px) |
| h4 | `5` (20px) |
| Tekst | `3` (16px) |
| Väike tekst | `2` (14px) |

Hinnad, kohanumbrid ja kellaajad kasutavad klassi `tabular` (`font-variant-numeric: tabular-nums`).

## <img src="https://api.iconify.design/lucide/grid-3x3.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Pikslikunst

Kohtade GIF-id ja muu pikslikunst (joonistatud Asepritis) kasutavad klassi `pixelated`
(`image-rendering: pixelated`) ja neid näidatakse ainult oma suuruse täiskordsena: 48×48 kohad
tühjades olekutes ja laadimisel 96 px suurusena.

## <img src="https://api.iconify.design/lucide/focus.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Ikoonid ja fookus

- **Ikoonid:** Tabler Icons veebifont 3.51.0 jsDelivrist (link failis `client/index.html`), nt
  `<i className="ti ti-ticket" aria-hidden="true" />`.
- **Fookus:** `:focus-visible` puhul 2px Rose Ruby raam 2px vahega.

## <img src="https://api.iconify.design/lucide/blocks.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Komponendid

| Komponent | Radix |
|---|---|
| Põhinupp | `<Button>` |
| Teisene nupp | `<Button variant="outline" color="gray" highContrast>` |
| Ohtlik nupp | `<Button color="red">` |
| Sisendväli | `<TextField.Root>`; vea korral `aria-invalid="true"` + `<Text color="red">` teade |
| Kaart | `<Card>` (klõpsatav: `<Card asChild><a>`) |
| Oleku silt | `<Badge color="green" variant="solid">` (+ ikoon) |
| Neutraalne silt | `<Badge color="gray">` |
| Tabel | `<Table.Root variant="surface">` |
| Teade lehel | `<Callout.Root color="...">` (leht, mis ei laadinud) |
| Toast | `toast.success()` / `toast.error()` paketist `sonner` (tegevuse tulemus) |
| Tühi nimekiri | `<EmptyState image title text action>` (`components/EmptyState.tsx`): pikslikoht, pealkiri, tekst, valikuline nupp |
| Laadiv nimekiri | `<Skeleton>` kaardid päris kaartide kujuga + peidetud `role="status"` tekst |
| Laadiv saaliplaan | `seat_red_reserved.gif` + "Laadin kohti…" saaliplaani kaardis |
| Paigutus | `<Container>`, `<Flex>`, `<Grid>`, `<Section>` |

Radix Themesis pole toasti komponenti, seepärast on toastid `sonner`-iga: üks `<Toaster />` failis
`main.tsx`, värvid failis `styles/toast.css`. Veatekstid tulevad failist `src/api/errorMessage.ts`.

## <img src="https://api.iconify.design/lucide/list-checks.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Reeglid

1. Light Ruby peal on tekst Ink Purple, mitte kunagi valge.
2. Lingid on Rose Ruby (Radixi `<Link>`); heledal pinnal Royal Purple.
3. Royal Purple ääred on ainult kaunistuseks; nähtavad ääred on `--border-strong`.
4. Olekuvärvid: tekstina tumedal taustal või täitena Ink Purple tekstiga. Mitte tekstina heledal taustal.
5. Ainult värvile ei toetuta: müüdud kohal on X, olekutel on ikoon, saaliplaanil on legend.
6. Broneeringu taimer muutub viimasel minutil Light Ruby'ks (Ink Purple tekst).

<p align="right"><a href="#eesti">↑ Üles</a></p>

# English

## <img src="https://api.iconify.design/lucide/list-tree.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Contents

- [Principle](#principle)
- [Design file (PSD)](#design-file-psd)
- [Colors](#colors)
- [Seat states](#seat-states)
- [Status colors](#status-colors)
- [Check-in results](#check-in-results)
- [Ticket states](#ticket-states)
- [Hall types](#hall-types)
- [Radix theme](#radix-theme)
- [Typography](#typography)
- [Pixel art](#pixel-art)
- [Icons and focus](#icons-and-focus)
- [Components](#components)
- [Rules](#rules)

## <img src="https://api.iconify.design/lucide/sparkles.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Principle

Dark theme: dark purple base with light ruby accents. Lavender Mist is used only for light
surfaces (ticket view, print).

The frontend is React with [Radix Themes](https://www.radix-ui.com/themes). Our colors are in
`client/src/styles/theme.css`; `client/src/styles/radix-overrides.css` maps them onto Radix.

## <img src="https://api.iconify.design/lucide/file-down.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Design file (PSD)

The whole UI design in one Photoshop file: every screen (desktop and mobile) on one canvas
(6690 × 4800 px), each screen in its own folder, with the texts as editable text layers. Opens in
Photoshop and in the free [Photopea](https://www.photopea.com/).

<p>
  <a href="https://github.com/afunne/SitSmart/raw/main/docs/design/SitSmart-UI.psd"><img src="https://img.shields.io/badge/Download-SitSmart--UI.psd_(16_MB)-E0457B?logo=adobephotoshop&logoColor=white" alt="Download SitSmart-UI.psd (16 MB)"></a>
</p>

## <img src="https://api.iconify.design/lucide/palette.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Colors

| | Token | Name | Hex | Use |
|:-:|---|---|---|---|
| <img src="https://placehold.co/24x24/1C0F26/1C0F26/png" alt="" width="24"> | `--ink` | Ink Purple | `#1C0F26` | Page background, text on light backgrounds and on ruby buttons |
| <img src="https://placehold.co/24x24/2A1638/2A1638/png" alt="" width="24"> | `--plum` | Deep Plum | `#2A1638` | Cards / surfaces |
| <img src="https://placehold.co/24x24/3A1F4E/3A1F4E/png" alt="" width="24"> | `--plum-raised` | Raised Plum | `#3A1F4E` | Hover / selected background (cards, table rows) |
| <img src="https://placehold.co/24x24/4B2465/4B2465/png" alt="" width="24"> | `--royal` | Royal Purple | `#4B2465` | Header, decorative borders |
| <img src="https://placehold.co/24x24/E0457B/E0457B/png" alt="" width="24"> | `--ruby` | Light Ruby | `#E0457B` | Primary buttons, selected seat |
| <img src="https://placehold.co/24x24/F27A9F/F27A9F/png" alt="" width="24"> | `--rose` | Rose Ruby | `#F27A9F` | Hover, focus ring, links |
| <img src="https://placehold.co/24x24/F7F2FA/F7F2FA/png" alt="" width="24"> | `--mist` | Lavender Mist | `#F7F2FA` | Light surfaces (ticket, print) |
| <img src="https://placehold.co/24x24/FBF7FC/FBF7FC/png" alt="" width="24"> | `--off-white` | Off White | `#FBF7FC` | Text on dark backgrounds |
| <img src="https://placehold.co/24x24/8E7AA8/8E7AA8/png" alt="" width="24"> | `--border-strong` | – | `#8E7AA8` | Input borders, outline buttons |

## <img src="https://api.iconify.design/lucide/armchair.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Seat states

<table>
  <tr>
    <th></th>
    <th>Free</th>
    <th>Your pick</th>
    <th>Reserved</th>
    <th>Sold</th>
  </tr>
  <tr>
    <th align="left">Regular</th>
    <td align="center"><img src="../client/public/img/seats/seat_red_free.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_red_mine.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_red_reserved.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_red_sold_white.gif" alt="" width="48"></td>
  </tr>
  <tr>
    <th align="left">VIP (rows A-B)</th>
    <td align="center"><img src="../client/public/img/seats/seat_royal_free.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_royal_mine.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_royal_reserved.gif" alt="" width="48"></td>
    <td align="center"><img src="../client/public/img/seats/seat_royal_sold_white.gif" alt="" width="48"></td>
  </tr>
</table>

| | State | Hex | Seat number text |
|:-:|---|---|---|
| <img src="https://placehold.co/24x24/4CC38A/4CC38A/png" alt="" width="24"> | Free | `#4CC38A` | Ink Purple |
| <img src="https://placehold.co/24x24/8E7AA8/8E7AA8/png" alt="" width="24"> | Reserved | `#8E7AA8` | Ink Purple |
| <img src="https://placehold.co/24x24/6E2340/6E2340/png" alt="" width="24"> | Sold | `#6E2340` | Off White, plus an X icon |
| <img src="https://placehold.co/24x24/E0457B/E0457B/png" alt="" width="24"> | Selected | `#E0457B` | Ink Purple |

A cat sits on every sold seat. There are six cats:

<p>
  <img src="../client/public/img/seats/seat_red_sold_white.gif" alt="white" width="48">
  <img src="../client/public/img/seats/seat_red_sold_black.gif" alt="black" width="48">
  <img src="../client/public/img/seats/seat_red_sold_ginger.gif" alt="ginger" width="48">
  <img src="../client/public/img/seats/seat_red_sold_grey.gif" alt="grey" width="48">
  <img src="../client/public/img/seats/seat_red_sold_siamese.gif" alt="siamese" width="48">
  <img src="../client/public/img/seats/seat_red_sold_tabby.gif" alt="tabby" width="48">
</p>

> [!NOTE]
> In charts, Sold is `--seat-sold-chart` `#C8384F`: `#6E2340` is too dark to see on Deep Plum
> (1.56:1).

## <img src="https://api.iconify.design/lucide/circle-check.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Status colors

| | Status | Hex | Radix color |
|:-:|---|---|---|
| <img src="https://placehold.co/24x24/4CC38A/4CC38A/png" alt="" width="24"> | Success | `#4CC38A` | `green` |
| <img src="https://placehold.co/24x24/F5B947/F5B947/png" alt="" width="24"> | Warning | `#F5B947` | `amber` |
| <img src="https://placehold.co/24x24/FF6464/FF6464/png" alt="" width="24"> | Error | `#FF6464` (hover `#FF8A8A`) | `red` |
| <img src="https://placehold.co/24x24/7DB4F5/7DB4F5/png" alt="" width="24"> | Info | `#7DB4F5` | `blue` |

## <img src="https://api.iconify.design/lucide/scan-line.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Check-in results

Every result has its own color, icon and word, so it doesn't rely on color alone.

| | Result | Icon | When |
|:-:|---|---|---|
| <img src="https://placehold.co/24x24/4CC38A/4CC38A/png" alt="" width="24"> | **Lubatud** (allowed) | `ti-check` | The ticket is valid and is marked as used |
| <img src="https://placehold.co/24x24/FF6464/FF6464/png" alt="" width="24"> | **Juba kasutatud** (already used) / **Üritus on tühistatud** (cancelled) | `ti-x` | Already used, or the event was cancelled |
| <img src="https://placehold.co/24x24/F5B947/F5B947/png" alt="" width="24"> | **Liiga vara** (too early) / **Pilet on aegunud** (expired) | `ti-clock` | Outside the entry window (60 min before the start until 3 h after) |
| <img src="https://placehold.co/24x24/8E7AA8/8E7AA8/png" alt="" width="24"> | **Tundmatu pilet** (unknown) | `ti-question-mark` | No such code |

## <img src="https://api.iconify.design/lucide/ticket.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Ticket states

"Minu piletid" (my tickets) has the tabs **Täna · Tulevased · Kasutatud · Aegunud** (today, upcoming, used, expired).

| State | Looks like |
|---|---|
| Today | Light Ruby border, "Kehtib täna" (valid today) badge, big QR |
| Upcoming | Normal card, "Kehtib alates …" (valid from) badge |
| Used / Expired | Grey card, QR hidden |
| Cancelled | Grey card, "Tühistatud · raha tagastatud" (cancelled, refunded) badge, QR hidden |

Everything here can also be seen live on the app's **`/disain`** page.

## <img src="https://api.iconify.design/lucide/theater.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Hall types

The hall type decides which stage is drawn under the seat map and which default picture an event
card gets when the event has no picture of its own. Everything is in one place:
`client/src/utils/hallType.ts`.

| Type | Stage (`img/stage/`) | Default event picture (`img/events/`) |
|---|:-:|:-:|
| **Theatre** (`Theatre`) | <img src="../client/public/img/stage/front_theatre_240px.gif" alt="" width="240"> | <img src="../client/public/img/events/event_default_theatre.gif" alt="" width="192"> |
| **Cinema** (`Cinema`) | <img src="../client/public/img/stage/front_cinema_240px.gif" alt="" width="240"> | <img src="../client/public/img/events/event_default_cinema.gif" alt="" width="192"> |
| **Concert** (`Concert`) | <img src="../client/public/img/stage/front_concert_240px.gif" alt="" width="240"> | <img src="../client/public/img/events/event_default_concert.gif" alt="" width="192"> |
| **Stand-up** (`StandUp`) | <img src="../client/public/img/stage/front_standup_240px.gif" alt="" width="240"> | <img src="../client/public/img/events/event_default_standup.gif" alt="" width="192"> |

## <img src="https://api.iconify.design/lucide/swatch-book.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Radix theme

```tsx
<Theme appearance="dark" accentColor="ruby" grayColor="mauve" radius="large" panelBackground="solid">
```

- `ruby` is remapped to Light Ruby / Rose Ruby, `mauve` (gray) to our purples.
- Spacing, radius and font sizes come from Radix (`gap="3"`, `p="4"`, `size="6"`, ...).
- Shadows: none.

## <img src="https://api.iconify.design/lucide/type.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Typography

- **Headings:** Poppins 600 (`<Heading>`)
- **Body, labels, inputs:** Inter 400, 500 for emphasis and buttons (`<Text>`)
- Loaded from Google Fonts in `client/index.html`

| Element | Radix size |
|---|---|
| h1 | `8` (35px) |
| h2 | `7` (28px) |
| h3 | `6` (24px) |
| h4 | `5` (20px) |
| Body | `3` (16px) |
| Small | `2` (14px) |

Prices, seat numbers and times use the `tabular` class (`font-variant-numeric: tabular-nums`).

## <img src="https://api.iconify.design/lucide/grid-3x3.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Pixel art

Seat GIFs and other pixel art (drawn in Aseprite) use the `pixelated` class
(`image-rendering: pixelated`) and are shown at a whole multiple of their size: the 48×48 seat GIFs
at 96 px in empty states and loaders.

## <img src="https://api.iconify.design/lucide/focus.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Icons and focus

- **Icons:** Tabler Icons webfont 3.51.0 from jsDelivr (linked in `client/index.html`), e.g.
  `<i className="ti ti-ticket" aria-hidden="true" />`.
- **Focus:** 2px Rose Ruby outline with 2px offset on `:focus-visible`.

## <img src="https://api.iconify.design/lucide/blocks.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Components

| Component | Radix |
|---|---|
| Primary button | `<Button>` |
| Secondary button | `<Button variant="outline" color="gray" highContrast>` |
| Danger button | `<Button color="red">` |
| Input | `<TextField.Root>`; error: `aria-invalid="true"` on it + `<Text color="red">` message |
| Card | `<Card>` (clickable: `<Card asChild><a>`) |
| Status badge | `<Badge color="green" variant="solid">` (+ icon) |
| Neutral badge | `<Badge color="gray">` |
| Table | `<Table.Root variant="surface">` |
| Inline notice | `<Callout.Root color="...">` (a page that failed to load) |
| Toast | `toast.success()` / `toast.error()` from `sonner` (result of an action) |
| Empty list | `<EmptyState image title text action>` (`components/EmptyState.tsx`): pixel seat, title, text, optional button |
| Loading list | `<Skeleton>` cards with the same shape as the real cards, plus a hidden `role="status"` text |
| Loading seat map | `seat_red_reserved.gif` + "Laadin kohti…" in the seat map card |
| Layout | `<Container>`, `<Flex>`, `<Grid>`, `<Section>` |

Radix Themes has no toast component, so toasts use `sonner`: one `<Toaster />` in `main.tsx`, colored
in `styles/toast.css`. Error texts come from `src/api/errorMessage.ts`.

## <img src="https://api.iconify.design/lucide/list-checks.svg?color=%23E0457B" alt="" width="24" height="24">&nbsp;Rules

1. Text on Light Ruby is Ink Purple, never white.
2. Links are Rose Ruby (Radix `<Link>`); Royal Purple on light surfaces.
3. Royal Purple borders are decorative only; use `--border-strong` for borders that must be visible.
4. Status colors: as text on dark backgrounds, or as a fill with Ink Purple text. Not as text on light backgrounds.
5. Don't rely on color alone: sold seats show an X, statuses have an icon, the seat map has a legend.
6. The hold countdown turns Light Ruby (Ink Purple text) in the last minute.

<p align="right"><a href="#english">↑ Back to top</a></p>
