import { useEffect, useState } from 'react'
import { Button, Container, Flex, Grid, Heading, Section, Skeleton, VisuallyHidden } from '@radix-ui/themes'
import { apiFetch } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import type { EventDto } from '../api/types.ts'
import EmptyState from '../components/EmptyState.tsx'
import ErrorCallout from '../components/ErrorCallout.tsx'
import EventCard from '../components/EventCard.tsx' // also loads EventCard.css, used by the skeleton
import EventsHero from '../components/EventsHero.tsx'
import './Events.css'

const EVENT_GRID_COLUMNS = { initial: '1', sm: '2', md: '3' } as const

const LIST_ID = 'uritused'

/** Category filter from the design. Events have no category yet, so only "Kõik" can be chosen. */
const CATEGORIES = [
  { label: 'Kõik', available: true },
  { label: 'Kontserdid', available: false },
  { label: 'Teater', available: false },
  { label: 'Stand-up', available: false },
  { label: 'Kino', available: false },
]

function CategoryFilter() {
  return (
    // Phones: one row that scrolls sideways (Events.css); wider screens wrap.
    <Flex role="group" aria-label="Kategooria" gap="2" wrap={{ initial: 'nowrap', sm: 'wrap' }} className="category-filter">
      {CATEGORIES.map(({ label, available }) => (
        <Button
          key={label}
          type="button"
          radius="full"
          variant={label === 'Kõik' ? 'solid' : 'outline'}
          color={label === 'Kõik' ? undefined : 'gray'}
          highContrast={label !== 'Kõik'}
          aria-pressed={label === 'Kõik'}
          disabled={!available}
        >
          {label}
        </Button>
      ))}
    </Flex>
  )
}

/** Placeholder with the same shape as EventCard, shown while the list loads. */
function EventCardSkeleton() {
  return (
    <div className="event-card">
      <Skeleton className="event-card-image" />
      <div className="event-card-body">
        <Skeleton width="70%" height="24px" />
        <Skeleton width="50%" height="18px" />
        <div className="event-card-footer">
          <Skeleton width="35%" height="20px" />
          <Skeleton width="104px" height="40px" />
        </div>
      </div>
    </div>
  )
}

export default function Events() {
  const [events, setEvents] = useState<EventDto[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    apiFetch<EventDto[]>('/api/events')
      .then((data) => {
        if (cancelled) return
        // The API also returns past events (after the upcoming ones); those can't be booked.
        const now = Date.now()
        setEvents(data.filter((e) => new Date(e.startsAt).getTime() > now))
      })
      .catch((err) => { if (!cancelled) setError(errorMessage(err)) })
    return () => { cancelled = true }
  }, [])

  return (
    <>
      <EventsHero listId={LIST_ID} />
      <Container size="4" px="4">
        <Section size="2">
          {/* Phones: heading above the chips, which then get the full width. */}
          <Flex
            direction={{ initial: 'column', sm: 'row' }}
            align={{ initial: 'stretch', sm: 'end' }}
            justify="between"
            gap="4"
            // nowrap on phones: a wrapping column would size to the chips' full width.
            wrap={{ initial: 'nowrap', sm: 'wrap' }}
            mb="5"
          >
            {/* tabIndex -1: "Vaata üritusi" moves focus here. */}
            <Heading as="h2" size="7" id={LIST_ID} tabIndex={-1} className="events-list-heading">
              Tulevased üritused
            </Heading>
            <CategoryFilter />
          </Flex>

          {error && <ErrorCallout message={error} />}

          {!error && events === null && (
            <>
              <VisuallyHidden role="status">Laen üritusi…</VisuallyHidden>
              <Grid columns={EVENT_GRID_COLUMNS} gap="4" aria-hidden="true">
                <EventCardSkeleton />
                <EventCardSkeleton />
                <EventCardSkeleton />
              </Grid>
            </>
          )}

          {events?.length === 0 && (
            <EmptyState
              image="/img/seats/seat_red_free.gif"
              headingAs="h3"
              title="Üritusi pole"
              text="Praegu pole ühtegi eelseisvat üritust."
            />
          )}

          {events && events.length > 0 && (
            <Grid columns={EVENT_GRID_COLUMNS} gap="4">
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </Grid>
          )}
        </Section>
      </Container>
    </>
  )
}
