import { useEffect, useState } from 'react'
import { Button, Container, Flex, Grid, Heading, Section, Skeleton, VisuallyHidden } from '@radix-ui/themes'
import { isEvent, listOf } from '../api/checks.ts'
import { apiFetch } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import type { EventDto, HallType } from '../api/types.ts'
import EmptyState from '../components/EmptyState.tsx'
import ErrorCallout from '../components/ErrorCallout.tsx'
import EventCard from '../components/EventCard.tsx' // also loads EventCard.css, used by the skeleton
import EventsHero from '../components/EventsHero.tsx'
import { HALL_TYPE_INFO } from '../utils/hallType.ts'
import './Events.css'

const EVENT_GRID_COLUMNS = { initial: '1', sm: '2', md: '3' } as const

const LIST_ID = 'uritused'

/** The filter chips in the design's order; null = all events. */
const CATEGORIES: { type: HallType | null; label: string }[] = [
  { type: null, label: 'Kõik' },
  ...(['Concert', 'Theatre', 'StandUp', 'Cinema'] as const).map((type) => ({ type, label: HALL_TYPE_INFO[type].filterLabel })),
]

interface CategoryFilterProps {
  value: HallType | null
  onChange: (type: HallType | null) => void
}

/** Toggle buttons: the chosen one is solid and aria-pressed, the others outlined. */
function CategoryFilter({ value, onChange }: CategoryFilterProps) {
  return (
    // Phones: one row that scrolls sideways (Events.css); wider screens wrap.
    <Flex role="group" aria-label="Kategooria" gap="2" wrap={{ initial: 'nowrap', sm: 'wrap' }} className="category-filter">
      {CATEGORIES.map(({ type, label }) => {
        const active = type === value
        return (
          <Button
            key={label}
            type="button"
            radius="full"
            variant={active ? 'solid' : 'outline'}
            color={active ? undefined : 'gray'}
            highContrast={!active}
            aria-pressed={active}
            onClick={() => onChange(type)}
          >
            {label}
          </Button>
        )
      })}
    </Flex>
  )
}

/** "Teater: 1 üritus", read out after a chip is picked. The chip's name keeps two picks with the
    same count from being the same text, which screen readers may not repeat. */
function announceText(label: string, count: number): string {
  return `${label}: ${count === 0 ? 'üritusi pole' : count === 1 ? '1 üritus' : `${count} üritust`}`
}

/** Placeholder with the same shape as EventCard, shown while the list loads. */
function EventCardSkeleton() {
  return (
    <div className="event-card">
      <Skeleton className="event-card-image" />
      <div className="event-card-body">
        <Skeleton width="25%" height="14px" />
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
  const [category, setCategory] = useState<HallType | null>(null)
  // Set only when a chip is picked, so loading the page doesn't announce anything.
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    let cancelled = false
    apiFetch('/api/events', { check: listOf(isEvent) })
      .then((data) => {
        if (cancelled) return
        // The API also returns past events (after the upcoming ones); those can't be booked.
        const now = Date.now()
        setEvents(data.filter((e) => new Date(e.startsAt).getTime() > now))
      })
      .catch((err) => { if (!cancelled) setError(errorMessage(err)) })
    return () => { cancelled = true }
  }, [])

  const shown = events && category ? events.filter((e) => e.hallType === category) : events

  const pickCategory = (type: HallType | null) => {
    setCategory(type)
    if (!events) return
    const label = CATEGORIES.find((c) => c.type === type)?.label ?? ''
    setAnnouncement(announceText(label, type ? events.filter((e) => e.hallType === type).length : events.length))
  }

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
            <CategoryFilter value={category} onChange={pickCategory} />
          </Flex>

          <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>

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

          {shown?.length === 0 && (
            <EmptyState
              image="/img/seats/seat_red_free.gif"
              headingAs="h3"
              title="Üritusi pole"
              text={category
                ? 'Selles kategoorias pole praegu ühtegi eelseisvat üritust.'
                : 'Praegu pole ühtegi eelseisvat üritust.'}
              action={category && (
                <Button size="3" variant="outline" color="gray" highContrast onClick={() => pickCategory(null)}>
                  Näita kõiki üritusi
                </Button>
              )}
            />
          )}

          {shown && shown.length > 0 && (
            <Grid columns={EVENT_GRID_COLUMNS} gap="4">
              {shown.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </Grid>
          )}
        </Section>
      </Container>
    </>
  )
}
