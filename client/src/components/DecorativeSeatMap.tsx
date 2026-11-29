import './DecorativeSeatMap.css'

/** The pixel seat map's layout, back row first: F free, R reserved, M mine, S sold. */
const SEAT_ROWS = ['FFRRFFF', 'FSSFMMF', 'FFFFFSF', 'SFFRFFF']

const SEAT_IMAGES: Record<string, string> = {
  F: '/img/seats/seat_red_free.gif',
  R: '/img/seats/seat_red_reserved.gif',
  M: '/img/seats/seat_red_mine.gif',
}

/** A sold seat shows the cat sitting in it; these take turns so the map looks varied. */
const SOLD_CATS = ['black', 'ginger', 'grey', 'siamese', 'tabby', 'white']

function seatImage(code: string, row: number, seat: number): string {
  if (code === 'S') return `/img/seats/seat_red_sold_${SOLD_CATS[(seat * 5 + row * 3) % SOLD_CATS.length]}.gif`
  return SEAT_IMAGES[code]
}

/**
 * Decorative pixel seat map: 4 rows of 7 seats with the stage under them (events hero, login page).
 * Hidden from screen readers: the pictures say nothing the text around them doesn't.
 * className adds the caller's own frame, e.g. a panel.
 */
export default function DecorativeSeatMap({ className }: { className?: string }) {
  return (
    <div className={className ? `deco-seatmap ${className}` : 'deco-seatmap'} aria-hidden="true">
      {SEAT_ROWS.map((row, r) => (
        <div key={r} className="deco-seatmap-row">
          {[...row].map((code, s) => (
            <img key={s} src={seatImage(code, r, s)} alt="" width={48} height={48} className="deco-seatmap-seat" />
          ))}
        </div>
      ))}
      <img src="/img/stage/front_theatre_240px.gif" alt="" width={240} height={60} className="deco-seatmap-stage" />
    </div>
  )
}
