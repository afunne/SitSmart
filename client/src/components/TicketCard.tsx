import { useEffect, useState } from 'react'
import { Badge, Button, Card, Flex, Skeleton, Spinner, VisuallyHidden } from '@radix-ui/themes'
import { toast } from 'sonner'
import { isTicketEmailSent } from '../api/checks.ts'
import { apiFetch, apiFetchBlob } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import type { TicketDto } from '../api/types.ts'
import { arrivalAdvice } from '../utils/entry.ts'
import { formatDate, formatDateTime, formatPrice, rowLabel } from '../utils/format.ts'
import '../styles/ticket.css'

/**
 * The ticket's QR code. Loaded with fetch because the endpoint needs the token, which an
 * <img src> can't send; the blob URL is revoked when the component unmounts.
 */
function TicketQr({ code }: { code: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let url: string | null = null

    apiFetchBlob(`/api/tickets/${encodeURIComponent(code)}/qr`, { signal: controller.signal })
      .then((blob) => {
        if (controller.signal.aborted) return // unmounted while the body was still loading
        if (!blob.type.startsWith('image/')) {
          setFailed(true)
          return
        }
        url = URL.createObjectURL(blob)
        setSrc(url)
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })

    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [code])

  return (
    <div className="ticket-qr">
      {src ? (
        <img src={src} alt={`QR-kood, pilet ${code}`} width={203} height={203} />
      ) : failed ? (
        <span className="ticket-qr-error">QR-koodi ei õnnestunud laadida.</span>
      ) : (
        <Spinner aria-label="Laen QR-koodi" />
      )}
    </div>
  )
}

/** The status badge's text and the ticket's modifier class (ticket.css). */
function statusInfo(ticket: TicketDto): { badge: string; className: string } {
  switch (ticket.status) {
    case 'Active':
      return { badge: 'Kehtib täna', className: 'ticket--active' }
    case 'Upcoming':
      return { badge: `Kehtib alates ${formatDate(ticket.startsAt)}`, className: 'ticket--upcoming' }
    case 'Used':
      return {
        badge: ticket.usedAt ? `Kasutatud ${formatDateTime(ticket.usedAt)}` : 'Kasutatud',
        className: 'ticket--inactive',
      }
    case 'Expired':
      return { badge: 'Aegunud', className: 'ticket--inactive' }
    case 'Cancelled':
      return { badge: 'Tühistatud · raha tagastatud', className: 'ticket--inactive' }
  }
}

/**
 * A printable ticket: status badge, event info, a perforated edge, and the QR stub with the code.
 * Today's ticket has a Light Ruby frame and a larger QR; a used or expired one is grey and its QR
 * is hidden, so it isn't shown at the door by mistake. So is a cancelled one's, which also has no
 * "Saada e-postile": the ticket was refunded.
 */
export default function TicketCard({ ticket }: { ticket: TicketDto }) {
  const { badge, className } = statusInfo(ticket)
  const showQr = ticket.status === 'Active' || ticket.status === 'Upcoming'
  return (
    <article className={`ticket ${className}`}>
      <div className="ticket-body">
        <div className="ticket-info">
          <div className="ticket-top">
            <span className="ticket-logo">
              <img src="/img/Sitsmart_logo.png" alt="SitSmart" />
            </span>
            <Badge size="2" variant="solid" radius="full" className="ticket-badge">{badge}</Badge>
          </div>
          <h2 className="ticket-title">{ticket.eventName}</h2>
          <span className="ticket-when tabular">{formatDateTime(ticket.startsAt)}</span>
          <dl className="ticket-details">
            <div>
              <dt>Saal</dt>
              <dd>{ticket.hallName}</dd>
            </div>
            <div>
              <dt>Rida</dt>
              <dd>{rowLabel(ticket.row)}</dd>
            </div>
            <div>
              <dt>Koht</dt>
              <dd className="tabular">{ticket.number}</dd>
            </div>
            <div>
              <dt>Hind</dt>
              <dd className="tabular">{formatPrice(ticket.price)}</dd>
            </div>
          </dl>
          {showQr && (
            <p className="ticket-advice">
              <i className="ti ti-clock" aria-hidden="true" />
              {arrivalAdvice(ticket.startsAt)}
            </p>
          )}
          {showQr && <EmailTicketButton ticket={ticket} />}
        </div>

        <div className="ticket-stub">
          {showQr ? (
            <TicketQr code={ticket.code} />
          ) : (
            <span className="ticket-qr-hidden">
              <i className="ti ti-qrcode-off" aria-hidden="true" />
              <VisuallyHidden>QR-kood peidetud, pilet ei kehti enam</VisuallyHidden>
            </span>
          )}
          <span className="ticket-code">{ticket.code}</span>
        </div>
      </div>
    </article>
  )
}

/**
 * "Saada e-postile": sends this ticket with its QR code to the buyer's own e-mail again.
 * The API allows it once a minute per ticket; its 429 message says how long to wait.
 */
function EmailTicketButton({ ticket }: { ticket: TicketDto }) {
  const [sending, setSending] = useState(false)

  const send = async () => {
    setSending(true)
    try {
      const { email } = await apiFetch(
        `/api/tickets/${encodeURIComponent(ticket.code)}/email`,
        { check: isTicketEmailSent, method: 'POST' },
      )
      toast.success(`Pilet saadeti aadressile ${email}`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <Button
      type="button"
      size="2"
      variant="outline"
      loading={sending}
      onClick={() => void send()}
      className="ticket-email-button ticket-print-hidden"
    >
      <i className="ti ti-mail" aria-hidden="true" /> Saada e-postile
    </Button>
  )
}

/** Placeholder with the same shape as TicketCard, shown while the list loads. */
export function TicketCardSkeleton() {
  return (
    <Card size="3">
      <Flex gap="4" justify="between" wrap="wrap">
        <Flex direction="column" gap="3" flexGrow="1">
          <Skeleton width="126px" height="41px" />
          <Skeleton width="70%" height="26px" />
          <Skeleton width="45%" height="16px" />
          <Skeleton width="80%" height="40px" />
        </Flex>
        <Skeleton width="203px" height="203px" />
      </Flex>
    </Card>
  )
}
