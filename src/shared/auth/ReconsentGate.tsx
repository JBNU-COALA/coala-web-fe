import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Icon } from '../ui/Icon'
import { authApi } from '../api/auth'
import { POLICY_VERSION } from '../legal/policies'
import { SignupAgreements, type SignupConsent } from '../../pages/auth/SignupAgreements'
import '../../pages/auth/auth.css'
import './reconsent.css'

function OptionalConsentHelp() {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); setOpen(false) } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])
  return <span ref={root} className="consent-help" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
    <button type="button" className="consent-help-trigger" aria-label="선택 동의 안내" aria-expanded={open} aria-describedby={open ? id : undefined}
      onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onClick={() => setOpen(true)}><Icon name="help-circle" size={16} /></button>
    <span id={id} role="tooltip" className={`consent-help-content${open ? ' is-open' : ''}`} aria-hidden={!open}>
      선택 동의 없이도 이용할 수 있어요.<br />미동의 시 기존 연구실·LinkedIn 정보는 삭제됩니다.
    </span>
  </span>
}

export function ReconsentGate({ onComplete, onLogout }: { onComplete: () => Promise<void>; onLogout: () => Promise<void> }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (!dialog.open) dialog.showModal()
    headingRef.current?.focus()
    return () => { dialog.close(); document.body.style.overflow = previousOverflow }
  }, [])

  const [consent, setConsent] = useState<SignupConsent>({ terms: false, required: false, optional: false })
  const [ready, setReady] = useState(false)
  const [outdated, setOutdated] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    let active = true
    authApi.consentStatus().then(async status => {
      if (!active) return
      if (!status.consentRequired) {
        setSubmitted(true)
        await onComplete()
        return
      }
      setOutdated(status.documentVersion !== POLICY_VERSION)
      setReady(true)
    }).catch(() => { if (active) setError('동의 문서를 확인하지 못했습니다. 다시 시도해주세요.') })
    return () => { active = false }
  }, [attempt, onComplete])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || (!submitted && (!ready || outdated || !consent.terms || !consent.required))) return
    setBusy(true)
    setError('')
    try {
      if (!submitted) {
        await authApi.reconfirmConsent({ termsAccepted: consent.terms, requiredPrivacyAccepted: consent.required,
        optionalPrivacyAccepted: consent.optional, documentVersion: POLICY_VERSION })
        setSubmitted(true)
      }
      await onComplete()
    } catch (failure: unknown) {
      const response = (failure as { response?: { status?: number; data?: { message?: string } } }).response
      if (response?.status === 409) {
        setConsent({ terms: false, required: false, optional: false })
        setOutdated(true)
        setSubmitted(false)
      } else setError(response?.data?.message || '동의 처리를 완료하지 못했습니다. 다시 시도해주세요.')
    } finally { setBusy(false) }
  }

  return <dialog ref={dialogRef} className="reconsent-modal coala-content--auth" aria-labelledby="reconsent-title" aria-describedby="reconsent-description"
    onCancel={event => event.preventDefault()}>
    <header className="reconsent-heading">
      <h1 ref={headingRef} tabIndex={-1} id="reconsent-title">이용 동의 확인</h1>
      <p id="reconsent-description">계속 이용하려면 약관과 개인정보 이용 내용을 확인해주세요.</p>
    </header>
      <form onSubmit={submit}>
        <fieldset className="reconsent-fields" disabled={busy || !ready || outdated || submitted}>
          <SignupAgreements optionalHelp={<OptionalConsentHelp />} value={consent} onChange={setConsent} disabled={busy || !ready || outdated || submitted} />
        </fieldset>
        {outdated && <div role="alert"><p>문서가 변경되었습니다. 최신 문서를 불러온 뒤 다시 동의해주세요.</p>
          <button type="button" onClick={() => window.location.reload()}>최신 문서 불러오기</button></div>}
        {error && <p role="alert">{error}</p>}
        {!ready && !submitted && error && <button type="button" onClick={() => { setError(''); setAttempt(value => value + 1) }}>다시 확인</button>}
        <div className="reconsent-actions">
        <button className="reconsent-logout" type="button" disabled={busy} onClick={() => void onLogout()}>로그아웃</button>
        <button className="reconsent-submit" type="submit" disabled={busy || (!submitted && (!ready || outdated || !consent.terms || !consent.required))}>
          {busy ? '처리 중...' : submitted ? '동의 상태 다시 확인' : '동의하고 계속하기'}
        </button>
        </div>
      </form>
  </dialog>
}
