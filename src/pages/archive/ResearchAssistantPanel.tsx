import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import MDEditor from '@uiw/react-md-editor/nohighlight'
import '@uiw/react-markdown-preview/markdown.css'
import { useAuth } from '@/auth/AuthContext'
import { researchSourceUrl } from '@/api/research'
import { Icon } from '@/components/ui/Icon'
import { useResearchRun } from './useResearchRun'
import './researchAssistant.css'
import './research-progress.css'

function runFailure(code: string | null) {
  if (code === 'queue_timeout') return '대기 시간이 길어 연구를 시작하지 못했습니다. 다시 요청해 주세요.'
  if (code === 'interrupted') return '연구가 중단되었습니다. 질문을 확인하고 다시 요청해 주세요.'
  if (code && ['token_budget_exhausted', 'step_limit_exhausted', 'run_timeout', 'tool_loop_detected'].includes(code)) {
    return '질문을 끝까지 조사하지 못했습니다. 범위를 좁혀 다시 요청해 주세요.'
  }
  return '답변을 완성하지 못했습니다. 질문을 수정하거나 잠시 후 다시 요청해 주세요.'
}

function ResearchSession({ userId }: { userId: number }) {
  const research = useResearchRun(userId)
  const [showQuestionHelp, setShowQuestionHelp] = useState(false)
  const { run, progress, active, uncertain, submitting, cancelling } = research
  const sources = [...new Set((run?.result?.citations ?? []).map(researchSourceUrl).filter((url): url is string => !!url))]
  const phase = run?.status === 'succeeded' ? 3 : progress.stage === 'verifying' ? 2 : run?.status === 'running' ? 1 : 0
  const status = submitting ? '질문을 접수하고 있습니다.'
    : active && !run ? '진행 상태를 불러오고 있습니다.'
      : run?.status === 'queued' ? '연구 시작을 기다리고 있습니다.'
        : run?.status === 'running' ? progress.stage === 'verifying' ? '답변의 출처 목록을 확인하고 있습니다.' : '관련 연구 자료를 찾고 있습니다.'
          : run?.status === 'succeeded' ? '연구 결과가 준비되었습니다.'
            : run?.status === 'cancelled' ? '연구 요청을 취소했습니다.'
              : run?.status === 'failed' ? runFailure(run.error) : ''
  const locked = submitting || active || uncertain

  return <>
    {!active && !submitting && <form className="research-form" onSubmit={event => { event.preventDefault(); void research.submit() }}>
      <div className="research-question-heading">
        <label htmlFor="research-question">어떤 연구가 궁금한가요?</label>
        <span className="research-question-help" onMouseEnter={() => setShowQuestionHelp(true)} onMouseLeave={() => setShowQuestionHelp(false)}>
          <button type="button" className="research-help-button" aria-label="답변 자료 안내" aria-expanded={showQuestionHelp} aria-controls="research-question-help" onClick={() => setShowQuestionHelp(value => !value)} onBlur={() => setShowQuestionHelp(false)} onKeyDown={event => { if (event.key === 'Escape') setShowQuestionHelp(false) }}>?</button>
          <span id="research-question-help" role="tooltip" hidden={!showQuestionHelp}>수집된 공개 연구 자료를 바탕으로 답변합니다.</span>
        </span>
      </div>
      <textarea id="research-question" value={research.prompt} maxLength={8000} rows={3}
        readOnly={locked} onChange={event => research.setPrompt(event.target.value)}
        placeholder="예: 강화학습을 활용한 최근 연구를 찾아 핵심 내용을 비교해 줘"
        aria-describedby="research-question-help" />
      <div className="research-form-footer">
        <div className="research-actions">
          {active && <button type="button" onClick={() => void research.cancel()} disabled={cancelling}>{cancelling ? '취소 중' : '연구 취소'}</button>}
          <button className="research-submit" type="submit" disabled={submitting || active || !research.prompt.trim()}>
            {submitting ? '접수 중' : uncertain ? '접수 다시 확인' : run ? '다시 연구하기' : '연구 시작'}
          </button>
        </div>
      </div>
    </form>}
    {(run || active || submitting) && <div className={`research-progress${active || submitting ? ' is-working' : ''}`}>
      {(active || submitting) && <div className="research-working-heading"><div><span className="research-live-dot" />연구 진행 중</div><p>{research.submittedPrompt || research.prompt}</p></div>}
      {(active || submitting) && <div className="research-search-motion" aria-hidden="true"><Icon name="search" size={18} /><span /><span /><span /></div>}
      <ol aria-label="연구 진행 단계">{['대기', '자료 검색', '출처 확인', '완료'].map((label, index) =>
        <li key={label} className={index === phase && (active || run?.status === 'succeeded') ? 'is-current' : index < phase ? 'is-done' : ''}
          aria-current={index === phase && (active || run?.status === 'succeeded') ? 'step' : undefined}>
          <span aria-hidden="true">{index < phase ? '✓' : index + 1}</span>{label}
        </li>)}</ol>
      <div className="research-phase-track" aria-hidden="true"><span style={{ width: `${phase / 3 * 100}%` }} /></div>
      <p className={run?.status === 'succeeded' ? 'research-completed-status' : undefined} role={run?.status === 'failed' ? 'alert' : 'status'}><span className="research-status-copy" key={status}>{status}</span></p>
      {active && (progress.searches > 0 || progress.details > 0) && <div className="research-counts">
        <span><Icon name="search" size={15} />자료 검색 <strong key={progress.searches}>{progress.searches}회</strong></span><span>상세 확인 <strong key={progress.details}>{progress.details}회</strong></span>
      </div>}
      {active && <div className="research-actions research-working-actions"><button type="button" onClick={() => void research.cancel()} disabled={cancelling}>{cancelling ? '취소 중' : '연구 취소'}</button></div>}
    </div>}
    {research.connection !== 'connected' && active && <p className="research-connection" role="status">
      {research.connection === 'retrying' ? '연결을 다시 확인하고 있습니다. 연구 요청은 유지됩니다.' : '진행 상태 확인이 멈췄습니다.'}
      <button type="button" onClick={research.reconnect}>다시 연결</button>
    </p>}
    {research.error && <p className="research-error" role="alert">{research.error}</p>}
    {uncertain && !submitting && !research.error && <p className="research-connection" role="status">이전 질문의 접수 여부를 다시 확인해 주세요.</p>}
    {run?.status === 'succeeded' && run.result && <article className="research-result" aria-label="연구 답변">
      <div className="research-result-heading"><h3>연구 답변</h3>{run.result.evidenceChecked && <span>출처 목록 확인</span>}</div>
      <p className="research-answered-question">{research.submittedPrompt}</p>
      <div data-color-mode="light"><MDEditor.Markdown source={run.result.answer} skipHtml components={{
        a: ({ href, children }) => {
          const url = href ? researchSourceUrl(href) : null
          return url && sources.includes(url) ? <a href={url} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>
        },
        img: () => null,
      }} /></div>
      {sources.length > 0 && <section className="research-sources" aria-label="참고 출처">
        <h4>참고 출처</h4><ol>{sources.map(url => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{url}<Icon name="link" size={13} /></a></li>)}</ol>
      </section>}
    </article>}
  </>
}

export function ResearchAssistantPanel() {
  const { user, isLoggedIn } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [started, setStarted] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (open) {
      delete node.dataset.closing
      if (!node.open) node.showModal()
      const previous = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => { document.body.style.overflow = previous }
    }
    if (node.open) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { node.close(); return }
      node.dataset.closing = 'true'
      const timer = window.setTimeout(() => { node.close(); delete node.dataset.closing }, 180)
      return () => window.clearTimeout(timer)
    }
  }, [open])
  return <>
    <button type="button" className="research-agent-trigger" aria-label="에이전트" title="코알라 에이전트" aria-haspopup="dialog" onClick={() => { setStarted(true); setOpen(true) }}><img src="/koala-agent-robot.png" alt="" width={24} height={24} /></button>
    <dialog ref={dialog} className="research-agent-dialog" aria-labelledby="research-assistant-heading"
      onCancel={event => { event.preventDefault(); setOpen(false) }}
      onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) setOpen(false) } }}>
    <section className="research-assistant">
    <header className="research-header"><span className="research-symbol"><img src="/koala-agent-robot.png" alt="" width={44} height={44} /></span>
      <div><h2 id="research-assistant-heading">코알라 에이전트</h2><p>궁금한 주제를 질문하고 관련 연구와 출처를 살펴보세요.</p></div>
      <button type="button" className="research-dialog-close" aria-label="코알라 에이전트 닫기" onClick={() => setOpen(false)}><Icon name="close" size={20} /></button>
    </header>
    {started && (isLoggedIn && user ? <ResearchSession key={user.id} userId={user.id} />
      : <p className="research-login"><Link to="/login" state={{ from: location }}>로그인</Link>하면 연구 도우미를 이용할 수 있습니다.</p>
    )}
    </section></dialog>
  </>
}
