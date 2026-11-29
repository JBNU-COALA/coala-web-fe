import { useEffect, useState, type FormEvent } from 'react'
import { authApi } from '../api/auth'
import { POLICY_VERSION } from '../legal/policies'
import { SignupAgreements, type SignupConsent } from '../../pages/auth/SignupAgreements'
import '../../pages/auth/auth.css'
import './reconsent.css'

export function ReconsentGate({ onComplete, onLogout }: { onComplete: () => Promise<void>; onLogout: () => Promise<void> }) {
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

  return <main className="coala-app reconsent-page">
    <section className="coala-content--auth reconsent-card" aria-labelledby="reconsent-title">
      <h1 id="reconsent-title">서비스 이용 동의를 확인해주세요</h1>
      <p>계속 이용하려면 현재 이용약관과 개인정보 수집·이용 내용을 확인하고 동의해주세요.</p>
      <p>선택 항목에 동의하지 않아도 이용할 수 있습니다. 동의하지 않으면 기존 연구실·LinkedIn 정보는 계정에서 삭제됩니다.</p>
      <form onSubmit={submit}>
        <fieldset className="reconsent-fields" disabled={busy || !ready || outdated || submitted}>
          <SignupAgreements value={consent} onChange={setConsent} disabled={busy || !ready || outdated || submitted} />
        </fieldset>
        {outdated && <div role="alert"><p>문서가 변경되었습니다. 최신 문서를 불러온 뒤 다시 동의해주세요.</p>
          <button type="button" onClick={() => window.location.reload()}>최신 문서 불러오기</button></div>}
        {error && <p role="alert">{error}</p>}
        {!ready && !submitted && error && <button type="button" onClick={() => { setError(''); setAttempt(value => value + 1) }}>다시 확인</button>}
        <button className="auth-submit" type="submit" disabled={busy || (!submitted && (!ready || outdated || !consent.terms || !consent.required))}>
          {busy ? '처리 중...' : submitted ? '동의 상태 다시 확인' : '동의하고 계속하기'}
        </button>
        <button className="reconsent-logout" type="button" disabled={busy} onClick={() => void onLogout()}>로그아웃</button>
      </form>
    </section>
  </main>
}
