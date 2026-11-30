import { useCallback, useState } from 'react'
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
import { judgeApi, isJudgeActive, type JudgeSubmission } from '@/api/judge'
import { JudgeCodeEditor } from './JudgeCodeEditor'
import { judgeFilename, judgeHighlightLanguage } from './judgeLanguage'
import { JudgeSample } from './JudgeSample'
import { JudgeVerdict, SubmissionDetail, SubmissionHistory } from './JudgeSubmissions'
import { SelectControl, type SelectControlOption } from '@/components/ui/SelectControl'
import { useJudgeProgress } from './useJudgeProgress'
import { JudgeProblems } from './JudgeCurriculum'
import { getDifficulty, levelLabel, trackLink } from './curriculumDifficulty'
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
    <footer className="judge-attribution">채점 엔진 DMOJ · <a href="/api/education/algorithms/source.tar.gz">오픈소스 및 수정 소스 다운로드</a></footer>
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
  const [revision, setRevision] = useState(0)
  const load = useCallback((signal: AbortSignal) => judgeApi.problem(id, signal), [id])
  const resource = useCtfResource(load, revision)
  const [language, setLanguage] = useState<keyof typeof starters>('python')
  const [sources, setSources] = useState(starters)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<JudgeSubmission | null>(null)
  useJudgeProgress(result, setResult)
  const grading = result ? isJudgeActive(result.verdict) : false
  const learning = resource.data?.learning
  const supported = resource.data?.languages.includes(language) ?? false
  const submit = async () => {
    if (busy || grading || !supported || !isLoggedIn || !user?.verified) return
    if (new TextEncoder().encode(sources[language]).length > 65536) { setError('소스 코드는 64KB 이하로 제출해 주세요.'); return }
    setBusy(true); setError(null); setResult(null)
    try { setResult(await judgeApi.submit(id, language, sources[language])) }
    catch (cause) { setError(featureError(cause)) }
    finally { setBusy(false) }
  }
  return <>
    <Link className="judge-back-link" to={learning ? trackLink(learning.trackId) : `${base}/problems`}><Icon name="chevron-left" size={14} />문제 목록</Link>
    <CtfResourceState {...resource} retry={() => setRevision((n) => n + 1)} />
    {resource.data && <article className="judge-problem">
      <h2 className="judge-problem-title">{resource.data.id}. {resource.data.title}</h2>
      {learning && <p className="judge-learning-goal"><span className="judge-level">{levelLabel(getDifficulty(learning))}</span> {learning.goal}</p>}
      {(['ALGORITHM', 'DATA_STRUCTURE'] as const).map((kind) => {
        const items = resource.data?.concepts?.filter((c) => c.kind === kind) ?? []
        return items.length > 0 && <p key={kind} className="judge-learning-goal"><strong>{kind === 'ALGORITHM' ? '알고리즘' : '자료구조'}</strong>{items.map((c) => c.title).join(' · ')}</p>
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
      {learning?.hint && <details className="judge-learning"><summary>도움말 보기</summary><p>{learning.hint}</p></details>}
      <section className="judge-submit"><h3>코드 제출</h3>
        <JudgeCodeEditor value={sources[language]} language={judgeHighlightLanguage(language)}
          filename={judgeFilename(language)} disabled={busy || grading}
          onChange={(source) => setSources((value) => ({ ...value, [language]: source }))}
          toolbarEnd={<SelectControl<keyof typeof starters> label="제출 언어" className="judge-language-select" value={language} disabled={busy || grading}
            options={languageOptions} onChange={setLanguage} />} />
        {!supported && <p className="education-muted">이 문제의 채점 서버는 선택한 언어를 아직 지원하지 않습니다. 코드 작성은 가능하며, 제출하려면 지원하는 언어를 선택해 주세요.</p>}
        <div className="judge-submit-row">{isLoggedIn && user?.verified
          ? <button className="judge-submit-button" disabled={busy || grading || !supported || !sources[language].trim()} onClick={() => void submit()}>{busy ? '제출 중…' : grading ? '채점 중…' : '제출'}</button>
          : <PracticeAccessLink className="education-button is-primary" action="제출하기" />}</div>
        {error && <p role="alert" className="education-message">{error}</p>}
        {busy && <div role="status" className="judge-result"><JudgeVerdict verdict="RUNNING" /><span className="education-muted">코드를 컴파일하고 테스트 케이스로 채점하고 있어요.</span></div>}
        {result && <div role="status" className="judge-result"><JudgeVerdict verdict={result.verdict} submission={result} />
          {result.diagnostic && <Link className="judge-diagnostic-link" to={`${base}/submissions/${result.id}`}>컴파일 메시지 보기</Link>}
          <Link to={`${base}/submissions`}>내 제출 기록 보기</Link></div>}
      </section>
      {learning?.explanation && <details className="judge-learning"><summary>풀이 해설 보기</summary>
        <div className="education-document" data-color-mode="light"><MDEditor.Markdown source={prepareMarkdownForDisplay(learning.explanation)} skipHtml /></div>
      </details>}
    </article>}
  </>
}

