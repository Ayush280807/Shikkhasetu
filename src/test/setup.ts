import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(cleanup)

// jsdom has no layout engine, so scrolling is stubbed. Real scrolling is tested in a browser.
// Database tests run without a page, so there is nothing to stub there.
if (typeof window !== 'undefined') {
  window.scrollTo = vi.fn()
  Element.prototype.scrollIntoView = vi.fn()
}
