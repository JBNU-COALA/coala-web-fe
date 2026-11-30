import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { createCtfApi, ctfErrorMessage, ctfInstanceHref } from '@/pages/education/hacking/api'
import type { CtfInstance } from '@/pages/education/hacking/types'
import { routes } from '@/routes/paths'
import { Icon } from '@/components/ui/Icon'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import './practiceWidget.css'

const api = createCtfApi()

// Mounted with the authenticated account ID as its key: never carry a capability across accounts.
export function PracticeWidget() {
  const [instance, setInstance] = useState<CtfInstance | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let request: AbortController | undefined
    let disposed = false
    const refresh = async () => {
      request?.abort(); const controller = new AbortController(); request = controller
      try {
        const data = await api.instances(controller.signal)
        if (!disposed && !controller.signal.aborted) { setInstance(data.instances[0] ?? null); setError('') }
      } catch {
        if (!disposed && !controller.signal.aborted) setError('상태를 갱신하지 못했습니다. 잠시 후 다시 확인합니다.')
      }
    }
    void refresh()
    const poll = window.setInterval(() => { if (!document.hidden) void refresh() }, 20000)
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    window.addEventListener('coala:practice-changed', refresh)
    window.addEventListener('focus', refresh)
    return () => { disposed = true; request?.abort(); window.clearInterval(poll); window.clearInterval(tick); window.removeEventListener('coala:practice-changed', refresh); window.removeEventListener('focus', refresh) }
  }, [])
  const stop = async () => {
    if (!instance || busy) return
    setConfirm(false); setBusy(true); setError('')
    try { await api.stop(instance.challenge_id); setInstance(null) }
    catch (reason) { setError(ctfErrorMessage(reason)); setExpanded(true) }
    finally { setBusy(false) }
  }
  if (!instance) return null
  const raw = instance.expires_at
  const expires = new Date(/Z$|[+-]\d{2}:?\d{2}$/.test(raw) ? raw : `${raw.replace(' ', 'T')}Z`).getTime()
  const seconds = Math.max(0, Math.ceil((expires - now) / 1000))
  if (seconds === 0) return null
  const href = ctfInstanceHref(instance)
  const remaining = Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : '시간 확인 중'
  return <>
    <section className="practice-widget" aria-label="실행 중인 내 실습환경">
      <button type="button" className="practice-widget-toggle" aria-expanded={expanded} aria-controls="practice-widget-panel" onClick={() => setExpanded(!expanded)}>
        <span className="practice-widget-icon" aria-hidden="true"><Icon name="monitor-color" size={18} /><span className="practice-widget-dot" /></span>
        <span className="practice-widget-heading"><strong>내 실습환경</strong><small>실행 중</small></span>
        <span className="practice-widget-time" aria-label={`남은 시간 ${remaining}`}>{remaining}</span>
        <span className={`practice-widget-chevron${expanded ? ' is-open' : ''}`} aria-hidden="true"><Icon name="chevron-down" size={16} /></span>
      </button>
      {expanded && <div id="practice-widget-panel" className="practice-widget-panel">
        <Link className="practice-widget-problem" to={routes.education.hacking.challenge(instance.challenge_id)}>
          <span>실행 중인 문제로 이동</span><Icon name="chevron-right" size={14} />
        </Link>
        <p>페이지를 이동해도 계속 실행되고, 시간이 끝나면 자동 종료돼요.</p>
        {error && <p role="alert">{error}</p>}
        <div className="practice-widget-actions">
          {href && <a href={href} target="_blank" rel="noopener noreferrer" aria-label="실습환경 접속 (새 탭)"><Icon name="monitor-color" size={15} />접속</a>}
          <button type="button" disabled={busy} onClick={() => setConfirm(true)}>{busy ? '종료 중…' : '환경 종료'}</button>
        </div>
        <Link className="practice-widget-all" to={routes.education.hacking.instances}>내 실습환경 관리</Link>
      </div>}
    </section>
    <ConfirmDialog open={confirm} title="실습환경을 종료할까요?" description="실습 내용이 초기화됩니다. 다시 시작하면 새 환경이 만들어집니다." confirmLabel="환경 종료" cancelLabel="계속 실습하기" onConfirm={() => void stop()} onCancel={() => setConfirm(false)} />
  </>
}
