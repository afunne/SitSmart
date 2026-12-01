import { Text } from '@radix-ui/themes'
import type { CheckInResultDto } from '../api/types.ts'
import { formatDateTime, formatTime, rowLabel } from '../utils/format.ts'
import './CheckInResultCard.css'

/** What a check-in ended with; Controller.tsx makes one from the API's answer. */
export type CheckResult =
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
