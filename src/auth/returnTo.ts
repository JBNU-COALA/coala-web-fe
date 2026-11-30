type Destination = { pathname: string; search: string; hash: string }
const authPages = new Set(['/login', '/signup', '/email-verification', '/password-reset'])

export function authDestination(state: unknown): Destination | undefined {
  if (!state || typeof state !== 'object' || !('from' in state)) return
  const from = state.from
  if (!from || typeof from !== 'object' || !('pathname' in from) || typeof from.pathname !== 'string') return
  const { pathname } = from
  if (!pathname.startsWith('/') || pathname.startsWith('//') || /[\\?#]/.test(pathname) || Array.from(pathname).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return
  const search = 'search' in from && typeof from.search === 'string' && from.search.startsWith('?') ? from.search : ''
  const hash = 'hash' in from && typeof from.hash === 'string' && from.hash.startsWith('#') ? from.hash : ''
  const base = 'https://coala.invalid'
  try {
    const url = new URL(pathname + search + hash, base)
    const decoded = decodeURIComponent(url.pathname)
    if (url.origin !== base || decoded.startsWith('//') || decoded.includes('\\')
      || authPages.has(decoded.replace(/\/+$/, '').toLowerCase())) return
    return { pathname: url.pathname, search: url.search, hash: url.hash }
  } catch { /* An invalid history state falls back to the usual landing page. */ }
}

export function authReturnTo(state: unknown, fallback: string) {
  const target = authDestination(state)
  return target ? target.pathname + target.search + target.hash : fallback
}
