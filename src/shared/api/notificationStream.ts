import { apiBaseUrl, refreshAuthToken } from './client'
import { getAccessToken, getRefreshToken, getAuthSessionVersion } from '../auth/tokenStorage'

// Handles frames split across network chunks, including CRLF boundaries.
export function sseParser(onEvent: (event: string) => void) {
  let pending = ''
  return (chunk: string) => {
    pending += chunk
    let match: RegExpExecArray | null
    while ((match = /\r?\n\r?\n/.exec(pending))) {
      const frame = pending.slice(0, match.index)
      pending = pending.slice(match.index + match[0].length)
      const event = frame.split(/\r?\n/).find(line => line.startsWith('event:'))?.slice(6).trim()
      if (event) onEvent(event)
    }
    if (pending.length > 65536) throw new Error('Invalid notification stream')
  }
}

export function subscribeNotifications(onChanged: () => void) {
  const version = getAuthSessionVersion()
  let stopped = false
  let controller: AbortController | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let watchdog: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  const current = () => !stopped && version === getAuthSessionVersion()
  const resetWatchdog = () => { clearTimeout(watchdog); watchdog = setTimeout(() => controller?.abort(), 35000) }
  async function connect() {
    if (!current() || !getAccessToken()) return
    controller = new AbortController()
    resetWatchdog()
    try {
      const token = getAccessToken()
      const response = await fetch(`${apiBaseUrl}/api/notifications/stream`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
        signal: controller.signal, cache: 'no-store',
      })
      if (!current()) { await response.body?.cancel(); return }
      if (response.status === 401) {
        await response.body?.cancel()
        const refresh = getRefreshToken()
        if (refresh && getAccessToken() === token) await refreshAuthToken(refresh)
        throw new Error('Reconnect after authentication')
      }
      if (response.status === 403) { await response.body?.cancel(); stopped = true; onChanged(); return }
      if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
        await response.body?.cancel(); throw new Error('Stream unavailable')
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      const parse = sseParser(event => {
        if (!current()) return
        resetWatchdog()
        if (event === 'ready') { failures = 0; onChanged(); window.dispatchEvent(new Event('coala:judge-progress')) }
        else if (event === 'changed') onChanged()
        else if (event === 'judge-progress') window.dispatchEvent(new Event('coala:judge-progress'))
      })
      try {
        while (current()) {
          const { value, done } = await reader.read()
          if (done) break
          parse(decoder.decode(value, { stream: true }))
        }
      } finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
    } catch { /* Database reads on reconnect/fallback recover missed broker events. */ }
    finally {
      clearTimeout(watchdog)
      if (current()) {
        onChanged()
        const delay = Math.min(30000, 1000 * 2 ** Math.min(failures++, 5)) + Math.random() * 500
        retry = setTimeout(() => { void connect() }, delay)
      }
    }
  }
  void connect()
  return () => { stopped = true; clearTimeout(retry); clearTimeout(watchdog); controller?.abort() }
}
