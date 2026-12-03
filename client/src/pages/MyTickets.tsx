import { useEffect, useState } from 'react'
import { Box, Button, Container, Grid, Heading, Section, Tabs, VisuallyHidden } from '@radix-ui/themes'
import { Link as RouterLink } from 'react-router'
import { isTicket, listOf } from '../api/checks.ts'
import { apiFetch } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import type { TicketDto, TicketStatus } from '../api/types.ts'
import EmptyState from '../components/EmptyState.tsx'
import ErrorCallout from '../components/ErrorCallout.tsx'
import TicketCard, { TicketCardSkeleton } from '../components/TicketCard.tsx'

const TICKET_GRID_COLUMNS = { initial: '1', md: '2' } as const

type TabKey = 'today' | 'upcoming' | 'used' | 'expired'

/** The tabs by ticket status (TicketDto.status from the API), in this order. Tickets of a
 *  cancelled event are no longer valid either, so they go under "Aegunud". */
const TABS: { key: TabKey; statuses: TicketStatus[]; label: string; empty: string; image: string; findMore: boolean }[] = [
  { key: 'today', statuses: ['Active'], label: 'Täna', empty: 'Tänaseid pileteid pole', image: '/img/seats/seat_red_free.gif', findMore: true },
  { key: 'upcoming', statuses: ['Upcoming'], label: 'Tulevased', empty: 'Tulevasi pileteid pole', image: '/img/seats/seat_red_mine.gif', findMore: true },
  { key: 'used', statuses: ['Used'], label: 'Kasutatud', empty: 'Kasutatud pileteid pole', image: '/img/seats/seat_red_sold_tabby.gif', findMore: false },
  { key: 'expired', statuses: ['Expired', 'Cancelled'], label: 'Aegunud', empty: 'Aegunud pileteid pole', image: '/img/seats/seat_red_reserved.gif', findMore: false },
]

export default function MyTickets() {
  const [tickets, setTickets] = useState<TicketDto[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Null until the user picks a tab; until then the default below.
  const [pickedTab, setPickedTab] = useState<TabKey | null>(null)

  useEffect(() => {
    let cancelled = false
    apiFetch('/api/tickets/my', { check: listOf(isTicket) })
      .then((data) => { if (!cancelled) setTickets(data) })
      .catch((err) => { if (!cancelled) setError(errorMessage(err)) })
    return () => { cancelled = true }
  }, [])

  // The API sorts them (upcoming events first, then past ones); filtering keeps that order.
  const withStatus = (statuses: TicketStatus[]) => tickets?.filter((t) => statuses.includes(t.status)) ?? []

  // Today's tickets are the ones needed at the door, so they open first when there are any.
  const tab = pickedTab ?? (withStatus(['Active']).length > 0 ? 'today' : 'upcoming')

  return (
    <Container size="4" px="4">
      <Section size="2">
        {/* When printing, ticket.css hides everything but the tickets themselves. */}
        <Heading as="h1" size="8" mb="5" className="ticket-print-hidden">Minu piletid</Heading>

        {error && <ErrorCallout message={error} />}

        {!error && tickets === null && (
          <>
            <VisuallyHidden role="status">Laen pileteid…</VisuallyHidden>
            <Grid columns={TICKET_GRID_COLUMNS} gap="4" aria-hidden="true">
              <TicketCardSkeleton />
              <TicketCardSkeleton />
            </Grid>
          </>
        )}

        {tickets?.length === 0 && (
          <EmptyState
            image="/img/seats/seat_red_sold_white.gif"
            title="Sul pole veel pileteid"
            text="Ostetud piletid ilmuvad siia koos QR-koodiga."
            action={<FindEventsButton />}
          />
        )}

        {tickets && tickets.length > 0 && (
          <Tabs.Root value={tab} onValueChange={(value) => setPickedTab(value as TabKey)}>
            <Tabs.List size="2" className="ticket-tabs ticket-print-hidden">
              {TABS.map(({ key, statuses, label }) => (
                <Tabs.Trigger key={key} value={key}>
                  {label} ({withStatus(statuses).length})
                </Tabs.Trigger>
              ))}
            </Tabs.List>

            {/* Radix renders only the open tab's content, so printing prints just that tab. */}
            {TABS.map(({ key, statuses, empty, image, findMore }) => {
              const list = withStatus(statuses)
              return (
                <Tabs.Content key={key} value={key}>
                  <Box pt="5">
                    {list.length === 0 ? (
                      <EmptyState image={image} title={empty} action={findMore ? <FindEventsButton /> : undefined} />
                    ) : (
                      <>
                        <Grid columns={TICKET_GRID_COLUMNS} gap="4">
                          {list.map((ticket) => (
                            <TicketCard key={ticket.id} ticket={ticket} />
                          ))}
                        </Grid>
                        <Box mt="5" className="ticket-print-hidden">
                          <Button size="3" onClick={() => window.print()}>
                            <i className="ti ti-printer" aria-hidden="true" /> Prindi
                          </Button>
                        </Box>
                      </>
                    )}
                  </Box>
                </Tabs.Content>
              )
            })}
          </Tabs.Root>
        )}
      </Section>
    </Container>
  )
}

function FindEventsButton() {
  return (
    <Button asChild size="3">
      <RouterLink to="/">Vaata üritusi</RouterLink>
    </Button>
  )
}
