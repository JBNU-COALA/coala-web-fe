import { isAxiosError } from 'axios'
import { useCallback, useState, type FormEvent } from 'react'
import client from '../../shared/api/client'
import { featureError } from '../../shared/api/featureError'
import { useApiResource } from '../../shared/hooks/useApiResource'

const base = '/api/education/jupyter/gpu'
type GpuStatus = { available: boolean; tiers: { id: string; name: string }[] }
type GpuJob = { id: string; tier: string; state: string; message: string }
type GpuOutput = { name: string; size: number; url: string }
type NotebookFile = { path: string; name: string; type: string; content?: unknown }

const terminal = new Set(['SUCCEEDED', 'FAILED_RUNTIME', 'FAILED_ENV', 'FAILED_OOM_CONFIRMED', 'FAILED_OOM_SUSPECT',
  'TIMED_OUT', 'CANCELLED', 'KILLED_BY_ADMIN', 'FAILED_SUBMISSION', 'UPLOAD_FAILED'])
const states: Record<string, string> = {
  USER_QUEUE_WAIT: '대기 중', GLOBAL_QUEUE_WAIT: '대기 중', ESCALATION_WAIT: '재배정 대기',
  ASSIGNED: 'GPU 배정됨', RUNNING: 'GPU 실행 중', CANCEL_REQUESTED: '취소 중', SUCCEEDED: '완료',
  FAILED_RUNTIME: '실행 실패', FAILED_ENV: '환경 준비 실패', FAILED_OOM_CONFIRMED: 'GPU 메모리 부족',
  FAILED_OOM_SUSPECT: 'GPU 메모리 부족 추정', TIMED_OUT: '시간 초과', CANCELLED: '취소됨',
  KILLED_BY_ADMIN: '관리자 종료', FAILED_SUBMISSION: '제출 실패', UPLOAD_FAILED: '결과 저장 실패',
}

async function gpuStatus(signal: AbortSignal) {
  return (await client.get<GpuStatus>(`${base}/status`, { signal })).data
}

async function gpuHistory(signal: AbortSignal) {
  return (await client.get<string[]>(`${base}/jobs`, { signal })).data
}

function fileCode(content: unknown, name: string) {
  if (name.toLowerCase().endsWith('.py') && typeof content === 'string') return content
  if (!content || typeof content !== 'object' || !('cells' in content) || !Array.isArray(content.cells)) {
    throw new Error('노트북 코드 셀을 읽지 못했습니다.')
  }
  const code = content.cells.filter(cell => cell?.cell_type === 'code').map(cell =>
    Array.isArray(cell.source) ? cell.source.join('') : typeof cell.source === 'string' ? cell.source : '').join('\n\n')
  if (/^\s*[%!]/m.test(code)) throw new Error('GPU 작업에는 순수 파이썬 코드를 사용해주세요. 노트북의 % 또는 ! 명령은 파이썬 코드로 바꿔주세요.')
  if (!code.trim()) throw new Error('노트북에 실행할 코드 셀이 없습니다.')
  return code
}

async function workspaceFile(href: string, path: string) {
  const segments = path.split('/')
  if (segments.some(segment => !segment || segment === '.' || segment === '..') && path !== '') {
    throw new Error('파일 경로를 확인해주세요.')
  }
  const prefix = href.slice(0, -'lab'.length)
  const response = await fetch(`${prefix}api/contents/${segments.map(encodeURIComponent).join('/')}`, {
    credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error',
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw new Error('Jupyter 파일을 불러오지 못했습니다. 저장했는지 확인해주세요.')
  return await response.json() as NotebookFile
}

export function NotebookGpuPanel({ href }: { href: string | null }) {
  const status = useApiResource(gpuStatus)
  const [historyRevision, setHistoryRevision] = useState(0)
  const history = useApiResource(gpuHistory, historyRevision)
  const [selected, setSelected] = useState('')
  const [jobRevision, setJobRevision] = useState(0)
  const id = selected || history.data?.[0] || ''
  const loadJob = useCallback(async (signal: AbortSignal) => id
    ? (await client.get<GpuJob>(`${base}/jobs/${id}`, { signal })).data : null, [id])
  const detail = useApiResource(loadJob, jobRevision, id ? 8000 : 0)
  const job = detail.data?.id === id ? detail.data : null
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [tier, setTier] = useState('')
  const [minutes, setMinutes] = useState(30)
  const [code, setCode] = useState('')
  const [path, setPath] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [output, setOutput] = useState<{ id: string; files?: GpuOutput[]; log?: string }>()

  async function act(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try { await action() }
    catch (reason) {
      const message = isAxiosError(reason) ? reason.response?.data?.message : reason instanceof Error ? reason.message : undefined
      setError(typeof message === 'string' && message ? message : featureError(reason))
    }
    finally { setBusy(false) }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!status.data?.available) return
    void act(async () => {
      const { data } = await client.post<GpuJob>(`${base}/jobs`, {
        name, description, tier: tier || status.data?.tiers[0]?.id, timeoutSeconds: minutes * 60, code,
      })
      setSelected(data.id)
      setHistoryRevision(value => value + 1)
    })
  }

  return <section className="jupyter-gpu" aria-labelledby="jupyter-gpu-heading">
    <h2 id="jupyter-gpu-heading">GPU 작업</h2>
    <p>저장한 Jupyter 노트북의 코드나 파이썬 코드를 JPUShare 대기열에 제출합니다.</p>
    {status.loading ? <p role="status">GPU 서버 확인 중…</p>
      : status.error ? <p role="alert">{status.error}</p>
      : !status.data?.available ? <p role="status">운영 백엔드에 JPUShare 키가 연결되면 GPU 작업을 제출할 수 있습니다.</p>
      : <form onSubmit={submit}>
        <div className="jupyter-gpu-fields">
          <label>작업 이름<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label>
          <label>작업 목적<input required maxLength={500} value={description} onChange={event => setDescription(event.target.value)} /></label>
          <label>GPU 서버<select value={tier || status.data.tiers[0]?.id} onChange={event => setTier(event.target.value)}>
            {status.data.tiers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label>최대 실행 시간 (분)<input type="number" required min={1} max={10080} value={minutes}
            onChange={event => setMinutes(event.target.valueAsNumber || 0)} /></label>
        </div>
        {href && <div className="jupyter-gpu-import">
          <label>Jupyter 파일 경로<input value={path} onChange={event => setPath(event.target.value)} placeholder="예: 실습.ipynb" /></label>
          <button className="education-button" type="button" disabled={!/\.(ipynb|py)$/i.test(path.trim()) || busy}
            onClick={() => void act(async () => {
              const file = await workspaceFile(href, path.trim())
              setCode(fileCode(file.content, file.name))
            })}>코드 불러오기</button>
        </div>}
        <label>파이썬 코드<textarea required rows={7} maxLength={262144} value={code} spellCheck={false}
          onChange={event => setCode(event.target.value)} /></label>
        <button type="submit" className="education-button is-primary" disabled={busy || !code.trim()}>GPU 작업 제출</button>
      </form>}
    {!!history.data?.length && <div className="jupyter-gpu-history">
      <label>내 GPU 작업<select value={id} onChange={event => setSelected(event.target.value)}>
        {history.data.map(jobId => <option value={jobId} key={jobId}>{jobId}</option>)}
      </select></label>
      {detail.error && <p role="alert">{detail.error}</p>}
      {job && <>
        <p role="status">{states[job.state] || job.state}{job.tier ? ` · ${job.tier}` : ''}</p>
        {job.message && <p>{job.message}</p>}
        <div className="jupyter-page-actions">
          <button className="education-button" type="button" disabled={busy} onClick={() => void act(async () => {
            const [out, err] = await Promise.all(['stdout', 'stderr'].map(stream =>
              client.get<string[]>(`${base}/jobs/${id}/log`, { params: { stream } })))
            setOutput({ id, log: [...out.data, ...err.data].join('\n') || '표시할 로그가 없습니다.' })
          })}>로그 보기</button>
          {terminal.has(job.state) ? <button className="education-button" type="button" disabled={busy} onClick={() => void act(async () => {
            const { data } = await client.get<GpuOutput[]>(`${base}/jobs/${id}/results`)
            setOutput({ id, files: data })
          })}>결과 파일</button>
            : <button className="education-button" type="button" disabled={busy || job.state === 'CANCEL_REQUESTED'} onClick={() => void act(async () => {
              await client.post(`${base}/jobs/${id}/cancel`)
              setJobRevision(value => value + 1)
            })}>GPU 작업 취소</button>}
        </div>
      </>}
    </div>}
    {history.error && <p role="alert">{history.error}</p>}
    {output?.id === id && output.log && <pre>{output.log}</pre>}
    {output?.id === id && output.files && (output.files.length
      ? <ul>{output.files.map(file => <li key={file.name}><a href={file.url} target="_blank" rel="noopener noreferrer">{file.name}</a></li>)}</ul>
      : <p>결과 파일이 없습니다.</p>)}
    {error && <p role="alert">{error}</p>}
  </section>
}
