import { useState } from 'react'
import { Badge, Button, VisuallyHidden } from '@radix-ui/themes'
import { Link as RouterLink } from 'react-router'
import type { EventDto } from '../api/types.ts'
import { defaultEventImage } from '../utils/defaultEventImage.ts'
import { formatDateTime, formatDay, formatMonthShort, formatPrice, formatWeekdayTime } from '../utils/format.ts'
import './EventCard.css'

export default function EventCard({ event }: { event: EventDto }) {
  // Fall back to the default picture when there is no URL or it fails to load.
  const [imageFailed, setImageFailed] = useState(false)
  const useDefault = !event.imageUrl || imageFailed

  return (
    <article className="event-card">
      <div className="event-card-media">
        <img
          className="event-card-image"
          // TODO(#40): pass event.hallType once the API returns it.
          src={useDefault ? defaultEventImage() : event.imageUrl!}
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
      </div>

      <div className="event-card-body">
        {/* TODO(#40): type label (KONTSERT / TEATER / STAND-UP / FILM) once the API returns the hall type. */}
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
          <Button asChild size="3">
            <RouterLink to={`/events/${event.id}`} aria-label={`Vali koht: ${event.name}`}>
              Vali koht
            </RouterLink>
          </Button>
        </div>
      </div>
    </article>
  )
}
