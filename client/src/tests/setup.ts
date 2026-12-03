import { cleanup } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, expect, vi } from 'vitest'

// Browser features Radix, sonner and recharts use that jsdom doesn't have.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub)
window.matchMedia = (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent: () => false,
}) as MediaQueryList
Element.prototype.scrollIntoView = () => {}
Element.prototype.hasPointerCapture = () => false

afterEach(() => {
  // sonner keeps its toasts outside React and shows them again in the next test's <Toaster>, where
  // they would make a test pass (or fail) because of the previous one.
  toast.dismiss()
  expect(toast.getToasts()).toEqual([])
  cleanup()
  localStorage.clear()
})
