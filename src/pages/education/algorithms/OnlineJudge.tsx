import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import MDEditor from '@uiw/react-md-editor/nohighlight'
import { Icon } from '@/components/ui/Icon'
import { useAuth } from '@/auth/AuthContext'
import { RequireAuth } from '@/auth/RequireAuth'
import { featureError } from '@/api/featureError'
import { prepareMarkdownForDisplay } from '@/utils/markdown'
import { CourseList } from '../CoursePages'
import { PracticeAccessLink } from '../PracticeAccessLink'
import { useCtfResource } from '../hacking/useCtfResource'
import { CtfResourceState } from '../hacking/CtfUi'
import { judgeApi, isJudgeActive, verdictText, type JudgeSubmission } from '@/api/judge'
import { JudgeCodeEditor } from './JudgeCodeEditor'
import { JudgeResizeHandle } from './JudgeResizeHandle'
import { judgeFilename, judgeHighlightLanguage } from './judgeLanguage'
import { JudgeSample } from './JudgeSample'
import { JudgeVerdict, SubmissionDetail, SubmissionHistory } from './JudgeSubmissions'
import { SelectControl, type SelectControlOption } from '@/components/ui/SelectControl'
import { useJudgeProgress } from './useJudgeProgress'
import { JudgeProblems } from './JudgeCurriculum'
import { getDifficulty, levelLabel, tiers, trackLink } from './curriculumDifficulty'
import './judge.css'

const base = '/education/algorithms'
const languageLabel: Record<string, string> = { python: 'Python 3', javascript: 'JavaScript', cpp17: 'C++17' }
const languageOptions: SelectControlOption<'python' | 'javascript' | 'cpp17'>[] = [
  { value: 'python', label: 'Python 3' }, { value: 'javascript', label: 'JavaScript' }, { value: 'cpp17', label: 'C++17' },
]
export function AlgorithmsPage() {
  const { search } = useLocation()
  const { user } = useAuth()
  return <div className="judge-page">
    <Routes><Route index element={<Navigate to={`problems${search}`} replace />} /><Route path="problems" element={<JudgeProblems key={user?.id ?? 'guest'} />} /><Route path="problems/:id" element={<Problem />} />
      <Route path="submissions" element={<RequireAuth><SubmissionHistory key={user?.id ?? 'guest'} /></RequireAuth>} /><Route path="submissions/:submissionId" element={<RequireAuth><SubmissionDetail key={user?.id ?? 'guest'} /></RequireAuth>} /><Route path="courses" element={<CourseList subjectId="algorithms" />} /></Routes>
    <footer className="judge-attribution"><a href="/api/education/algorithms/source.tar.gz" aria-label="DMOJ 오픈소스 및 수정 소스 다운로드"><Icon name="github" size={16} /><span>Open Source <span aria-hidden="true">·</span> DMOJ</span><Icon name="chevron-right" size={13} /></a></footer>
  </div>
}

function Problem() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  return <ProblemSolve key={`${id}:${user?.id ?? 'guest'}`} id={id} />
}

const starters = { javascript: '// 표준 입력을 읽고 정답을 출력하세요.\nconst fs = require("fs");\nconst input = fs.readFileSync(0, "utf8").trim();\n', python: '# 표준 입력을 읽고 정답을 출력하세요.\n', cpp17: '#include <iostream>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    \n    return 0;\n}\n' }
function ProblemSolve({ id }: { id: string }) {
  const { isLoggedIn, user } = useAuth()
  const [expanded, setExpanded] = useState(false)
  const [closing, setClosing] = useState(false)
  const [codeWidth, setCodeWidth] = useState(62)
  const [readingWidth, setReadingWidth] = useState(32)
  const [inputHeight, setInputHeight] = useState(50)
  const [workspaceHeight, setWorkspaceHeight] = useState(520)
  const workspaceStyle = { '--judge-code-width': `${codeWidth}%`, '--judge-input-height': `${inputHeight}%`,
    '--judge-workspace-height': `${workspaceHeight}px` } as CSSProperties
  const dialog = useRef<HTMLDialogElement>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (expanded) {
      node.showModal()
      const overflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => { document.body.style.overflow = overflow }
    }
    if (node.open) node.close()
  }, [expanded])
  useEffect(() => {
    if (!closing) return
    const timer = window.setTimeout(() => {
      setExpanded(false)
      setClosing(false)
      expandButton.current?.focus()
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180)
    return () => window.clearTimeout(timer)
  }, [closing])
  const closeExpanded = () => setClosing(true)
  const [revision, setRevision] = useState(0)
  const load = useCallback((signal: AbortSignal) => judgeApi.problem(id, signal), [id])
  const resource = useCtfResource(load, revision)
  const [language, setLanguage] = useState<keyof typeof starters>('python')
  const [sources, setSources] = useState(starters)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<JudgeSubmission | null>(null)
  const [customInput, setCustomInput] = useState<string | null>(null)
  const [runBusy, setRunBusy] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)
  const [runResult, setRunResult] = useState<JudgeSubmission | null>(null)
  useJudgeProgress(runResult, setRunResult)
  useJudgeProgress(result, setResult)
  const grading = result ? isJudgeActive(result.verdict) : false
  const running = runResult ? isJudgeActive(runResult.verdict) : false
  const locked = busy || grading || runBusy || running
  const input = customInput ?? resource.data?.samples[0]?.input ?? ''
  const learning = resource.data?.learning
  const difficulty = learning ? getDifficulty(learning) : null
  const supported = resource.data?.languages.includes(language) ?? false
  const submit = async () => {
    if (locked || !supported || !isLoggedIn || !user?.verified) return
    if (new TextEncoder().encode(sources[language]).length > 65536) { setError('소스 코드는 64KB 이하로 제출해 주세요.'); return }
    setBusy(true); setError(null); setResult(null)
    try { setResult(await judgeApi.submit(id, language, sources[language])) }
    catch (cause) { setError(featureError(cause)) }
    finally { setBusy(false) }
  }
  const run = async () => {
    if (locked || !supported || !isLoggedIn || !user?.verified) return
    setRunError(null)
    if (new TextEncoder().encode(sources[language]).length > 65536) { setRunError('소스 코드는 64KB 이하로 입력해 주세요.'); return }
    if (new TextEncoder().encode(input).length > 32768) { setRunError('입력은 32KB 이하로 작성해 주세요.'); return }
    setRunBusy(true); setRunResult(null)
    try { setRunResult(await judgeApi.run(id, language, sources[language], input)) }
    catch (cause) { setRunError(featureError(cause)) }
    finally { setRunBusy(false) }
  }
  const clearRun = () => { setRunResult(null); setRunError(null) }
  const problemDetails = resource.data && <>
      <h2 className="judge-problem-title">{resource.data.title}</h2>
      {learning && <p className="judge-learning-goal"><span className="judge-level">{difficulty ? <><span>{tiers[difficulty.tier]}</span><strong>{difficulty.stage}</strong></> : levelLabel(null)}</span> {learning.goal}</p>}
      {(['ALGORITHM', 'DATA_STRUCTURE'] as const).map((kind) => {
        const items = resource.data?.concepts?.filter((c) => c.kind === kind) ?? []
        return items.length > 0 && <p key={kind} className="judge-learning-goal"><strong>{kind === 'ALGORITHM' ? '알고리즘' : '자료구조'}</strong>{items.map((c) => <span className="judge-concept" key={c.id}>{c.title}</span>)}</p>
      })}
      <table className="judge-info-table">
        <thead><tr><th scope="col">시간 제한</th><th scope="col">메모리 제한</th><th scope="col">지원 언어</th></tr></thead>
        <tbody><tr><td>{resource.data.timeLimitMs / 1000}초</td><td>{resource.data.memoryLimitMb} MB</td><td>{resource.data.languages.map((code) => languageLabel[code] ?? code).join(', ') || '-'}</td></tr></tbody>
      </table>
      <section className="judge-statement">
        <h3 className="judge-section-title">문제</h3>
        <div className="education-document" data-color-mode="light"><MDEditor.Markdown source={prepareMarkdownForDisplay(resource.data.statement)} skipHtml /></div>
      </section>
      {resource.data.samples.map((sample, i) => <div className="judge-examples" key={i}>
        <JudgeSample title={`예제 입력 ${i + 1}`} value={sample.input} />
        <JudgeSample title={`예제 출력 ${i + 1}`} value={sample.output} />
      </div>)}
      {learning?.hint && <LearningDisclosure title="도움말 보기"><p>{learning.hint}</p></LearningDisclosure>}
      {learning?.explanation && <LearningDisclosure title="풀이 해설 보기">
        <div className="education-document" data-color-mode="light"><MDEditor.Markdown source={prepareMarkdownForDisplay(learning.explanation)} skipHtml /></div>
      </LearningDisclosure>}
  </>
  const solveWorkspace = <>
      <section className="judge-submit"><h3>코드 작성 및 실행</h3>
        <div className="judge-workspace-frame" style={workspaceStyle}>
        <div className="judge-workspace">
        <JudgeCodeEditor value={sources[language]} language={judgeHighlightLanguage(language)}
          filename={judgeFilename(language)} disabled={locked}
          onChange={(source) => { setSources((value) => ({ ...value, [language]: source })); clearRun() }}
          toolbarEnd={<SelectControl<keyof typeof starters> label="제출 언어" className="judge-language-select" value={language} disabled={locked}
            options={languageOptions} onChange={(value) => { setLanguage(value); clearRun() }} />} />
        <JudgeResizeHandle label="코드와 입출력 너비 조절" axis="x" value={codeWidth} min={40} max={75} onChange={setCodeWidth} />
        <div className="judge-io">
          <section className="judge-input-panel">
            <div className="judge-io-heading"><label htmlFor="judge-stdin">입력</label>
              <button type="button" className="judge-copy" disabled={locked} onClick={() => { setCustomInput(null); clearRun() }}>예제 1 불러오기</button></div>
            <textarea id="judge-stdin" value={input} spellCheck={false} disabled={locked}
              aria-describedby="judge-input-help" onChange={(event) => { setCustomInput(event.target.value); clearRun() }} />
            <p id="judge-input-help" className="education-muted">입력을 바꿔 자유롭게 실행할 수 있습니다.</p>
          </section>
          <JudgeResizeHandle label="입력과 출력 높이 조절" axis="y" value={inputHeight} min={35} max={70} onChange={setInputHeight} />
          <section className="judge-output-panel" aria-labelledby="judge-output-title">
            <div className="judge-io-heading"><h4 id="judge-output-title">출력</h4>
              <span role="status">{runBusy ? '실행 요청 중…' : running ? (runResult?.verdict === 'QUEUED' ? '실행 대기 중…' : '실행 중…')
                : runResult ? (runResult.verdict === 'OK' ? '실행 완료' : runResult.verdict === 'SYSTEM_ERROR' ? '실행 서버 오류. 다시 실행해 주세요.' : verdictText[runResult.verdict] ?? runResult.verdict) : ''}</span></div>
            {runError && <p role="alert" className="education-message">{runError}</p>}
            {runResult && !running ? <>
              <pre aria-label="실행 출력">{runResult.stdout || '출력이 없습니다.'}</pre>
              {runResult.diagnostic && <pre className="judge-run-diagnostic">{runResult.diagnostic}</pre>}
            </> : <p className="judge-output-placeholder">{runBusy || running ? '실행 결과를 기다리고 있습니다.' : '실행하면 이곳에 결과가 표시됩니다.'}</p>}
          </section>
        </div>
        </div>
        <JudgeResizeHandle label="편집 영역 높이 조절" axis="y" value={workspaceHeight} min={400} max={1000} onChange={setWorkspaceHeight} pixels />
        </div>
        {!supported && <p className="education-muted">이 문제의 채점 서버는 선택한 언어를 아직 지원하지 않습니다. 코드 작성은 가능하며, 제출하려면 지원하는 언어를 선택해 주세요.</p>}
        <div className="judge-submit-row">{isLoggedIn && user?.verified
          ? <><button className="judge-submit-button judge-run-button" disabled={locked || !supported || !sources[language].trim()} onClick={() => void run()}>{runBusy || running ? '실행 중…' : '실행'}</button>
            <button className="judge-submit-button" disabled={locked || !supported || !sources[language].trim()} onClick={() => void submit()}>{busy ? '제출 중…' : grading ? '채점 중…' : '제출'}</button></>
          : <PracticeAccessLink className="education-button is-primary" action="제출하기" />}</div>
        {error && <p role="alert" className="education-message">{error}</p>}
        {busy && <div role="status" className="judge-result"><JudgeVerdict verdict="RUNNING" /><span className="education-muted">코드를 컴파일하고 테스트 케이스로 채점하고 있어요.</span></div>}
        {result && <div role="status" className="judge-result"><JudgeVerdict verdict={result.verdict} submission={result} />
          {result.diagnostic && <Link className="judge-diagnostic-link" to={`${base}/submissions/${result.id}`}>컴파일 메시지 보기</Link>}
          <Link to={`${base}/submissions`}>내 제출 기록 보기</Link></div>}
      </section>
  </>
  return <>
    <Link className="judge-back-link" to={learning ? trackLink(learning.trackId) : `${base}/problems`}><Icon name="chevron-left" size={14} />문제 목록</Link>
    <CtfResourceState {...resource} retry={() => setRevision((n) => n + 1)} />
    {resource.data && <article className="judge-problem">
      <div className="judge-solve-actions"><button ref={expandButton} type="button" className="judge-refresh" onClick={() => setExpanded(true)}>문제 보며 풀기</button></div>
      {!expanded && <>{problemDetails}{solveWorkspace}</>}
      <dialog ref={dialog} className={`judge-solve-dialog${closing ? ' is-closing' : ''}`} aria-labelledby="judge-solve-heading"
        onCancel={(event) => { event.preventDefault(); closeExpanded() }} onClose={() => { setExpanded(false); setClosing(false); expandButton.current?.focus() }}>
        <header className="judge-solve-dialog-header"><h2 id="judge-solve-heading">문제 보며 풀기</h2>
          <button type="button" className="judge-icon-button" aria-label="닫기" onClick={closeExpanded} autoFocus><Icon name="close" size={18} /></button></header>
        {expanded && <div className="judge-solve-dialog-body" style={{ '--judge-reading-width': `${readingWidth}%` } as CSSProperties}>
          <section className="judge-reading-pane" aria-label="문제와 예제">{problemDetails}</section>
          <JudgeResizeHandle label="문제와 풀이 너비 조절" axis="x" value={readingWidth} min={25} max={55} onChange={setReadingWidth} />
          <section className="judge-solving-pane" aria-label="코드와 실행 결과">{solveWorkspace}</section>
        </div>}
      </dialog>
    </article>}
  </>
}

function LearningDisclosure({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return <section className={`judge-learning${open ? ' is-open' : ''}`}>
    <button type="button" className="judge-learning-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{title}<Icon name="chevron-down" size={14} /></button>
    <div id={id} className="judge-learning-content" aria-hidden={!open} inert={!open}><div>{children}</div></div>
  </section>
}
