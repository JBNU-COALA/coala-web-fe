import { useEffect, useState } from 'react'
import client from './client'

export type NotebookSession = { state: 'stopped' | 'starting' | 'stopping' } | { state: 'ready'; url: string }
const changed = 'coala:notebook-changed'

export function notebookHref(session: NotebookSession | null) {
  return session?.state === 'ready' && /^\/jupyter\/runtime\/[a-f0-9]{48}\/lab$/.test(session.url) ? session.url : null
}

export function notifyNotebookChanged() {
  window.dispatchEvent(new Event(changed))
}

export function useNotebookSession(userId: number | undefined) {
  const [current, setCurrent] = useState<{ userId: number; session: NotebookSession }>()
  useEffect(() => {
    if (userId === undefined) return
    let request: AbortController | undefined
    async function refresh() {
      request?.abort()
      const next = new AbortController()
      request = next
      try {
        const { data } = await client.get<NotebookSession>('/jupyter/api/session', { signal: next.signal })
        if (!next.signal.aborted) setCurrent({ userId: userId!, session: data })
      } catch { /* Keep the last known session until the next refresh. */ }
    }
    void refresh()
    const poll = window.setInterval(() => { if (!document.hidden) void refresh() }, 12000)
    window.addEventListener(changed, refresh)
    window.addEventListener('focus', refresh)
    return () => {
      request?.abort()
      window.clearInterval(poll)
      window.removeEventListener(changed, refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [userId])
  return current && current.userId === userId ? current.session : null
}
