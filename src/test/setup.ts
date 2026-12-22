import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(cleanup)

// jsdom has no layout engine, so scrolling is stubbed. Real scrolling is tested in a browser.
window.scrollTo = vi.fn()
Element.prototype.scrollIntoView = vi.fn()
