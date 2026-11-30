import { afterEach, describe, expect, it, vi } from 'vitest'
import { sseParser, subscribeNotifications } from './notificationStream'
import { getAccessToken, getAuthSessionVersion } from '../auth/tokenStorage'
vi.mock('./client', () => ({ apiBaseUrl: '', refreshAuthToken: vi.fn() }))
vi.mock('../auth/tokenStorage', () => ({ getAccessToken: vi.fn(() => 'secret'), getRefreshToken: vi.fn(() => null), getAuthSessionVersion: vi.fn(() => 1) }))
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); vi.mocked(getAuthSessionVersion).mockReturnValue(1) })
describe('notification SSE', () => {
  it('parses split LF/CRLF frames and ignores comments', () => {
    const changed = vi.fn(); const parse = sseParser(changed)
    parse('event: rea'); parse('dy\r\ndata: {}\r'); parse('\n\r\nevent: changed\ndata: {}\n\n: ping\n\n')
    expect(changed.mock.calls).toEqual([['ready'], ['changed']])
  })
  it('routes judge progress on the same connection without refreshing notification lists', async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(new ReadableStream({ start(c) { stream = c } }), { headers: { 'Content-Type': 'text/event-stream' } })))
    const update = vi.fn(); const notifications = vi.fn()
    window.addEventListener('coala:judge-progress', update)
    const stop = subscribeNotifications(notifications)
    try {
      stream.enqueue(new TextEncoder().encode('event: judge-progress\ndata: {}\n\n'))
      await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1))
      expect(notifications).not.toHaveBeenCalled()
    } finally { stop(); window.removeEventListener('coala:judge-progress', update); stream.close() }
  })
  it('authenticates using a header and aborts on cleanup', async () => {
    let signal: AbortSignal | undefined
    const fetcher = vi.fn((_url, init: RequestInit) => {
      signal = init.signal as AbortSignal
      return new Promise<Response>((_resolve, reject) => signal?.addEventListener('abort', () => reject(new Error('aborted'))))
    })
    vi.stubGlobal('fetch', fetcher)
    const changed = vi.fn(); const stop = subscribeNotifications(changed)
    expect(fetcher.mock.calls[0][0]).toBe('/api/notifications/stream')
    expect(fetcher.mock.calls[0][1].headers).toEqual({ Authorization: `Bearer ${getAccessToken()}`, Accept: 'text/event-stream' })
    stop(); await Promise.resolve()
    expect(signal?.aborted).toBe(true); expect(changed).not.toHaveBeenCalled()
  })
  it('reconciles on ready and changed and ignores events after account switch', async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(new ReadableStream({ start(c) { stream = c } }), { headers: { 'Content-Type': 'text/event-stream' } })))
    const changed = vi.fn(); const stop = subscribeNotifications(changed)
    const send = (event: string) => stream.enqueue(new TextEncoder().encode(`event: ${event}\ndata: {}\n\n`))
    send('ready'); await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1))
    send('changed'); await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(2))
    vi.mocked(getAuthSessionVersion).mockReturnValue(2)
    send('changed'); await new Promise(resolve => setTimeout(resolve, 10))
    expect(changed).toHaveBeenCalledTimes(2); stop()
  })
})
