import type { ComponentProps } from 'react'
import { Callout } from '@radix-ui/themes'

interface ErrorCalloutProps {
  message: string
  /** Space under the box; "0" when the parent already spaces its children (e.g. with gap). */
  mb?: ComponentProps<typeof Callout.Root>['mb']
}

/** Red alert box for an error message, e.g. a page that failed to load. */
export default function ErrorCallout({ message, mb = '4' }: ErrorCalloutProps) {
  return (
    <Callout.Root color="red" role="alert" mb={mb}>
      <Callout.Icon><i className="ti ti-alert-circle" aria-hidden="true" /></Callout.Icon>
      <Callout.Text>{message}</Callout.Text>
    </Callout.Root>
  )
}
