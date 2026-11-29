import type { MouseEvent } from 'react'
import { Button, Container, Heading, Text } from '@radix-ui/themes'
import { Link as RouterLink } from 'react-router'
import { useAuth } from '../auth/AuthContext.tsx'
import DecorativeSeatMap from './DecorativeSeatMap.tsx'
import './EventsHero.css'

interface EventsHeroProps {
  /** id of the element "Vaata üritusi" scrolls to; it should be focusable (tabIndex={-1}). */
  listId: string
}

/**
 * Intro at the top of the Events page: eyebrow, heading, a short text, a button down to the list,
 * "Minu piletid" (buyers, or logged-out visitors who still have to log in) and a decorative seat map.
 */
export default function EventsHero({ listId }: EventsHeroProps) {
  const { user } = useAuth()
  // Other roles have no tickets of their own, so they don't get the button.
  const ticketsLink = !user ? '/login' : user.role === 'Buyer' ? '/my-tickets' : null

  // Scroll smoothly (unless the user asked for less motion) and move focus to the list,
  // so keyboard and screen reader users continue from there.
  const scrollToList = (e: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(listId)
    if (!target) return
    e.preventDefault()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
    target.focus({ preventScroll: true })
  }

  return (
    <section className="events-hero" aria-labelledby="events-hero-title">
      <Container size="4" px="4">
        <div className="events-hero-inner">
          <div className="events-hero-text">
            <p className="events-hero-eyebrow">Piletid istekoha valikuga</p>
            <Heading as="h1" size={{ initial: '8', sm: '9' }} id="events-hero-title" className="events-hero-title">
              Leia oma koht.
            </Heading>
            <Text as="p" size="4" className="events-hero-lead">
              Vali saali skeemilt vaba koht, me hoiame seda sulle 10 minutit. Pilet tuleb QR-koodiga otse telefoni.
            </Text>
            <div className="events-hero-actions">
              <Button asChild size="4">
                <a href={`#${listId}`} onClick={scrollToList}>Vaata üritusi</a>
              </Button>
              {ticketsLink && (
                <Button asChild size="4" variant="outline" color="gray" highContrast>
                  <RouterLink to={ticketsLink}>Minu piletid</RouterLink>
                </Button>
              )}
            </div>
          </div>

          <DecorativeSeatMap className="events-hero-map" />
        </div>
      </Container>
    </section>
  )
}
