import { Text } from '@radix-ui/themes'
import type { CheckInResultDto, TicketCheckDto, TicketCheckResult } from '../api/types.ts'
import { formatDateTime, formatTime, rowLabel, seatName } from '../utils/format.ts'
import './CheckInResultCard.css'

/** What a check or a check-in ended with; Controller.tsx makes one from the API's answer. */
export type CheckResult =
  // GET check: the ticket looked up, not used yet; its result decides the color.
  | { kind: 'preview'; ticket: TicketCheckDto }
  | { kind: 'allowed'; ticket: CheckInResultDto }
  | { kind: 'used'; code: string; usedAt?: string }
  // 409 with reason "Cancelled": the event isn't taking place and the ticket was refunded.
  | { kind: 'cancelled'; code: string }
  | { kind: 'unknown'; code: string }
  // 422: a valid ticket outside its entry window; message is the API's ("Liiga vara - …").
  | { kind: 'early' | 'expired'; code: string; message: string }

/** Green, red, amber or grey card; each has its own icon and word, so the result doesn't rely on color. */
export default function CheckInResultCard({ result }: { result: CheckResult }) {
  switch (result.kind) {
    case 'preview':
      return <TicketPreview ticket={result.ticket} />
    case 'allowed':
      return (
        <div className="checkin-result checkin-result--allowed">
          <span className="checkin-result-icon"><i className="ti ti-check" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">Lubatud</p>
            <Text as="p" size="3" weight="medium" className="tabular">
              Rida {rowLabel(result.ticket.row)}, koht {result.ticket.number} · märgitud kasutatuks{' '}
              {formatTime(result.ticket.usedAt)}
            </Text>
            {/* Which event the ticket is for, so a ticket for another event stands out. */}
            <Text as="p" size="2">{result.ticket.eventName} · {result.ticket.code}</Text>
          </div>
        </div>
      )
    case 'used':
      return (
        <div className="checkin-result checkin-result--used">
          <span className="checkin-result-icon"><i className="ti ti-x" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">Juba kasutatud</p>
            {result.usedAt && (
              <Text as="p" size="3" weight="medium" className="tabular">Kasutati {formatDateTime(result.usedAt)}</Text>
            )}
            <Text as="p" size="2">{result.code}</Text>
          </div>
        </div>
      )
    case 'cancelled':
      return (
        <div className="checkin-result checkin-result--cancelled">
          <span className="checkin-result-icon"><i className="ti ti-x" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">Üritus on tühistatud</p>
            <Text as="p" size="3" weight="medium">Pilet ei kehti, raha on tagastatud.</Text>
            <Text as="p" size="2">{result.code}</Text>
          </div>
        </div>
      )
    case 'unknown':
      return (
        <div className="checkin-result checkin-result--unknown">
          <span className="checkin-result-icon"><i className="ti ti-question-mark" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">Tundmatu pilet</p>
            <Text as="p" size="2">{result.code}</Text>
          </div>
        </div>
      )
    case 'early':
    case 'expired':
      return (
        <div className="checkin-result checkin-result--warning">
          <span className="checkin-result-icon"><i className="ti ti-clock" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">{result.kind === 'early' ? 'Liiga vara' : 'Pilet on aegunud'}</p>
            <Text as="p" size="3" weight="medium" className="tabular">{result.message}</Text>
            <Text as="p" size="2">{result.code}</Text>
          </div>
        </div>
      )
  }
}

/** The card's color class, icon and word for each result of GET check. */
const PREVIEW_LOOK: Record<TicketCheckResult, { modifier: string; icon: string; title: string }> = {
  CanEnter: { modifier: 'allowed', icon: 'ti-check', title: 'Kehtib' },
  AlreadyUsed: { modifier: 'used', icon: 'ti-x', title: 'Juba kasutatud' },
  Cancelled: { modifier: 'cancelled', icon: 'ti-x', title: 'Üritus on tühistatud' },
  TooEarly: { modifier: 'warning', icon: 'ti-clock', title: 'Liiga vara' },
  Expired: { modifier: 'warning', icon: 'ti-clock', title: 'Pilet on aegunud' },
}

/** A looked-up ticket before anyone lets it in: the result first, then whose ticket and where. */
function TicketPreview({ ticket }: { ticket: TicketCheckDto }) {
  const look = PREVIEW_LOOK[ticket.result]
  // The line under the word: why not, when the answer is no.
  const detail =
    ticket.result === 'AlreadyUsed' && ticket.usedAt ? `Kasutati ${formatDateTime(ticket.usedAt)}`
    : ticket.result === 'Cancelled' ? 'Pilet ei kehti, raha on tagastatud.'
    : ticket.result === 'TooEarly' || ticket.result === 'Expired' ? ticket.message
    : null

  return (
    <div className={`checkin-result checkin-result--${look.modifier}`}>
      <span className="checkin-result-icon"><i className={`ti ${look.icon}`} aria-hidden="true" /></span>
      <div className="checkin-result-text">
        <p className="checkin-result-title">{look.title}</p>
        {detail && <Text as="p" size="3" weight="medium" className="tabular">{detail}</Text>}
        <Text as="p" size="3" weight="medium">{seatName(ticket.row, ticket.number)}</Text>
        {/* Which event and hall, so a ticket for another door stands out. */}
        <Text as="p" size="2">{ticket.eventName} · {ticket.hallName}</Text>
        <Text as="p" size="2">{ticket.buyerEmail} · {ticket.code}</Text>
      </div>
    </div>
  )
}
