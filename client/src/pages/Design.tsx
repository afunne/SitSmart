import { useCallback, useState, type ReactNode } from 'react'
import {
  Badge,
  Button,
  Callout,
  Container,
  Dialog,
  Flex,
  Heading,
  IconButton,
  Link,
  Section,
  Text,
  TextField,
} from '@radix-ui/themes'
import { toast } from 'sonner'
import CheckInResultCard, { type CheckResult } from '../components/CheckInResultCard.tsx'
import EmptyState from '../components/EmptyState.tsx'
import { TicketCardSkeleton } from '../components/TicketCard.tsx'
import themeCss from '../styles/theme.css?raw'
import { HALL_TYPE_INFO, HALL_TYPES } from '../utils/hallType.ts'
import './Design.css'

const PSD_URL = 'https://github.com/afunne/SitSmart/raw/main/docs/design/SitSmart-UI.psd'
const GUIDE_URL = 'https://github.com/afunne/SitSmart/blob/main/docs/design.md'

/** The jump menu, in page order. */
const SECTIONS = [
  { id: 'varvid', label: 'Värvid' },
  { id: 'kirjad', label: 'Kirjad' },
  { id: 'kohad', label: 'Kohad' },
  { id: 'saalituubid', label: 'Saalitüübid' },
  { id: 'komponendid', label: 'Komponendid' },
  { id: 'ekraanid', label: 'Ekraanid' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

/**
 * The design system shown from the code itself: the colors are read from theme.css at runtime, the
 * seats and stages are the app's own pictures, and the components are the ones the pages use.
 * Open to everyone; linked from the footer.
 */
export default function Design() {
  return (
    <Container size="4" px="4">
      <Section size="2" className="design-page">
        <header className="design-intro">
          <p className="design-eyebrow">Disainisüsteem</p>
          <Heading as="h1" size="8">Disain</Heading>
          <Text as="p" size="3" className="design-lead">
            SitSmarti värvid, kirjad, pikslikunst ja komponendid, otse rakenduse koodist.
          </Text>
          <Flex gap="4" align="center" wrap="wrap" mt="4">
            <Button asChild size="3">
              <a href={PSD_URL}>
                <i className="ti ti-download" aria-hidden="true" /> Lae alla disainifail (PSD, 16 MB)
              </a>
            </Button>
            <Link href={GUIDE_URL} size="3" className="tap-target">
              Disainijuhend GitHubis <i className="ti ti-external-link" aria-hidden="true" />
            </Link>
          </Flex>
        </header>

        <nav className="design-jump" aria-label="Lehe sisukord">
          <ul>
            {SECTIONS.map(s => (
              <li key={s.id}><a href={`#${s.id}`}>{s.label}</a></li>
            ))}
          </ul>
        </nav>

        <DesignSection id="varvid"><Colors /></DesignSection>
        <DesignSection id="kirjad"><Typography /></DesignSection>
        <DesignSection id="kohad"><Seats /></DesignSection>
        <DesignSection id="saalituubid"><Stages /></DesignSection>
        <DesignSection id="komponendid"><Components /></DesignSection>
        <DesignSection id="ekraanid"><Screens /></DesignSection>
      </Section>
    </Container>
  )
}

/** A page section with its h2 from SECTIONS, so the jump menu and the headings can't differ. */
function DesignSection({ id, children }: { id: SectionId; children: ReactNode }) {
  const label = SECTIONS.find(s => s.id === id)!.label
  return (
    <section id={id} className="design-section" aria-labelledby={`${id}-heading`}>
      <Heading as="h2" size="7" id={`${id}-heading`} mb="4">{label}</Heading>
      {children}
    </section>
  )
}

function SubHeading({ children }: { children: ReactNode }) {
  return <Heading as="h3" size="5" className="design-subheading">{children}</Heading>
}

// ---- Colors ----

/** Names from docs/design.md; a variable missing here is still shown, named after itself. */
const COLOR_NAMES: Record<string, string> = {
  '--ink': 'Ink Purple',
  '--plum': 'Deep Plum',
  '--plum-raised': 'Raised Plum',
  '--royal': 'Royal Purple',
  '--ruby': 'Light Ruby',
  '--rose': 'Rose Ruby',
  '--mist': 'Lavender Mist',
  '--off-white': 'Off White',
  '--lavender': 'Lavender',
  '--border-strong': 'Nähtav ääris',
  '--text-muted': 'Vaigistatud tekst',
  '--seat-free': 'Vaba koht',
  '--seat-reserved': 'Broneeritud koht',
  '--seat-sold': 'Müüdud koht',
  '--seat-selected': 'Valitud koht',
  '--seat-sold-chart': 'Müüdud (graafik)',
  '--success': 'Õnnestus',
  '--warning': 'Hoiatus',
  '--error': 'Viga',
  '--error-hover': 'Viga (hõljumine)',
  '--info': 'Info',
}

const STATUS_VARIABLES = new Set(['--success', '--warning', '--error', '--error-hover', '--info'])

interface Swatch {
  variable: string
  name: string
  hex: string
}

/**
 * Every color variable in theme.css's :root block, in the file's order, with its computed value.
 * The names come from the file itself (Radix puts its own variables on :root too, so the live
 * stylesheets can't tell them apart), the values from the browser: a color added to or changed in
 * theme.css shows up here without touching this page.
 */
function readThemeColors(): Swatch[] {
  const rootBlock = /:root\s*\{([\s\S]*?)\n\}/.exec(themeCss)?.[1] ?? ''
  const names = [...rootBlock.matchAll(/^\s*(--[\w-]+)\s*:/gm)].map(m => m[1])

  const computed = getComputedStyle(document.documentElement)
  const swatches: Swatch[] = []
  for (const variable of names) {
    const value = computed.getPropertyValue(variable).trim()
    // Sizes, fonts and durations live in the same rule; only colors are swatches.
    if (!CSS.supports('color', value)) continue
    swatches.push({
      variable,
      name: COLOR_NAMES[variable] ?? variable.slice(2).replaceAll('-', ' '),
      hex: toHex(value),
    })
  }
  return swatches
}

/** "#e0457b", "rgb(224 69 123)" or "var(--ruby)" resolved → "#E0457B", as the browser parses it. */
function toHex(color: string): string {
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return color.toUpperCase()
  ctx.fillStyle = color
  return String(ctx.fillStyle).toUpperCase()
}

function Colors() {
  const [swatches] = useState(readThemeColors)
  const groups = [
    { title: 'Põhivärvid', list: swatches.filter(s => !s.variable.startsWith('--seat-') && !STATUS_VARIABLES.has(s.variable)) },
    { title: 'Kohad', list: swatches.filter(s => s.variable.startsWith('--seat-')) },
    { title: 'Olekud', list: swatches.filter(s => STATUS_VARIABLES.has(s.variable)) },
  ]

  const copy = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex)
      toast.success(`Kopeeritud ${hex}`, { id: 'design-copy' })
    } catch {
      toast.error('Kopeerimine ebaõnnestus', { id: 'design-copy' })
    }
  }

  return (
    <>
      <Text as="p" color="gray" mb="4">
        Kõik muutujad failist <code>styles/theme.css</code>. Klõpsa värvil, et kopeerida selle hex-kood.
      </Text>
      {groups.map(group => (
        <div key={group.title} className="design-block">
          <SubHeading>{group.title}</SubHeading>
          <ul className="swatch-grid">
            {group.list.map(s => (
              <li key={s.variable}>
                <button
                  type="button"
                  className="swatch"
                  onClick={() => void copy(s.hex)}
                  aria-label={`${s.name}, ${s.variable}, ${s.hex}. Kopeeri hex-kood`}
                >
                  <span className="swatch-color" style={{ backgroundColor: `var(${s.variable})` }} />
                  <span className="swatch-text">
                    <span className="swatch-name">{s.name}</span>
                    <code className="swatch-variable">{s.variable}</code>
                    <span className="swatch-hex tabular">{s.hex}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  )
}

// ---- Typography ----

const TYPE_SCALE = [
  { element: 'h1', size: '8', font: 'Poppins 600', sample: 'Leia oma koht.', heading: true },
  { element: 'h2', size: '7', font: 'Poppins 600', sample: 'Tulevased üritused', heading: true },
  { element: 'h3', size: '6', font: 'Poppins 600', sample: 'Talvine jazzikontsert', heading: true },
  { element: 'h4', size: '5', font: 'Poppins 600', sample: 'Täituvus ürituste kaupa', heading: true },
  { element: 'Tekst', size: '3', font: 'Inter 400', sample: 'Vali saaliplaanilt vaba koht, me hoiame seda sulle 10 minutit.', heading: false },
  { element: 'Väike tekst', size: '2', font: 'Inter 400', sample: 'Piletid ilmuvad lehele „Minu piletid“ QR-koodiga.', heading: false },
] as const

function Typography() {
  return (
    <ul className="type-list">
      {TYPE_SCALE.map(t => <TypeRow key={t.element} {...t} />)}
    </ul>
  )
}

/** One step of the scale; the px value is measured from the rendered sample, so it is what Radix really draws. */
function TypeRow({ element, size, font, sample, heading }: (typeof TYPE_SCALE)[number]) {
  const [pixels, setPixels] = useState<string | null>(null)
  const measure = useCallback((node: HTMLParagraphElement | null) => {
    if (node) setPixels(getComputedStyle(node).fontSize)
  }, [])

  return (
    <li className="type-row">
      <div className="type-meta">
        <span className="type-element">{element}</span>
        <span className="tabular">size=&quot;{size}&quot;{pixels && ` · ${pixels}`}</span>
        <span>{font}</span>
      </div>
      {/* Samples, not headings of this page: shown with the heading style on a <p>. */}
      {heading ? (
        <Heading asChild size={size}><p ref={measure} className="type-sample">{sample}</p></Heading>
      ) : (
        <Text as="p" ref={measure} size={size} className="type-sample">{sample}</Text>
      )}
    </li>
  )
}

// ---- Seats ----

const SEAT_STATES = [
  { file: 'free', label: 'Vaba' },
  { file: 'mine', label: 'Sinu valik' },
  { file: 'reserved', label: 'Broneeritud' },
  { file: 'sold_white', label: 'Müüdud' },
] as const

const SEAT_ROWS = [
  { color: 'red', label: 'Tavakoht' },
  { color: 'royal', label: 'VIP (read A-B)' },
] as const

const CATS = [
  { file: 'white', label: 'valge' },
  { file: 'black', label: 'must' },
  { file: 'ginger', label: 'punane' },
  { file: 'grey', label: 'hall' },
  { file: 'siamese', label: 'siiami' },
  { file: 'tabby', label: 'vöödiline' },
] as const

/** A 48 px pixel GIF at 96 px with its caption under it. */
function PixelFigure({ src, caption }: { src: string; caption: string }) {
  return (
    <figure className="pixel-figure">
      <img src={src} alt="" width={96} height={96} className="pixelated" />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

function Seats() {
  return (
    <>
      {SEAT_ROWS.map(row => (
        <div key={row.color} className="design-block">
          <SubHeading>{row.label}</SubHeading>
          <div className="pixel-row">
            {SEAT_STATES.map(state => (
              <PixelFigure key={state.file} src={`/img/seats/seat_${row.color}_${state.file}.gif`} caption={state.label} />
            ))}
          </div>
        </div>
      ))}

      <div className="design-block">
        <SubHeading>Kassid</SubHeading>
        <Text as="p" color="gray" mb="3">Igal müüdud kohal istub üks kuuest kassist.</Text>
        {SEAT_ROWS.map(row => (
          <div key={row.color} className="pixel-row" aria-label={row.label} role="group">
            {CATS.map(cat => (
              <PixelFigure key={cat.file} src={`/img/seats/seat_${row.color}_sold_${cat.file}.gif`} caption={cat.label} />
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

function Stages() {
  return (
    <>
      <Text as="p" color="gray" mb="4">
        Saali tüüp otsustab, milline lava on saaliplaani all (<code>utils/hallType.ts</code>).
      </Text>
      <ul className="stage-grid">
        {HALL_TYPES.map(type => {
          const info = HALL_TYPE_INFO[type]
          return (
            <li key={type}>
              <figure className="stage-figure">
                <img
                  src={`/img/stage/front_${info.stage}_480px.gif`}
                  alt={info.stageAlt}
                  width={480}
                  height={120}
                  className="pixelated"
                />
                <figcaption>
                  <strong>{info.label}</strong> <code>{type}</code>
                </figcaption>
              </figure>
            </li>
          )
        })}
      </ul>
    </>
  )
}

// ---- Components ----

const BUTTONS: { label: string; props: string; button: ReactNode }[] = [
  { label: 'Põhinupp', props: '<Button>', button: <Button>Osta</Button> },
  {
    label: 'Teisene nupp',
    props: 'variant="outline" color="gray" highContrast',
    button: <Button variant="outline" color="gray" highContrast>Minu piletid</Button>,
  },
  { label: 'Ohtlik nupp', props: 'color="red"', button: <Button color="red">Kustuta</Button> },
  {
    label: 'Ohtlik, äärisega',
    props: 'variant="outline" color="red"',
    button: <Button variant="outline" color="red"><i className="ti ti-calendar-x" aria-hidden="true" /> Tühista üritus</Button>,
  },
  { label: 'Pehme', props: 'variant="soft" color="gray"', button: <Button variant="soft" color="gray">Vaata</Button> },
  { label: 'Laadib', props: 'loading', button: <Button loading>Osta</Button> },
  { label: 'Keelatud', props: 'disabled', button: <Button disabled>Osta</Button> },
]

const BADGES: { props: string; badge: ReactNode }[] = [
  { props: 'color="green" variant="solid"', badge: <Badge color="green" variant="solid"><i className="ti ti-check" aria-hidden="true" /> Kehtib täna</Badge> },
  { props: 'color="gray"', badge: <Badge color="gray">Tühistatud · raha tagastatud</Badge> },
  { props: 'color="red" variant="solid"', badge: <Badge color="red" variant="solid">Tühistatud</Badge> },
  { props: 'color="gray"', badge: <Badge color="gray">Toimunud</Badge> },
  { props: 'color="amber" variant="solid"', badge: <Badge color="amber" variant="solid"><i className="ti ti-wifi-off" aria-hidden="true" /> Ühendus katkes</Badge> },
]

/** Sample answers for the result cards; the codes and times are made up. */
const CHECK_RESULTS: CheckResult[] = [
  { kind: 'allowed', ticket: { code: 'K7QX9M2PHT4R', eventName: 'Talvine jazzikontsert', row: 4, number: 6, usedAt: '2026-11-28T16:42:00Z' } },
  { kind: 'used', code: 'B3VN6WZLYP8C', usedAt: '2026-11-28T16:35:00Z' },
  { kind: 'cancelled', code: 'Z9HT2LKMQW5E' },
  { kind: 'early', code: 'M4RD8XQ2VN7L', message: 'Liiga vara - uksed avatakse 18:00.' },
  { kind: 'unknown', code: 'ABC123' },
]

function Components() {
  return (
    <>
      <div className="design-block">
        <SubHeading>Nupud</SubHeading>
        <ul className="component-grid">
          {BUTTONS.map(b => (
            <li key={b.label} className="component-cell">
              {b.button}
              <span className="component-label">{b.label}</span>
              <code className="component-props">{b.props}</code>
            </li>
          ))}
        </ul>
      </div>

      <div className="design-block">
        <SubHeading>Sildid</SubHeading>
        <ul className="component-grid">
          {BADGES.map((b, i) => (
            <li key={i} className="component-cell">
              {b.badge}
              <code className="component-props">{b.props}</code>
            </li>
          ))}
        </ul>
      </div>

      <div className="design-block">
        <SubHeading>Teade lehel</SubHeading>
        <Callout.Root color="red" className="design-narrow">
          <Callout.Icon><i className="ti ti-calendar-x" aria-hidden="true" /></Callout.Icon>
          <Callout.Text>Üritus on tühistatud. Piletite raha tagastatakse.</Callout.Text>
        </Callout.Root>
      </div>

      <div className="design-block">
        <SubHeading>Sisendväli veaga</SubHeading>
        <Flex direction="column" gap="1" className="design-narrow">
          <Text as="label" htmlFor="design-email" size="2" weight="medium">E-post</Text>
          <TextField.Root
            id="design-email"
            type="email"
            defaultValue="buyer2@"
            color="red"
            aria-invalid
            aria-describedby="design-email-error"
          />
          <Text as="p" size="2" color="red" id="design-email-error">Sisesta korrektne e-posti aadress.</Text>
        </Flex>
      </div>

      <div className="design-block">
        <SubHeading>Toastid</SubHeading>
        <Flex gap="3" wrap="wrap">
          <Button variant="outline" color="gray" highContrast onClick={() => toast.success('Pilet ostetud!')}>
            <i className="ti ti-circle-check" aria-hidden="true" /> Näita õnnestumist
          </Button>
          <Button variant="outline" color="gray" highContrast onClick={() => toast.error('Koht on juba võetud - vali mõni teine')}>
            <i className="ti ti-alert-circle" aria-hidden="true" /> Näita viga
          </Button>
        </Flex>
      </div>

      <div className="design-block">
        <SubHeading>Kontrolöri tulemused</SubHeading>
        <ul className="result-grid">
          {CHECK_RESULTS.map(result => (
            <li key={result.kind}><CheckInResultCard result={result} /></li>
          ))}
        </ul>
      </div>

      <div className="design-block">
        <SubHeading>Tühi nimekiri</SubHeading>
        <div className="design-frame">
          <EmptyState
            image="/img/seats/seat_red_reserved.gif"
            title="Tänaseid pileteid pole"
            text="Siia ilmuvad piletid, mis kehtivad täna."
            headingAs="h4"
          />
        </div>
      </div>

      <div className="design-block">
        <SubHeading>Laadimine</SubHeading>
        <div className="design-narrow" aria-hidden="true">
          <TicketCardSkeleton />
        </div>
      </div>
    </>
  )
}

// ---- Screens ----

interface Screen {
  file: string
  title: string
  alt: string
  width: number
  height: number
  mobile: boolean
}

const SCREENS: Screen[] = [
  { file: 'Main', title: 'Avaleht', mobile: false, width: 1440, height: 1631,
    alt: 'Avalehe kujundus arvutis: pealkiri „Leia oma koht.“, pikslikunstis saal ja tulevased üritused kaartidena koos kategooria filtritega' },
  { file: 'Event', title: 'Ürituse leht', mobile: false, width: 1440, height: 1400,
    alt: 'Ürituse lehe kujundus arvutis: ürituse info vasakul, paremal saaliplaan lavaga, kohtade legend ja valitud kohtade riba' },
  { file: 'Checkout', title: 'Ostu kinnitus', mobile: false, width: 1440, height: 940,
    alt: 'Ostu kinnituse kujundus arvutis: broneeringu taimer, valitud kohad hindadega ja ostunupp' },
  { file: 'Tickets', title: 'Minu piletid', mobile: false, width: 1440, height: 980,
    alt: 'Lehe „Minu piletid“ kujundus arvutis: piletid QR-koodiga, üks neist märgitud kasutatuks' },
  { file: 'Login', title: 'Sisselogimine', mobile: false, width: 1440, height: 860,
    alt: 'Sisselogimise lehe kujundus arvutis: vasakul logo ja pikslikunstis saal, paremal vorm veateatega' },
  { file: 'Admin', title: 'Admini statistika', mobile: false, width: 1440, height: 1060,
    alt: 'Admini statistika kujundus arvutis: külgmenüü, kokkuvõtte kaardid ja täituvus ürituste kaupa ribadena' },
  { file: 'MobileMain', title: 'Avaleht telefonis', mobile: true, width: 390, height: 844,
    alt: 'Avalehe kujundus telefonis: kategooria filtrid ja üritused üksteise all' },
  { file: 'MobileSeats', title: 'Saaliplaan telefonis', mobile: true, width: 390, height: 844,
    alt: 'Saaliplaani kujundus telefonis: kohad, lava, legend ja all kinnitatud ostuks jätkamise riba taimeriga' },
  { file: 'MobileController', title: 'Piletikontroll telefonis', mobile: true, width: 390, height: 844,
    alt: 'Piletikontrolli kujundus telefonis: kaamera raam, koodi väli, roheline tulemus „Lubatud“ ja loendurid' },
]

function Screens() {
  const [open, setOpen] = useState<Screen | null>(null)

  return (
    <>
      <Text as="p" color="gray" mb="4">
        Ekraanid disainifailist. Klõpsa pildil, et seda suurelt näha.
      </Text>
      <ul className="screen-grid">
        {SCREENS.map(screen => (
          <li key={screen.file}>
            <figure className="screen-figure">
              <button type="button" className="screen-thumb" onClick={() => setOpen(screen)}>
                <img
                  src={`/design/${screen.file}.png`}
                  alt={screen.alt}
                  width={screen.width}
                  height={screen.height}
                  loading="lazy"
                />
              </button>
              <figcaption>
                <span className="screen-title">{screen.title}</span>
                <span className="screen-size tabular">
                  {screen.mobile ? 'Telefon' : 'Arvuti'} · {screen.width} × {screen.height}
                </span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>

      <Dialog.Root open={open !== null} onOpenChange={next => { if (!next) setOpen(null) }}>
        {open && (
          <Dialog.Content maxWidth={open.mobile ? '480px' : '1200px'} className="screen-dialog">
            <Flex justify="between" align="start" gap="3" mb="3">
              <div>
                <Dialog.Title mb="1">{open.title}</Dialog.Title>
                <Dialog.Description size="2" color="gray">
                  {open.mobile ? 'Telefon' : 'Arvuti'} · {open.width} × {open.height} px
                </Dialog.Description>
              </div>
              <Dialog.Close>
                <IconButton variant="ghost" color="gray" aria-label="Sulge">
                  <i className="ti ti-x" aria-hidden="true" />
                </IconButton>
              </Dialog.Close>
            </Flex>
            <img
              src={`/design/${open.file}.png`}
              alt={open.alt}
              width={open.width}
              height={open.height}
              className="screen-dialog-image"
            />
          </Dialog.Content>
        )}
      </Dialog.Root>
    </>
  )
}
