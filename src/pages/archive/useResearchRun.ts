import axios from 'axios'
import { useCallback, useEffect, useRef, useState } from 'react'
import { isResearchRunFinished, researchApi, type ResearchEvent, type ResearchRun } from '@/api/research'

type SavedRequest = { key: string; prompt: string; runId?: string }
type Progress = { stage: 'researching' | 'verifying'; searches: number; details: number }
const emptyProgress: Progress = { stage: 'researching', searches: 0, details: 0 }

function readRequest(storageKey: string): SavedRequest | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
    return saved && typeof saved.key === 'string' && /^[A-Za-z0-9_.:-]{1,128}$/.test(saved.key)
      && typeof saved.prompt === 'string' && saved.prompt.length <= 8000
      && (saved.runId === undefined || typeof saved.runId === 'string') ? saved : null
  } catch { return null }
}

function remember(storageKey: string, request: SavedRequest | null) {
  try {
    if (request) sessionStorage.setItem(storageKey, JSON.stringify(request))
    else sessionStorage.removeItem(storageKey)
  } catch { /* Research remains usable when browser storage is unavailable. */ }
}

function updateProgress(previous: Progress, events: ResearchEvent[]): Progress {
  return events.reduce((progress, event) => {
    if (event.kind === 'stage_changed' && ['researching', 'verifying'].includes(String(event.data.stage))) {
      return { ...progress, stage: event.data.stage as Progress['stage'] }
    }
    if (event.kind === 'tool_completed' && event.data.name === 'search_publications') {
      return { ...progress, searches: progress.searches + 1 }
    }
    if (event.kind === 'tool_completed' && event.data.name === 'get_publication') {
      return { ...progress, details: progress.details + 1 }
    }
    return progress
  }, previous)
}

export function useResearchRun(userId: number) {
  const storageKey = `coala:research:${userId}`
  const [request, setRequest] = useState(() => readRequest(storageKey))
  const [prompt, setPrompt] = useState(request?.prompt ?? '')
  const [run, setRun] = useState<ResearchRun | null>(null)
  const [progress, setProgress] = useState(emptyProgress)
  const [submitting, setSubmitting] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [error, setError] = useState('')
  const [connection, setConnection] = useState<'connected' | 'retrying' | 'stopped'>('connected')
  const [revision, setRevision] = useState(0)
  const busy = useRef(false)
  const mounted = useRef(false)
  const actionController = useRef<AbortController | null>(null)
  const finished = isResearchRunFinished(run)
  const runId = request?.runId

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; actionController.current?.abort() }
  }, [])

  const receiveRun = useCallback((next: ResearchRun) => {
    // A poll already in flight must not undo an acknowledged cancellation.
    setRun(current => current?.id === next.id && isResearchRunFinished(current) ? current : next)
  }, [])

  useEffect(() => {
    if (!runId || finished) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let cursor = 0
    let failures = 0
    let progressSnapshot = emptyProgress

    async function poll() {
      let stop = false
      try {
        const current = await researchApi.get(runId!, controller.signal)
        if (controller.signal.aborted) return
        receiveRun(current)
        if (isResearchRunFinished(current)) {
          setConnection('connected')
          return
        }
        const batch = await researchApi.events(runId!, cursor, controller.signal)
        if (controller.signal.aborted) return
        const fresh = batch.events.filter(event => event.seq > cursor)
        cursor = Math.max(cursor, batch.nextAfter, ...fresh.map(event => event.seq))
        progressSnapshot = updateProgress(progressSnapshot, fresh)
        setProgress(progressSnapshot)
        setConnection('connected')
        failures = 0
      } catch (failure) {
        if (controller.signal.aborted) return
        const status = axios.isAxiosError(failure) ? failure.response?.status : undefined
        stop = status !== undefined && [401, 403, 404].includes(status)
        setConnection(stop ? 'stopped' : 'retrying')
        if (status === 404) {
          setRequest(null)
          setRun(null)
          remember(storageKey, null)
          setError('이전 연구 요청을 찾을 수 없습니다. 질문을 확인하고 다시 요청해 주세요.')
        } else if (stop) setError('로그인 상태와 이용 권한을 확인해 주세요.')
        failures++
      }
      if (!stop && !controller.signal.aborted) timer = setTimeout(() => void poll(), Math.min(1500 * 2 ** failures, 12000))
    }
    void poll()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [runId, finished, revision, receiveRun, storageKey])

  async function submit() {
    if (busy.current || (runId && !finished) || !prompt.trim()) return
    const pending = request && !request.runId ? request : { key: crypto.randomUUID(), prompt: prompt.trim() }
    busy.current = true
    setSubmitting(true)
    setError('')
    setRun(null)
    setProgress(emptyProgress)
    setConnection('connected')
    setRequest(pending)
    remember(storageKey, pending)
    const controller = new AbortController()
    actionController.current = controller
    try {
      const next = await researchApi.submit(pending.prompt, pending.key, controller.signal)
      if (!mounted.current || controller.signal.aborted) return
      const saved = { ...pending, runId: next.id }
      setRequest(saved)
      remember(storageKey, saved)
      receiveRun(next)
    } catch (failure) {
      if (!mounted.current || controller.signal.aborted) return
      const status = axios.isAxiosError(failure) ? failure.response?.status : undefined
      if (status && [400, 401, 403, 404, 409, 422, 429].includes(status)) {
        setRequest(null)
        remember(storageKey, null)
        setError(status === 429 ? '연구 요청이 많습니다. 잠시 후 다시 시도해 주세요.'
            : [401, 403].includes(status) ? '로그인 상태와 이용 권한을 확인해 주세요.'
              : '요청을 접수하지 못했습니다. 질문을 확인하고 다시 시도해 주세요.')
      } else setError('접수 여부를 확인하지 못했습니다. 같은 요청으로 다시 확인해 주세요.')
    } finally {
      busy.current = false
      if (mounted.current && !controller.signal.aborted) setSubmitting(false)
    }
  }

  async function cancel() {
    if (!runId || finished || busy.current) return
    busy.current = true
    setCancelling(true)
    setError('')
    const controller = new AbortController()
    actionController.current = controller
    try {
      const next = await researchApi.cancel(runId, controller.signal)
      if (mounted.current && !controller.signal.aborted) receiveRun(next)
    } catch {
      if (mounted.current && !controller.signal.aborted) setError('취소 여부를 확인하지 못했습니다. 진행 상태를 확인하거나 다시 취소해 주세요.')
    } finally {
      busy.current = false
      if (mounted.current && !controller.signal.aborted) setCancelling(false)
    }
  }

  function reconnect() {
    setError('')
    setConnection('retrying')
    setRevision(value => value + 1)
  }

  return {
    prompt, setPrompt, run, progress, submitting, cancelling, error, connection, submit, cancel, reconnect,
    submittedPrompt: request?.prompt ?? '',
    active: Boolean(runId && !finished), uncertain: Boolean(request && !request.runId),
  }
}
