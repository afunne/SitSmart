// Pixel-art picture for an event that has no image of its own, chosen by the hall type.

import type { HallType } from '../api/types.ts'

const IMAGES: Record<HallType, string> = {
  Theatre: '/img/events/event_default_theatre.gif',
  Cinema: '/img/events/event_default_cinema.gif',
  Concert: '/img/events/event_default_concert.gif',
  StandUp: '/img/events/event_default_standup.gif',
}

/** The default picture for a hall type; theatre when it is missing or unknown. */
export function defaultEventImage(hallType?: HallType): string {
  return hallType && Object.hasOwn(IMAGES, hallType) ? IMAGES[hallType] : IMAGES.Theatre
}
