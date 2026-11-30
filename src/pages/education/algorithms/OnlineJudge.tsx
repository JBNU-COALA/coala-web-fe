import { useCallback, useState } from 'react'
import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom'
import MDEditor from '@uiw/react-md-editor/nohighlight'
import { useAuth } from '../../../shared/auth/AuthContext'
import { RequireAuth } from '../../../shared/auth/RequireAuth'
import { featureError } from '../../../shared/api/featureError'
import { prepareMarkdownForDisplay } from '../../../shared/markdown'
import { CourseList } from '../CoursePages'
import { PracticeAccessLink } from '../PracticeAccessLink'
import { useCtfResource } from '../hacking/useCtfResource'
import { CtfResourceState } from '../hacking/CtfUi'
import { judgeApi, verdictText, type JudgeSubmission } from './api'
import { JudgeCodeEditor } from './JudgeCodeEditor'
import { JudgeSample } from './JudgeSample'
import { ListingControls } from '../../../shared/ui/ListingControls'
import { SearchField } from '../../../shared/ui/SearchField'
import { SelectControl, type SelectControlOption } from '../../../shared/ui/SelectControl'
import './judge.css'

const base = '/education/algorithms'
const languageLabel: Record<string, string> = { python: 'Python 3', javascript: 'JavaScript', cpp17: 'C++17' }
const languageOptions: SelectControlOption<'python' | 'javascript' | 'cpp17'>[] = [
  { value: 'python', label: 'Python 3' }, { value: 'javascript', label: 'JavaScript' }, { value: 'cpp17', label: 'C++17' },
]
export function AlgorithmsPage() {
  const { user } = useAuth()
  return <div className="judge-page">
    <Routes><Route index element={<Navigate to="problems" replace />} /><Route path="problems" element={<Problems />} /><Route path="problems/:id" element={<Problem />} />
      <Route path="submissions" element={<RequireAuth><History key={user?.id ?? 'guest'} /></RequireAuth>} /><Route path="courses" element={<CourseList subjectId="algorithms" />} /></Routes>
    <footer className="judge-attribution">채점 엔진 DMOJ · <a href="/api/education/algorithms/source.tar.gz">오픈소스 및 수정 소스 다운로드</a></footer>
  </div>
}

function Problems() {
  const [revision, setRevision] = useState(0)
  const [search, setSearch] = useState('')
  const resource = useCtfResource(judgeApi.problems, revision)
  const rows = resource.data?.problems.filter((p) => `${p.id} ${p.title}`.toLowerCase().includes(search.toLowerCase())) ?? []
  return <>
    <div className="judge-view-heading"><h2>알고리즘 문제</h2></div>
    <div className="judge-banner">
      <picture>
        <source media="(max-width: 640px)" srcSet="/coala-algorithms.webp" width={1774} height={887} />
        <img src="/coala-algorithms-wide.webp" alt="Coala Algorithm — 코알라 알고리즘" width={1774} height={507} />
      </picture>
    </div>
    <ListingControls label="알고리즘 문제 검색" search={<SearchField value={search} onChange={setSearch} placeholder="번호 또는 제목 검색" />} />
    <CtfResourceState {...resource} retry={() => setRevision((n) => n + 1)} />
    {resource.data && <>
      {!resource.data.available && <p className="education-message">채점 서버를 준비 중입니다. 문제와 입출력 예제를 먼저 살펴보세요.</p>}
      <div className="judge-table-wrap"><table className="judge-table"><thead><tr><th scope="col">번호</th><th scope="col">문제</th><th scope="col">지원 언어</th></tr></thead>
        <tbody>{rows.map((p) => <tr key={p.id}><td>{p.id}</td><td><Link to={`${base}/problems/${p.id}`}>{p.title}</Link></td><td>문제별 지원 언어</td></tr>)}</tbody>
      </table></div>
      {!rows.length && <p className="education-muted">{search ? '검색 결과가 없습니다.' : '등록된 문제가 없습니다.'}</p>}
    </>}
  </>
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
  const supported = resource.data?.languages.includes(language) ?? false
  const submit = async () => {
    if (busy || !supported || !isLoggedIn || !user?.verified) return
    if (new TextEncoder().encode(sources[language]).length > 65536) { setError('소스 코드는 64KB 이하로 제출해 주세요.'); return }
    setBusy(true); setError(null); setResult(null)
    try { setResult(await judgeApi.submit(id, language, sources[language])) }
    catch (cause) { setError(featureError(cause)) }
    finally { setBusy(false) }
  }
  return <>
    <Link className="judge-back-link" to={`${base}/problems`}>← 문제 목록</Link>
    <CtfResourceState {...resource} retry={() => setRevision((n) => n + 1)} />
    {resource.data && <article className="judge-problem">
      <h2 className="judge-problem-title">{resource.data.id}. {resource.data.title}</h2>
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
      <section className="judge-submit"><h3>코드 제출</h3>
        <JudgeCodeEditor value={sources[language]} language={language === 'cpp17' ? 'cpp' : language}
          filename={language === 'python' ? 'main.py' : language === 'javascript' ? 'main.js' : 'main.cpp'} disabled={busy}
          onChange={(source) => setSources((value) => ({ ...value, [language]: source }))}
          toolbarEnd={<SelectControl<keyof typeof starters> label="제출 언어" className="judge-language-select" value={language} disabled={busy}
            options={languageOptions} onChange={setLanguage} />} />
        {!supported && <p className="education-muted">이 문제의 채점 서버는 선택한 언어를 아직 지원하지 않습니다. 코드 작성은 가능하며, 제출하려면 지원하는 언어를 선택해 주세요.</p>}
        <div className="judge-submit-row">{isLoggedIn && user?.verified
          ? <button className="judge-submit-button" disabled={busy || !supported || !sources[language].trim()} onClick={() => void submit()}>{busy ? '채점 중…' : '제출'}</button>
          : <PracticeAccessLink className="education-button is-primary" action="제출하기" />}</div>
        {error && <p role="alert" className="education-message">{error}</p>}
        {busy && <p role="status">코드를 컴파일하고 테스트하고 있습니다. 잠시 기다려 주세요.</p>}
        {result && <div role="status" className={`judge-result ${result.verdict === 'ACCEPTED' ? 'accepted' : ''}`}><strong>{verdictText[result.verdict] ?? result.verdict}</strong>
          {result.diagnostic && <pre>{result.diagnostic}</pre>}<Link to={`${base}/submissions`}>내 제출 기록 보기</Link></div>}
      </section>
    </article>}
  </>
}

function History() {
  const { isLoggedIn, user } = useAuth()
  const [revision, setRevision] = useState(0)
  const load = useCallback((signal: AbortSignal) => isLoggedIn ? judgeApi.submissions(signal) : Promise.resolve([]), [isLoggedIn, user?.id])
  const resource = useCtfResource(load, revision)
  if (!isLoggedIn) return <p className="education-muted">COALA 로그인 후 내 제출 기록을 확인할 수 있습니다.</p>
  return <><div className="education-list-heading"><h2>내 제출</h2><button className="judge-refresh" onClick={() => setRevision((n) => n + 1)}>새로고침</button></div>
    <CtfResourceState {...resource} retry={() => setRevision((n) => n + 1)} />
    {resource.data && <div className="judge-table-wrap"><table className="judge-table"><thead><tr><th>문제</th><th>결과</th><th>언어</th><th>제출 시각</th></tr></thead><tbody>
      {resource.data.map((row) => <tr key={row.id}><td><Link to={`${base}/problems/${row.problemId}`}>{row.problemId}. {row.title}</Link></td>
        <td className={row.verdict === 'ACCEPTED' ? 'judge-ac' : ''}>{verdictText[row.verdict] ?? row.verdict}{row.diagnostic && <details><summary>컴파일 메시지</summary><pre>{row.diagnostic}</pre></details>}</td>
        <td>{row.language === 'python' ? 'Python 3' : row.language === 'javascript' ? 'JavaScript' : row.language === 'cpp17' ? 'C++17' : row.language}</td><td>{new Date(`${row.createdAt}Z`).toLocaleString('ko-KR')}</td></tr>)}
    </tbody></table>{!resource.data.length && <p className="education-muted">아직 제출한 코드가 없습니다.</p>}</div>}
  </>
}
