import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(cleanup)

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  })),
})

vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
})

// jsdom lacks native dialog methods and text-range layout used by Tiptap.
Object.defineProperties(HTMLDialogElement.prototype, {
  showModal: { configurable: true, writable: true, value: function (this: HTMLDialogElement) { this.setAttribute('open', '') } },
  close: { configurable: true, writable: true, value: function (this: HTMLDialogElement) { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) } },
})
Object.defineProperties(Range.prototype, {
  getBoundingClientRect: { configurable: true, value: () => new DOMRect() },
  getClientRects: { configurable: true, value: () => [] },
})
