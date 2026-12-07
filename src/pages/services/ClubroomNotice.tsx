import { useEffect, useState } from 'react'

type Notice = { text: string; error: boolean }
export function ClubroomNotice({ message }: { message: Notice | null }) {
  const [closing, setClosing] = useState<Notice | null>(null)
  const [hidden, setHidden] = useState<Notice | null>(null)
  useEffect(() => {
    if (!message || message.error) return
    const exit = window.setTimeout(() => setClosing(message), 4000)
    const remove = window.setTimeout(() => setHidden(message), 4240)
    return () => { window.clearTimeout(exit); window.clearTimeout(remove) }
  }, [message])
  if (!message || hidden === message) return null
  return <div className={`clubroom-notice-wrap${closing === message ? ' is-leaving' : ''}`}>
    <div className="clubroom-notice-clip"><div className={`clubroom-notice${message.error ? ' is-error' : ' is-success'}`} role={message.error ? 'alert' : 'status'}>
      {!message.error && <svg className="clubroom-success-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" opacity=".12" /><path d="m7 12 3 3 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      <span>{message.text}</span>
    </div></div>
  </div>
}
