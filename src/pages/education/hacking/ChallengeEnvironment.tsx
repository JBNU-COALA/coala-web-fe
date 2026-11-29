import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { routes } from '../../../shared/routes'
import { Icon } from '../../../shared/ui/Icon'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import type { CtfWorkspace } from './HackingPage'
import type { CtfChallengeDetail } from './types'
import { useCtfResource } from './useCtfResource'
import { ctfErrorMessage } from './api'
import { CtfInstancePanel } from './CtfUi'

export function ChallengeEnvironment({ api, session, challenge }: CtfWorkspace & { challenge: CtfChallengeDetail }) {
  const location = useLocation()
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
  if (!challenge.instance.required) return <aside className="ctf-environment ctf-file-guide" aria-labelledby="ctf-environment-title">
    <div className="ctf-environment-heading"><h3 id="ctf-environment-title"><Icon name="file" size={18} />풀이 안내</h3></div>
    <strong className="ctf-file-guide-label">실습환경 생성 불필요</strong>
    <p className="ctf-environment-copy">이 문제는 별도 서버에 접속하지 않고 {challenge.files.length ? '첨부 파일을 내려받아 분석하는' : '제시된 내용과 힌트를 분석하는'} 문제입니다.</p>
    <ol className="ctf-file-guide-steps"><li>문제 설명{challenge.files.length ? '과 첨부 파일' : '과 힌트'} 확인</li><li>분석해서 플래그 찾기</li><li>이 페이지의 플래그 제출란에 정답 입력</li></ol>
    <a className="education-button ctf-environment-action" href={challenge.files.length ? '#ctf-files' : '#ctf-problem'}>{challenge.files.length ? '첨부 파일 확인' : '문제 내용 확인'}</a>
    <p className="ctf-environment-footnote">이 문제에서는 실습환경을 생성하지 않습니다.</p>
  </aside>
  return <aside className="ctf-environment" aria-labelledby="ctf-environment-title">
    <div className="ctf-environment-heading"><h3 id="ctf-environment-title"><Icon name="server" size={18} />실습환경</h3><span className={`ctf-environment-badge${own ? ' is-running' : ''}`} role="status">{status}</span></div>
      <p className="ctf-environment-problem">{challenge.title}</p>
      <p className="ctf-environment-copy">서버 접속이 필요한 문제입니다. 아래에서 이 문제의 실습환경을 생성하세요.</p>
      <dl className="ctf-environment-spec"><div><dt>이용 시간</dt><dd>{challenge.instance.ttl_minutes ?? 30}분</dd></div><div><dt>동시 실행</dt><dd>계정당 1개</dd></div></dl>
      {own && <CtfInstancePanel instance={own} />}
      {other && <div className="ctf-environment-notice"><strong>다른 문제를 실습하고 있어요</strong><p>계정당 1개만 실행할 수 있습니다. 아래 버튼으로 기존 환경을 종료하고 이 문제로 전환할 수 있습니다.</p><Link to={routes.education.hacking.challenge(other.challenge_id)}>실행 중인 문제 보기 <Icon name="chevron-right" size={14} /></Link></div>}
      {(busy === 'launch' || busy === 'switch') && <p className="ctf-environment-notice" role="status">{busy === 'switch' ? '기존 환경을 종료하고 이 문제의 환경을 준비하고 있습니다.' : '환경을 준비하고 있습니다.'} 준비가 끝나면 여기에 접속 버튼이 표시됩니다.</p>}
      {(error || resource.error) && <p className="ctf-environment-error" role="alert">{error || resource.error}</p>}
      {!session ? <Link className="education-button is-primary ctf-environment-action" to="/login" state={{ from: location }}>로그인하고 시작하기</Link>
        : resource.error ? <button className="education-button ctf-environment-action" onClick={() => setRevision((value) => value + 1)}>상태 다시 확인</button>
          : other ? <button className="education-button is-primary ctf-environment-action" disabled={!!busy || resource.loading} onClick={() => setReplaceId(other.challenge_id)}>기존 환경 종료 후 이 문제 시작</button>
            : own ? <button className="education-button ctf-environment-action" disabled={!!busy || resource.loading} onClick={() => setConfirmStop(true)}><Icon name="close" size={16} />{busy === 'stop' ? '종료 중…' : '실습환경 종료'}</button>
              : <button className="education-button is-primary ctf-environment-action" disabled={!!busy || resource.loading} onClick={() => void control('launch')}><Icon name="play" size={16} />{busy === 'launch' || busy === 'switch' ? '실습환경 준비 중…' : resource.loading ? '환경 확인 중…' : '실습환경 시작'}</button>}
      <p className="ctf-environment-footnote">시간이 지나면 자동 종료됩니다. 종료 시 실습 내용은 초기화됩니다.</p>
    <Link className="ctf-environment-manage" to={routes.education.hacking.instances}>내 실습환경 <Icon name="chevron-right" size={14} /></Link>
    <ConfirmDialog open={confirmStop} title="실습환경을 종료할까요?" description="실습 내용이 초기화됩니다. 다시 시작하면 새 환경이 만들어집니다." confirmLabel="환경 종료" cancelLabel="계속 실습하기" onConfirm={() => { setConfirmStop(false); void control('stop') }} onCancel={() => setConfirmStop(false)} />
    <ConfirmDialog open={replaceId !== null} title="이 문제로 실습환경을 전환할까요?" description={`기존 환경의 실습 내용은 사라집니다. 종료가 완료되면 ‘${challenge.title}’ 문제의 새 환경을 생성합니다.`} confirmLabel="종료하고 이 문제 시작" cancelLabel="기존 환경 유지" onConfirm={() => void replace()} onCancel={() => setReplaceId(null)} />
  </aside>
}
