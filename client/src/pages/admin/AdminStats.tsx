import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import {
  Badge,
  Callout,
  Card,
  Container,
  DataList,
  Flex,
  Grid,
  Heading,
  Link,
  Section,
  Skeleton,
  Table,
  Text,
  VisuallyHidden,
} from '@radix-ui/themes'
import { apiFetch } from '../../api/client.ts'
import { errorMessage } from '../../api/errorMessage.ts'
import type { EventDto, EventStatsDto } from '../../api/types.ts'
import EmptyState from '../../components/EmptyState.tsx'
import ErrorCallout from '../../components/ErrorCallout.tsx'
import { formatPercent, formatPrice, formatTicketCount, formatWeekdayDate } from '../../utils/format.ts'
import { SeatSplitDonut } from './StatsCharts.tsx'
import './AdminStats.css'

const SKELETON_ROWS = 4

/**
 * Summary cards, fill per event as stacked bars, and the table; picking a table row shows that
 * event's figures in a card.
 */
export default function AdminStats() {
  const [stats, setStats] = useState<EventStatsDto[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  // Date and hall of each event, for the bar rows; the stats themselves don't carry them.
  const [eventsById, setEventsById] = useState<Map<number, EventDto>>(() => new Map())

  useEffect(() => {
    let cancelled = false
    apiFetch<EventStatsDto[]>('/api/events/stats')
      .then(data => { if (!cancelled) setStats(data) })
      .catch(err => { if (!cancelled) setLoadError(errorMessage(err)) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    apiFetch<EventDto[]>('/api/events')
      .then(list => { if (!cancelled) setEventsById(new Map(list.map(e => [e.id, e]))) })
      // Only the date and hall line is missing then; the figures are all there.
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  /** The card fetched newer figures, so the table row shows them too. */
  const handleDetailLoaded = (fresh: EventStatsDto) => {
    setStats(prev => prev?.map(s => (s.eventId === fresh.eventId ? fresh : s)) ?? prev)
  }

  return (
    <Container size="4" px="4">
      <Section size="2">
        <header className="stats-header">
          <p className="stats-eyebrow">Haldus</p>
          <Heading as="h1" size="8">Ürituste täituvus</Heading>
        </header>

        {loadError ? (
          <ErrorCallout message={loadError} />
        ) : stats === null ? (
          <>
            <VisuallyHidden role="status">Laen statistikat…</VisuallyHidden>
            <div className="stats-summary" aria-hidden="true">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} height="118px" style={{ borderRadius: 16 }} />
              ))}
            </div>
            <Grid columns={{ initial: '1', lg: '1fr 320px' }} gap="4" align="start" aria-hidden="true">
              <StatsTable>
                {Array.from({ length: SKELETON_ROWS }, (_, i) => (
                  <Table.Row key={i}>
                    <Table.RowHeaderCell><Skeleton width="10rem" height="20px" /></Table.RowHeaderCell>
                    {Array.from({ length: 6 }, (_, j) => (
                      <Table.Cell key={j} justify="end"><Skeleton width="3rem" height="20px" /></Table.Cell>
                    ))}
                  </Table.Row>
                ))}
              </StatsTable>
              <Card size="3">
                <Skeleton width="60%" height="24px" mb="3" />
                <Skeleton width="80%" height="16px" />
              </Card>
            </Grid>
          </>
        ) : stats.length === 0 ? (
          <EmptyState
            image="/img/seats/seat_red_free.gif"
            title="Üritusi pole"
            text="Statistika ilmub siia, kui oled lisanud mõne ürituse."
          />
        ) : (
          <>
            <StatsSummary stats={stats} />
            <FillByEvent stats={stats} eventsById={eventsById} />

            <Grid columns={{ initial: '1', lg: '1fr 320px' }} gap="4" align="start">
              <Flex direction="column" gap="4" minWidth="0">
                <StatsTable>
                  {stats.map(s => {
                    const selected = s.eventId === selectedId
                    return (
                      <Table.Row
                        key={s.eventId}
                        align="center"
                        onClick={() => setSelectedId(s.eventId)}
                        style={{
                          cursor: 'pointer',
                          backgroundColor: selected ? 'var(--accent-a4)' : undefined,
                        }}
                      >
                        <Table.RowHeaderCell>
                          <Flex align="center" gap="2" wrap="wrap">
                            {/* The button makes the row usable with the keyboard; its click reaches the row's onClick. */}
                            <Link asChild weight={selected ? 'bold' : 'medium'} highContrast={selected}>
                              <button
                                type="button"
                                className="stats-row-button"
                                aria-pressed={selected}
                                style={{ background: 'none', border: 0, padding: 0, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
                              >
                                {s.name}
                              </button>
                            </Link>
                            {s.status === 'Cancelled' && <Badge color="red">Tühistatud</Badge>}
                          </Flex>
                        </Table.RowHeaderCell>
                        <Table.Cell justify="end" className="tabular">{s.sold}</Table.Cell>
                        <Table.Cell justify="end" className="tabular">{s.reserved}</Table.Cell>
                        <Table.Cell justify="end" className="tabular">{s.free}</Table.Cell>
                        <Table.Cell justify="end" className="tabular">{s.checkedIn}</Table.Cell>
                        <Table.Cell justify="end" className="tabular">{formatPercent(s.fillPercent)}</Table.Cell>
                        <Table.Cell justify="end" className="tabular">{formatPrice(s.revenue)}</Table.Cell>
                      </Table.Row>
                    )
                  })}
                </StatsTable>
              </Flex>

              {selectedId === null ? (
                <Card size="3">
                  <Text as="p" color="gray">Vali tabelist üritus, et näha selle statistikat.</Text>
                </Card>
              ) : (
                <EventStatsCard eventId={selectedId} onLoaded={handleDetailLoaded} />
              )}
            </Grid>
          </>
        )}
      </Section>
    </Container>
  )
}

const eventCount = (n: number) => `${n} ${n === 1 ? 'üritus' : 'üritust'}`

/** The totals over all events as number cards, plus the refunds once an event has been cancelled. */
function StatsSummary({ stats }: { stats: EventStatsDto[] }) {
  const sum = (list: EventStatsDto[], pick: (s: EventStatsDto) => number) =>
    list.reduce((total, s) => total + pick(s), 0)
  // A cancelled event's tickets were all refunded and it won't take place, so its seats and
  // tickets are left out of sales and fill (its revenue is already 0 from the API).
  const held = stats.filter(s => s.status !== 'Cancelled')
  const cancelled = stats.length - held.length
  const sold = sum(held, s => s.sold)
  const seats = sum(held, s => s.totalSeats)
  // Over all seats, so a big hall counts more than a small one.
  const fill = seats === 0 ? 0 : (sold / seats) * 100

  const cards = [
    { label: 'Müüdud piletid', value: String(sold), note: `kokku ${seats} kohast` },
    { label: 'Keskmine täituvus', value: formatPercent(Math.round(fill)), note: eventCount(held.length) },
    { label: 'Müügitulu', value: formatPrice(sum(stats, s => s.revenue)), note: 'kõik üritused' },
    { label: 'Sisse pääsenud', value: String(sum(stats, s => s.checkedIn)), note: 'kontrollitud piletid' },
    ...(cancelled > 0
      ? [{
          label: 'Tagastatud',
          value: formatPrice(sum(stats, s => s.refundedTotal)),
          note: `${formatTicketCount(sum(stats, s => s.refunded))} · ${eventCount(cancelled)} tühistatud`,
        }]
      : []),
  ]

  return (
    <dl className="stats-summary">
      {cards.map(card => (
        <div key={card.label} className="stats-card">
          <dt className="stats-card-label">{card.label}</dt>
          <dd className="stats-card-value tabular">{card.value}</dd>
          <dd className="stats-card-note">{card.note}</dd>
        </div>
      ))}
    </dl>
  )
}

interface FillByEventProps {
  stats: EventStatsDto[]
  eventsById: Map<number, EventDto>
}

/**
 * One row per event: name and date, a stacked bar (sold | reserved | free), fill % and sold / total,
 * with the reserved count after it when there are any.
 */
function FillByEvent({ stats, eventsById }: FillByEventProps) {
  const share = (part: number, total: number) => (total === 0 ? '0%' : `${(part / total) * 100}%`)

  return (
    <Card size="3" asChild>
      <section className="fill-card" aria-labelledby="fill-heading">
        <div className="fill-card-header">
          <Heading as="h2" size="5" id="fill-heading">Täituvus ürituste kaupa</Heading>
          <ul className="fill-legend">
            <li><span className="fill-swatch fill-swatch--sold" aria-hidden="true" />Müüdud</li>
            <li><span className="fill-swatch fill-swatch--reserved" aria-hidden="true" />Broneeritud</li>
            <li><span className="fill-swatch fill-swatch--free" aria-hidden="true" />Vaba</li>
          </ul>
        </div>

        {/* Scrolls sideways on narrow screens instead of squashing the bars. */}
        <div className="fill-scroll">
          <ul className="fill-rows">
            {stats.map(s => {
              const event = eventsById.get(s.eventId)
              return (
                <li key={s.eventId} className="fill-row">
                  <div className="fill-row-name">
                    <span className="fill-row-title">{s.name}</span>
                    {event && (
                      <span className="fill-row-when tabular">
                        {formatWeekdayDate(event.startsAt)} · {event.hallName}
                      </span>
                    )}
                  </div>
                  {s.status === 'Cancelled' ? (
                    // Its sold seats were all refunded, so a fill bar would show an audience that
                    // isn't coming; what was refunded is shown instead.
                    <span className="fill-row-cancelled tabular">
                      <Badge color="red">Tühistatud</Badge>
                      {s.refunded === 0
                        ? 'pileteid polnud müüdud'
                        : `${formatTicketCount(s.refunded)} tagastatud · ${formatPrice(s.refundedTotal)}`}
                    </span>
                  ) : (
                    <>
                      <div
                        className="fill-bar"
                        role="img"
                        aria-label={`${s.sold} müüdud, ${s.reserved} broneeritud, ${s.free} vaba`}
                      >
                        {s.sold > 0 && <span className="fill-bar-sold" style={{ width: share(s.sold, s.totalSeats) }} />}
                        {s.reserved > 0 && (
                          <span className="fill-bar-reserved" style={{ width: share(s.reserved, s.totalSeats) }} />
                        )}
                      </div>
                      <span className="fill-row-percent tabular">{formatPercent(Math.round(s.fillPercent))}</span>
                      <span className="fill-row-count tabular">
                        <span>{s.sold} / {s.totalSeats}</span>
                        {s.reserved > 0 && <span className="fill-row-reserved">+{s.reserved} broneeritud</span>}
                      </span>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </section>
    </Card>
  )
}

/** The table with its header; the rows come from the caller (real ones or skeletons). */
function StatsTable({ children }: { children: ReactNode }) {
  return (
    // minWidth 0 lets the table scroll sideways inside the grid on narrow screens.
    <Table.Root variant="surface" className="admin-table" style={{ minWidth: 0 }}>
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>Üritus</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">Müüdud</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">Broneeritud</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">Vabu</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">Kasutatud</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">Täituvus</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">Tulu</Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>{children}</Table.Body>
    </Table.Root>
  )
}

interface EventStatsCardProps {
  eventId: number
  onLoaded: (stats: EventStatsDto) => void
}

/** Fresh figures of one event from GET /api/events/{id}/stats. */
function EventStatsCard({ eventId, onLoaded }: EventStatsCardProps) {
  // Each keyed by eventId, so a quick switch to another event never shows the previous one's data.
  const [stats, setStats] = useState<EventStatsDto | null>(null)
  const [error, setError] = useState<{ eventId: number; message: string } | null>(null)
  // Always calls the latest onLoaded, without refetching when it changes.
  const handleLoaded = useEffectEvent(onLoaded)

  useEffect(() => {
    let cancelled = false
    apiFetch<EventStatsDto>(`/api/events/${eventId}/stats`)
      .then(data => {
        if (cancelled) return
        setStats(data)
        handleLoaded(data)
      })
      .catch(err => { if (!cancelled) setError({ eventId, message: errorMessage(err) }) })
    return () => { cancelled = true }
  }, [eventId])

  const current = stats?.eventId === eventId ? stats : null
  const currentError = error?.eventId === eventId ? error.message : null

  return (
    <Card size="3" asChild>
      <section aria-labelledby="event-stats-heading" aria-busy={!current && !currentError}>
        {currentError ? (
          <ErrorCallout message={currentError} />
        ) : !current ? (
          <>
            <VisuallyHidden role="status">Laen ürituse statistikat…</VisuallyHidden>
            <Heading as="h2" size="5" mb="4" id="event-stats-heading">
              <Skeleton width="70%" height="28px" />
            </Heading>
            <DataList.Root aria-hidden="true">
              {Array.from({ length: 7 }, (_, i) => (
                <DataList.Item key={i}>
                  <DataList.Label><Skeleton width="6rem" height="16px" /></DataList.Label>
                  <DataList.Value><Skeleton width="4rem" height="16px" /></DataList.Value>
                </DataList.Item>
              ))}
            </DataList.Root>
          </>
        ) : (
          <>
            <Heading as="h2" size="5" mb="4" id="event-stats-heading">{current.name}</Heading>
            {current.status === 'Cancelled' && (
              <Callout.Root color="red" size="1" mb="4">
                <Callout.Icon><i className="ti ti-calendar-x" aria-hidden="true" /></Callout.Icon>
                <Callout.Text>Üritus on tühistatud, kõik piletid on tagastatud.</Callout.Text>
              </Callout.Root>
            )}
            {/* Sold, reserved and free are in the donut's legend. */}
            <SeatSplitDonut stats={current} />
            <DataList.Root mt="4">
              <StatItem label="Kohti kokku" value={current.totalSeats} />
              <StatItem label="Täituvus" value={formatPercent(current.fillPercent)} />
              <StatItem label="Kasutatud" value={`${current.checkedIn} / ${current.sold}`} />
              <StatItem label="Tulu" value={formatPrice(current.revenue)} />
              {current.refunded > 0 && (
                <StatItem
                  label="Tagastatud"
                  value={`${formatTicketCount(current.refunded)} · ${formatPrice(current.refundedTotal)}`}
                />
              )}
            </DataList.Root>
          </>
        )}
      </section>
    </Card>
  )
}

function StatItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <DataList.Item>
      <DataList.Label minWidth="8rem">{label}</DataList.Label>
      <DataList.Value className="tabular">{value}</DataList.Value>
    </DataList.Item>
  )
}
