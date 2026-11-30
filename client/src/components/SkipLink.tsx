import type { MouseEvent } from 'react'
import './SkipLink.css'

/** id of the <main> the link jumps to; Layout and AdminLayout put it on their <main tabIndex={-1}>. */
export const MAIN_ID = 'sisu'

/**
 * "Mine sisu juurde": the first thing to Tab to on every page, shown only while focused.
 * Moves focus into <main>, past the header or the admin sidebar.
 */
export default function SkipLink() {
  // Focus <main> ourselves instead of following #sisu: a hash change would be a router navigation.
  const skip = (e: MouseEvent<HTMLAnchorElement>) => {
    const main = document.getElementById(MAIN_ID)
    if (!main) return
    e.preventDefault()
    main.focus()
  }

  return (
    <a href={`#${MAIN_ID}`} className="skip-link" onClick={skip}>
      Mine sisu juurde
    </a>
  )
}
