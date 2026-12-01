import { useState } from 'react'
import { Badge, Button, VisuallyHidden } from '@radix-ui/themes'
import { Link as RouterLink } from 'react-router'
import type { EventDto } from '../api/types.ts'
import { defaultEventImage } from '../utils/defaultEventImage.ts'
import { hallTypeInfo } from '../utils/hallType.ts'
import { formatDateTime, formatDay, formatMonthShort, formatPrice, formatWeekdayTime } from '../utils/format.ts'
import './EventCard.css'

export default function EventCard({ event }: { event: EventDto }) {
  const cancelled = event.status === 'Cancelled'
  // Fall back to the default picture when there is no URL or it fails to load.
  const [imageFailed, setImageFailed] = useState(false)
  const useDefault = !event.imageUrl || imageFailed

  return (
    <article className="event-card">
      <div className="event-card-media">
        <img
          className="event-card-image"
          src={useDefault ? defaultEventImage(event.hallType) : event.imageUrl!}
          alt=""
          width={384}
          height={216}
          onError={() => setImageFailed(true)}
        />
        {/* Hidden from screen readers: they get the full date in the meta line. */}
        <Badge color="ruby" variant="solid" size="2" className="event-card-date" aria-hidden="true">
          <span className="event-card-date-day tabular">{formatDay(event.startsAt)}</span>
          <span className="event-card-date-month">{formatMonthShort(event.startsAt)}</span>
        </Badge>
        {cancelled && (
          <Badge color="red" variant="solid" size="2" className="event-card-cancelled">Tühistatud</Badge>
        )}
      </div>

      <div className="event-card-body">
        <p className="event-type-label">{hallTypeInfo(event.hallType).label}</p>
        {/* h3: the cards sit under the page's "Tulevased üritused" h2. */}
        <h3 className="event-card-title">{event.name}</h3>
        <p className="event-card-meta">
          {/* "L 19:00" on screen; the badge and this short form say the date only visually,
              so screen readers get the full date instead. */}
          <time dateTime={event.startsAt}>
            <span aria-hidden="true">{formatWeekdayTime(event.startsAt)}</span>
            <VisuallyHidden>{formatDateTime(event.startsAt)}</VisuallyHidden>
          </time>
          <span aria-hidden="true"> · </span>
          {event.hallName}
        </p>

        <div className="event-card-footer">
          <span className="event-card-price tabular">Alates {formatPrice(event.price)}</span>
          {/* A cancelled event's page only says it's off, so the button doesn't offer seats. */}
          <Button asChild size="3" variant={cancelled ? 'soft' : 'solid'} color={cancelled ? 'gray' : undefined}>
            <RouterLink
              to={`/events/${event.id}`}
              aria-label={cancelled ? `Vaata: ${event.name} (tühistatud)` : `Vali koht: ${event.name}`}
            >
              {cancelled ? 'Vaata' : 'Vali koht'}
            </RouterLink>
          </Button>
        </div>
      </div>
    </article>
  )
}
