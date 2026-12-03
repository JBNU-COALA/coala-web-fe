import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PracticeAccessLink } from '../PracticeAccessLink'
import { routes } from '@/routes/paths'
import { Icon } from '@/components/ui/Icon'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import type { CtfWorkspace } from './HackingPage'
import type { CtfChallengeDetail } from '@/api/ctfTypes'
import { useCtfResource } from './useCtfResource'
import { ctfErrorMessage } from '@/api/ctf'
import { CtfInstancePanel } from './CtfUi'
import { LaunchProgress } from './LaunchProgress'

export function ChallengeEnvironment({ api, session, challenge }: CtfWorkspace & { challenge: CtfChallengeDetail }) {
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState<'launch' | 'stop' | 'switch' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmStop, setConfirmStop] = useState(false)
  const [replaceId, setReplaceId] = useState<string | null>(null)
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    window.addEventListener('coala:practice-changed', refresh)
    return () => window.removeEventListener('coala:practice-changed', refresh)
  }, [])
  const load = useCallback((signal: AbortSignal) => session && challenge.instance.required
    ? api.instances(signal) : Promise.resolve({ instances: [] }), [api, session?.user.id, challenge.instance.required])
  const resource = useCtfResource(load, revision, busy ? 0 : 20000)
  const active = resource.data?.instances[0]
  const own = active?.challenge_id === challenge.id ? active : null
  const other = active && !own ? active : null
  const control = async (action: 'launch' | 'stop') => {
    if (!session || busy) return
    setBusy(action); setError(null)
    try { await api[action](challenge.id); setRevision((value) => value + 1) }
    catch (reason) { setError(ctfErrorMessage(reason)); setRevision((value) => value + 1) }
    finally { setBusy(null) }
  }
  const replace = async () => {
    if (!replaceId || !session || busy) return
    const previous = replaceId
    setReplaceId(null); setBusy('switch'); setError(null)
    try { await api.stop(previous); await api.launch(challenge.id) }
    catch (reason) { setError(ctfErrorMessage(reason)) }
    finally { setBusy(null); setRevision((value) => value + 1) }
  }
  const status = !session ? '로그인 필요' : busy === 'launch' || busy === 'switch' ? '준비 중' : busy === 'stop' ? '종료 중' : resource.loading ? '확인 중' : own ? '실행 중' : other ? '다른 문제 실행 중' : resource.error ? '확인 실패' : '시작 전'
  // 실습환경이 필요 없는 문제는 안내 카드 없이 본문만 넓게 보여준다.
  if (!challenge.instance.required) return null
  return <aside className="ctf-environment" aria-labelledby="ctf-environment-title">
    <div className="ctf-environment-heading"><h3 id="ctf-environment-title"><Icon name="server-color" size={18} />실습환경</h3><span className={`ctf-environment-badge${own ? ' is-running' : ''}`} role="status">{status}</span></div>
      <p className="ctf-environment-problem">{challenge.title}</p>
      <p className="ctf-environment-copy">서버 접속이 필요한 문제입니다. 아래에서 이 문제의 실습환경을 생성하세요.</p>
      <dl className="ctf-environment-spec"><div><dt>이용 시간</dt><dd>{challenge.instance.ttl_minutes ?? 30}분</dd></div><div><dt>동시 실행</dt><dd>계정당 1개</dd></div></dl>
      {own && busy !== 'launch' && busy !== 'switch' && <CtfInstancePanel instance={own} actionStart={
        <button type="button" className="ctf-stop-button" disabled={!!busy || resource.loading} onClick={() => setConfirmStop(true)}><Icon name="close" size={14} />{busy === 'stop' ? '종료 중…' : '실습환경 종료'}</button>} />}
      {other && <div className="ctf-environment-notice"><strong>다른 문제를 실습하고 있어요</strong><p>계정당 1개만 실행할 수 있습니다. 아래 버튼으로 기존 환경을 종료하고 이 문제로 전환할 수 있습니다.</p><Link to={routes.education.hacking.challenge(other.challenge_id)}>실행 중인 문제 보기 <Icon name="chevron-right" size={14} /></Link></div>}
      <LaunchProgress active={busy === 'launch' || busy === 'switch'} label={busy === 'switch' ? '기존 환경 종료 후 준비 중' : '실습환경 준비 중'} />
      {(error || resource.error) && <p className="ctf-environment-error" role="alert">{error || resource.error}</p>}
      {!session ? <PracticeAccessLink className="education-button is-primary ctf-environment-action" action="시작하기" />
        : resource.error ? <button className="education-button ctf-environment-action" onClick={() => setRevision((value) => value + 1)}>상태 다시 확인</button>
          : other ? <button className="education-button is-primary ctf-environment-action" disabled={!!busy || resource.loading} onClick={() => setReplaceId(other.challenge_id)}>기존 환경 종료 후 이 문제 시작</button>
            : own ? null
              : <button className="education-button is-primary ctf-environment-action" disabled={!!busy || resource.loading} onClick={() => void control('launch')}><Icon name="play-color" size={16} />{busy === 'launch' || busy === 'switch' ? '실습환경 준비 중…' : resource.loading ? '환경 확인 중…' : '실습환경 시작'}</button>}
      {!own && <p className="ctf-environment-footnote">시간이 지나면 자동 종료됩니다. 종료 시 실습 내용은 초기화됩니다.</p>}
    <Link className="ctf-environment-manage" to={routes.education.hacking.instances}>내 실습환경 <Icon name="chevron-right" size={14} /></Link>
    <ConfirmDialog open={confirmStop} title="실습환경을 종료할까요?" description="실습 내용이 초기화됩니다. 다시 시작하면 새 환경이 만들어집니다." confirmLabel="환경 종료" cancelLabel="계속 실습하기" onConfirm={() => { setConfirmStop(false); void control('stop') }} onCancel={() => setConfirmStop(false)} />
    <ConfirmDialog open={replaceId !== null} title="이 문제로 실습환경을 전환할까요?" description={`기존 환경의 실습 내용은 사라집니다. 종료가 완료되면 ‘${challenge.title}’ 문제의 새 환경을 생성합니다.`} confirmLabel="종료하고 이 문제 시작" cancelLabel="기존 환경 유지" onConfirm={() => void replace()} onCancel={() => setReplaceId(null)} />
  </aside>
}
