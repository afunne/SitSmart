import { useRef, useState, type KeyboardEvent } from 'react'
import { VisuallyHidden } from '@radix-ui/themes'
import type { HallType, SeatDto } from '../api/types.ts'
import { SEAT_STATE_TEXT, rowLabel, seatName } from '../utils/format.ts'
import { hallTypeInfo } from '../utils/hallType.ts'
import '../styles/seatmap.css'

const SEAT_IMG = '/img/seats'
const STAGE_IMG = '/img/stage'

/** Same breakpoint as the 32px seats in seatmap.css. */
const PHONE_MEDIA = '(max-width: 767px)'

/** Sold seats get a cat; which one depends only on the seat's position (see soldCat). */
const CATS = ['white', 'siamese', 'grey', 'ginger', 'black', 'tabby'] as const

/** Rows 1–2 (A and B) are the royal seats. */
const ROYAL_ROWS = 2

const HINT_ID = 'seatmap-hint'

/** Arrow keys: the step they take through the grid, as [rows, seats] in screen order. */
const ARROW_STEPS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

interface SeatMapProps {
  rows: number
  seatsPerRow: number
  seats: SeatDto[]
  onSeatClick: (seat: SeatDto) => void
  /** Picks the stage picture under the seats (and its alt); a theatre stage when missing. */
  hallType?: HallType
  /** Seats that just changed (e.g. another buyer took them); they pulse briefly. */
  changedSeatIds?: Set<number>
}

/**
 * The same seat always shows the same cat. rowCharCode is the code of the row letter
 * ("A" = 65); past Z it simply keeps counting, which is all the formula needs.
 */
function soldCat(row: number, number: number): (typeof CATS)[number] {
  const rowCharCode = 64 + row
  return CATS[(number * 7 + rowCharCode) % CATS.length]
}

function seatImage(seat: SeatDto): string {
  const style = seat.row <= ROYAL_ROWS ? 'royal' : 'red'
  switch (seat.state) {
    case 'Free':
      return `${SEAT_IMG}/seat_${style}_free.gif`
    case 'Mine':
      return `${SEAT_IMG}/seat_${style}_mine.gif`
    case 'Reserved':
      return `${SEAT_IMG}/seat_${style}_reserved.gif`
    case 'Sold':
      return `${SEAT_IMG}/seat_${style}_sold_${soldCat(seat.row, seat.number)}.gif`
  }
}

const LEGEND: { src: string; label: string }[] = [
  { src: `${SEAT_IMG}/seat_red_free.gif`, label: 'Vaba' },
  { src: `${SEAT_IMG}/seat_red_mine.gif`, label: 'Sinu valik' },
  { src: `${SEAT_IMG}/seat_red_reserved.gif`, label: 'Broneeritud (popcorn hoiab kohta)' },
  { src: `${SEAT_IMG}/seat_red_sold_ginger.gif`, label: 'Müüdud (kass istub)' },
  // The royal seats look different, so the legend says which rows they are: "VIP read A-B".
  { src: `${SEAT_IMG}/seat_royal_free.gif`, label: `VIP read A-${rowLabel(ROYAL_ROWS)}` },
]

export default function SeatMap({
  rows,
  seatsPerRow,
  seats,
  onSeatClick,
  hallType,
  changedSeatIds,
}: SeatMapProps) {
  // 480 × 120, and the same stage at 240 × 60 for phones.
  const stage = hallTypeInfo(hallType)
  const stageSrc = `${STAGE_IMG}/front_${stage.stage}_480px.gif`
  const stageSmallSrc = `${STAGE_IMG}/front_${stage.stage}_240px.gif`

  const byPosition = new Map(seats.map((seat) => [`${seat.row}-${seat.number}`, seat]))

  // Row A is closest to the stage, which is at the bottom, so rows are drawn last to first.
  const rowNumbers = Array.from({ length: rows }, (_, i) => rows - i)
  const seatNumbers = Array.from({ length: seatsPerRow }, (_, i) => i + 1)

  // The seats in screen order; null where a hall has no seat at that spot.
  const grid = rowNumbers.map((row) => seatNumbers.map((number) => byPosition.get(`${row}-${number}`) ?? null))

  // Roving tabindex: Tab reaches only one seat (the last one focused, at first the first free one),
  // the arrow keys move between seats. Taken seats can be focused too, so the whole hall can be
  // explored, but they don't react to Enter/Space or a click.
  const [activeId, setActiveId] = useState<number | null>(null)
  const firstSeat = seats.find((s) => s.state === 'Free') ?? grid.flat().find((s) => s !== null)
  const tabStopId = activeId !== null && seats.some((s) => s.seatId === activeId) ? activeId : firstSeat?.seatId
  const seatButtons = useRef(new Map<number, HTMLButtonElement>())

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = Number((e.target as HTMLElement).dataset.seatId)
    if (!from) return
    let r = grid.findIndex((row) => row.some((s) => s?.seatId === from))
    if (r < 0) return
    let c = grid[r].findIndex((s) => s?.seatId === from)

    let target: SeatDto | null = null
    const step = ARROW_STEPS[e.key]
    if (step) {
      // Skips spots without a seat; stays put at the edge of the hall.
      for (r += step[0], c += step[1]; r >= 0 && r < grid.length && c >= 0 && c < seatsPerRow; r += step[0], c += step[1]) {
        if (grid[r][c]) {
          target = grid[r][c]
          break
        }
      }
    } else if (e.key === 'Home') {
      target = grid[r].find((s) => s !== null) ?? null
    } else if (e.key === 'End') {
      target = grid[r].findLast((s) => s !== null) ?? null
    } else {
      return
    }

    e.preventDefault() // no page scrolling
    if (target) seatButtons.current.get(target.seatId)?.focus() // onFocus moves the tab stop
  }

  return (
    <div className="seatmap">
      <VisuallyHidden id={HINT_ID}>
        Liigu kohtade vahel nooleklahvidega. Enter või tühik valib koha või tühistab sinu valiku.
      </VisuallyHidden>
      <div className="seatmap-scroll">
        <div
          className="seatmap-hall"
          role="group"
          aria-label="Saaliplaan"
          aria-describedby={HINT_ID}
          onKeyDown={handleKeyDown}
        >
          {rowNumbers.map((row, r) => {
            const label = rowLabel(row)
            return (
              <div key={row} className="seatmap-row">
                {/* Hidden from screen readers: every seat's own label already names the row. */}
                <span className="seatmap-row-label" aria-hidden="true">{label}</span>
                {grid[r].map((seat, c) => {
                  if (!seat) {
                    return <span key={c} className="seat seat--empty" />
                  }

                  const taken = seat.state === 'Reserved' || seat.state === 'Sold'
                  const changed = changedSeatIds?.has(seat.seatId) ?? false
                  return (
                    <button
                      key={seat.seatId}
                      ref={(el) => {
                        if (el) seatButtons.current.set(seat.seatId, el)
                        else seatButtons.current.delete(seat.seatId)
                      }}
                      type="button"
                      data-seat-id={seat.seatId}
                      className={changed ? 'seat seat--changed' : 'seat'}
                      tabIndex={seat.seatId === tabStopId ? 0 : -1}
                      // aria-disabled, not disabled: taken seats stay focusable for the arrow keys.
                      aria-disabled={taken || undefined}
                      // A toggle on free seats and ours: pressed = held by me.
                      aria-pressed={taken ? undefined : seat.state === 'Mine'}
                      aria-label={`${seatName(seat.row, seat.number)}, ${SEAT_STATE_TEXT[seat.state]}`}
                      onFocus={() => setActiveId(seat.seatId)}
                      onClick={() => { if (!taken) onSeatClick(seat) }}
                    >
                      <img src={seatImage(seat)} alt="" width={48} height={48} draggable={false} />
                    </button>
                  )
                })}
                <span className="seatmap-row-label" aria-hidden="true">{label}</span>
              </div>
            )
          })}

          <div className="seatmap-stage">
            <picture>
              <source media={PHONE_MEDIA} srcSet={stageSmallSrc} width={240} height={60} />
              <img src={stageSrc} alt={stage.stageAlt} width={480} height={120} />
            </picture>
          </div>
        </div>
      </div>

      <ul className="seatmap-legend">
        {LEGEND.map(({ src, label }) => (
          <li key={label}>
            <img src={src} alt="" width={32} height={32} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  )
}
