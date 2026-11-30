import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { featureError } from '@/api/featureError'
import { useAuth } from '@/auth/AuthContext'
import { LoadErrorState } from '@/components/ui/LoadErrorState'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { judgeApi, isJudgeActive, verdictText, type JudgeSubmission } from '@/api/judge'

const base = '/education/algorithms'
const POLL_MS = 3000

/** 백준과 같은 결과 색 구분: 맞음 초록, 틀림 빨강, 런타임 보라, 초과 주황, 컴파일 남색, 채점 중 주황(깜빡임). */
const verdictTone: Record<string, string> = {
  ACCEPTED: 'is-accepted',
  WRONG_ANSWER: 'is-wrong',
  RUNTIME_ERROR: 'is-runtime',
  TIME_LIMIT_EXCEEDED: 'is-limit',
  MEMORY_LIMIT_EXCEEDED: 'is-limit',
  OUTPUT_LIMIT_EXCEEDED: 'is-limit',
  COMPILE_ERROR: 'is-compile',
  QUEUED: 'is-running', RUNNING: 'is-running',
  SYSTEM_ERROR: 'is-system',
}

export function JudgeVerdict({ verdict, submission }: { verdict: string; submission?: JudgeSubmission }) {
  const label = verdict === 'SYSTEM_ERROR' ? '채점 서버 오류' : verdictText[verdict] ?? verdict
  return (
    <span className={`judge-verdict ${verdictTone[verdict] ?? 'is-system'}`}>
      {isJudgeActive(verdict) && <span className="judge-verdict-spinner" aria-hidden="true" />}
      <span>{verdict === 'RUNNING' && submission?.stage === 'COMPILING' ? '컴파일 중' : label}</span>
      {submission?.stage === 'TESTING' && verdict === 'RUNNING' && <span> · {submission.progress ?? 0}% ({submission.completedCases ?? 0}/{submission.totalCases ?? 0})</span>}
      {submission?.stage === 'TESTING' && verdict === 'RUNNING' && <progress aria-label="채점 진행률" value={submission.completedCases ?? 0} max={submission.totalCases || 1} />}
    </span>
  )
}

const languageLabel = (code: string) => code === 'python' ? 'Python 3' : code === 'javascript' ? 'JavaScript' : code === 'cpp17' ? 'C++17' : code
const submittedAt = (value: string) => new Date(/Z$|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`).toLocaleString('ko-KR')

type HistoryState = { rows: JudgeSubmission[] | null; error: string | null }

/**
 * 내 제출 목록. 채점 중인 제출이 있으면 화면을 비우지 않고 3초마다 조용히 다시 불러와
 * 결과가 나오는 즉시 바뀌게 하고, 모두 끝나면 새로고침을 멈춘다.
 */
function useSubmissionHistory() {
  const { isLoggedIn } = useAuth()
  const [state, setState] = useState<HistoryState>({ rows: null, error: null })
  const [revision, setRevision] = useState(0)
  const controller = useRef<AbortController | null>(null)

  const load = useCallback(async () => {
    controller.current?.abort()
    const current = new AbortController()
    controller.current = current
    try {
      const rows = isLoggedIn ? await judgeApi.submissions(current.signal) : []
      if (!current.signal.aborted) setState({ rows, error: null })
    } catch (cause) {
      if (!current.signal.aborted) setState((previous) => ({ rows: previous.rows, error: previous.rows ? null : featureError(cause) }))
    }
  }, [isLoggedIn])

  useEffect(() => {
    void load()
    return () => controller.current?.abort()
  }, [load, revision])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const changed = () => { clearTimeout(timer); timer = setTimeout(() => { void load() }, 100) }
    window.addEventListener('coala:judge-progress', changed)
    return () => { clearTimeout(timer); window.removeEventListener('coala:judge-progress', changed) }
  }, [load])
  const running = state.rows?.some((row) => isJudgeActive(row.verdict)) ?? false
  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(() => void load(), POLL_MS)
    return () => window.clearTimeout(timer)
  }, [running, state.rows, load])

  const retry = () => { setState({ rows: null, error: null }); setRevision((value) => value + 1) }
  return { ...state, running, refresh: () => void load(), retry }
}

export function SubmissionHistory() {
  const { isLoggedIn } = useAuth()
  const { rows, error, running, refresh, retry } = useSubmissionHistory()
  if (!isLoggedIn) return <p className="education-muted">COALA 로그인 후 내 제출 기록을 확인할 수 있습니다.</p>
  return <>
    <div className="education-list-heading">
      <h2>내 제출</h2>
      <span className="judge-history-actions">
        {running && <span className="judge-live" role="status"><span aria-hidden="true" />채점 결과를 기다리는 중</span>}
        <button className="judge-refresh" onClick={refresh}>새로고침</button>
      </span>
    </div>
    {error ? <LoadErrorState message={error} onRetry={retry} />
      : !rows ? <LoadingSkeleton variant="table" label="제출 기록을 불러오는 중입니다." />
        : <div className="judge-table-wrap">
          <table className="judge-table judge-history">
            <thead><tr><th>제출 번호</th><th>문제</th><th>결과</th><th>언어</th><th>제출 시각</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}>
              <td className="judge-history-id">{row.id}</td>
              <td><Link to={`${base}/problems/${row.problemId}`}>{row.problemId}. {row.title}</Link></td>
              <td className="judge-history-verdict">
                {row.diagnostic
                  ? <Link className="judge-verdict-link" to={`${base}/submissions/${row.id}`} title="컴파일 메시지 보기"><JudgeVerdict verdict={row.verdict} submission={row} /></Link>
                  : <JudgeVerdict verdict={row.verdict} submission={row} />}
              </td>
              <td>{languageLabel(row.language)}</td>
              <td>{submittedAt(row.createdAt)}</td>
            </tr>)}</tbody>
          </table>
          {!rows.length && <p className="education-muted">아직 제출한 코드가 없습니다.</p>}
        </div>}
  </>
}

/** 제출 상세: 결과와 컴파일 메시지 전체를 따로 보여준다(백준 '컴파일 에러' 페이지와 같은 흐름). */
export function SubmissionDetail() {
  const { submissionId = '' } = useParams()
  const { rows, error, retry } = useSubmissionHistory()
  const back = <Link className="judge-back-link" to={`${base}/submissions`}>내 제출로 돌아가기</Link>
  if (error) return <>{back}<LoadErrorState message={error} onRetry={retry} /></>
  if (!rows) return <>{back}<LoadingSkeleton variant="detail" label="제출 기록을 불러오는 중입니다." /></>
  // 백엔드는 제출 번호를 숫자로 내려줄 수 있어 문자열로 맞춰 비교한다.
  const row = rows.find((item) => String(item.id) === submissionId)
  if (!row) return <>{back}<p className="education-muted">제출 기록을 찾을 수 없습니다.</p></>
  return <>
    {back}
    <article className="judge-submission">
      <h2 className="judge-problem-title">제출 #{row.id}</h2>
      <table className="judge-info-table">
        <thead><tr><th scope="col">문제</th><th scope="col">결과</th><th scope="col">언어</th><th scope="col">제출 시각</th></tr></thead>
        <tbody><tr>
          <td><Link to={`${base}/problems/${row.problemId}`}>{row.problemId}. {row.title}</Link></td>
          <td><JudgeVerdict verdict={row.verdict} submission={row} /></td>
          <td>{languageLabel(row.language)}</td>
          <td>{submittedAt(row.createdAt)}</td>
        </tr></tbody>
      </table>
      {row.diagnostic
        ? <section><h3 className="judge-section-title">컴파일 메시지</h3><pre className="judge-diagnostic">{row.diagnostic}</pre></section>
        : <p className="education-muted">{isJudgeActive(row.verdict) ? '채점이 끝나면 결과가 표시됩니다.' : '표시할 컴파일 메시지가 없습니다.'}</p>}
    </article>
  </>
}
