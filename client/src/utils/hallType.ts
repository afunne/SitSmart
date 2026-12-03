// Everything the client shows for a hall type, in one place: the admin select and table, the event
// card label, the Events page filter and the seat map's stage picture.

import type { HallType } from '../api/types.ts'

interface HallTypeInfo {
  /** Name in the admin select and table, and the label on event cards (shown in capitals by CSS). */
  label: string
  /** The Events page filter chip, which names a group of events. */
  filterLabel: string
  /** Part of the stage file names: /img/stage/front_<stage>_480px.gif and _240px.gif. */
  stage: string
  /** alt of the stage picture under the seat map. */
  stageAlt: string
}

export const HALL_TYPE_INFO: Record<HallType, HallTypeInfo> = {
  Theatre: { label: 'Teater', filterLabel: 'Teater', stage: 'theatre', stageAlt: 'Lava' },
  Cinema: { label: 'Kino', filterLabel: 'Kino', stage: 'cinema', stageAlt: 'Kinoekraan' },
  Concert: { label: 'Kontsert', filterLabel: 'Kontserdid', stage: 'concert', stageAlt: 'Kontserdilava' },
  StandUp: { label: 'Stand-up', filterLabel: 'Stand-up', stage: 'standup', stageAlt: 'Stand-up lava' },
}

/** In the order the admin select lists them. */
export const HALL_TYPES: HallType[] = ['Theatre', 'Cinema', 'Concert', 'StandUp']

/** A hall without a type (or one this client doesn't know yet) is shown as a theatre, like the API's default. */
export function hallTypeInfo(type: HallType | undefined): HallTypeInfo {
  // hasOwn: "constructor" is found on every object.
  return type && Object.hasOwn(HALL_TYPE_INFO, type) ? HALL_TYPE_INFO[type] : HALL_TYPE_INFO.Theatre
}
