import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { researchApi, type ResearchRun } from '@/api/research'
import { useResearchRun } from './useResearchRun'

vi.mock('@/api/research', async importOriginal => ({
  ...await importOriginal<typeof import('@/api/research')>(),
  researchApi: { submit: vi.fn(), get: vi.fn(), events: vi.fn(), cancel: vi.fn() },
}))

const snapshot = (status: ResearchRun['status'] = 'running'): ResearchRun => ({
  id: 'run-1', status, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:01Z', result: null, error: null,
})
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(yes => { resolve = yes })
  return { promise, resolve }
}
async function start(result: { current: ReturnType<typeof useResearchRun> }) {
  act(() => result.current.setPrompt('강화학습 연구를 찾아줘'))
  await act(async () => { await result.current.submit() })
}

beforeEach(() => {
  sessionStorage.clear()
  vi.useFakeTimers()
  vi.mocked(researchApi.submit).mockReset().mockResolvedValue(snapshot('queued'))
  vi.mocked(researchApi.get).mockReset().mockResolvedValue(snapshot())
  vi.mocked(researchApi.events).mockReset().mockResolvedValue({ events: [], nextAfter: 0 })
  vi.mocked(researchApi.cancel).mockReset().mockResolvedValue(snapshot('cancelled'))
})
afterEach(() => { vi.useRealTimers() })

it('prevents duplicate submissions while the first response is pending', async () => {
  const pending = deferred<ResearchRun>()
  vi.mocked(researchApi.submit).mockReturnValue(pending.promise)
  const { result } = renderHook(() => useResearchRun(1))
  act(() => result.current.setPrompt('질문'))
  act(() => { void result.current.submit(); void result.current.submit() })
  expect(researchApi.submit).toHaveBeenCalledTimes(1)
  await act(async () => { pending.resolve(snapshot('queued')) })
  expect(result.current.active).toBe(true)
})

it.each(['network', '503'])('reuses an uncertain %s request after remount instead of submitting a second run', async failure => {
  const error = failure === 'network' ? new Error('Response lost') : new AxiosError('Unavailable', 'ERR_BAD_RESPONSE', undefined, undefined,
    { status: 503, statusText: '', headers: {}, data: {}, config: { headers: new AxiosHeaders() } })
  vi.mocked(researchApi.submit).mockRejectedValueOnce(error)
  const first = renderHook(() => useResearchRun(1))
  await start(first.result)
  expect(first.result.current.uncertain).toBe(true)
  const firstCall = vi.mocked(researchApi.submit).mock.calls[0]
  first.unmount()
  const second = renderHook(() => useResearchRun(1))
  expect(second.result.current.prompt).toBe('강화학습 연구를 찾아줘')
  await act(async () => { await second.result.current.submit() })
  expect(vi.mocked(researchApi.submit).mock.calls[1].slice(0, 2)).toEqual(firstCall.slice(0, 2))
})

it('restores a known run by reading its status without resubmitting it', async () => {
  sessionStorage.setItem('coala:research:1', JSON.stringify({ key: 'existing-key', prompt: '진행 중인 질문', runId: 'run-1' }))
  const { result } = renderHook(() => useResearchRun(1))
  await act(async () => {})
  expect(result.current.prompt).toBe('진행 중인 질문')
  expect(result.current.active).toBe(true)
  expect(researchApi.get).toHaveBeenCalledWith('run-1', expect.any(AbortSignal))
  expect(researchApi.submit).not.toHaveBeenCalled()
})

it('follows event cursors through research and source checks and stops at completion', async () => {
  vi.mocked(researchApi.events)
    .mockResolvedValueOnce({ events: [{ seq: 4, at: '', kind: 'tool_completed', data: { name: 'search_publications' } }], nextAfter: 4 })
    .mockResolvedValueOnce({ events: [
      { seq: 4, at: '', kind: 'tool_completed', data: { name: 'search_publications' } },
      { seq: 5, at: '', kind: 'stage_changed', data: { stage: 'verifying' } },
    ], nextAfter: 5 })
  const { result } = renderHook(() => useResearchRun(1))
  await start(result)
  expect(result.current.progress.searches).toBe(1)
  await act(async () => { await vi.advanceTimersByTimeAsync(1500) })
  expect(researchApi.events).toHaveBeenLastCalledWith('run-1', 4, expect.any(AbortSignal))
  expect(result.current.progress).toEqual({ stage: 'verifying', searches: 1, details: 0 })
  vi.mocked(researchApi.get).mockResolvedValue(snapshot('succeeded'))
  await act(async () => { await vi.advanceTimersByTimeAsync(1500) })
  expect(result.current.active).toBe(false)
  const calls = vi.mocked(researchApi.get).mock.calls.length
  await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
  expect(researchApi.get).toHaveBeenCalledTimes(calls)
})

it('reconnects after a transient poll failure without creating another run', async () => {
  vi.mocked(researchApi.get).mockRejectedValueOnce(new Error('offline'))
  const { result } = renderHook(() => useResearchRun(1))
  await start(result)
  expect(result.current.connection).toBe('retrying')
  await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
  expect(result.current.connection).toBe('connected')
  expect(researchApi.submit).toHaveBeenCalledTimes(1)
})

it('stops polling on an auth failure until the user reconnects', async () => {
  vi.mocked(researchApi.get).mockRejectedValueOnce(new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, undefined,
    { status: 401, statusText: '', headers: {}, data: {}, config: { headers: new AxiosHeaders() } }))
  const { result } = renderHook(() => useResearchRun(1))
  await start(result)
  expect(result.current.connection).toBe('stopped')
  await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
  expect(researchApi.get).toHaveBeenCalledTimes(1)
  await act(async () => { result.current.reconnect() })
  expect(result.current.connection).toBe('connected')
})

it('releases an expired saved run so its question can be edited and submitted again', async () => {
  sessionStorage.setItem('coala:research:1', JSON.stringify({ key: 'old-key', prompt: '이전 질문', runId: 'run-1' }))
  vi.mocked(researchApi.get).mockRejectedValueOnce(new AxiosError('Missing', 'ERR_BAD_REQUEST', undefined, undefined,
    { status: 404, statusText: '', headers: {}, data: {}, config: { headers: new AxiosHeaders() } }))
  const { result } = renderHook(() => useResearchRun(1))
  await act(async () => {})
  expect(result.current.active).toBe(false)
  expect(result.current.prompt).toBe('이전 질문')
  expect(sessionStorage.getItem('coala:research:1')).toBeNull()
  await act(async () => { await result.current.submit() })
  expect(researchApi.submit).toHaveBeenCalledTimes(1)
  expect(vi.mocked(researchApi.submit).mock.calls[0][1]).not.toBe('old-key')
})

it('does not let a stale poll undo cancellation and aborts the pending request', async () => {
  const pending = deferred<ResearchRun>()
  vi.mocked(researchApi.get).mockReturnValue(pending.promise)
  const { result } = renderHook(() => useResearchRun(1))
  await start(result)
  const signal = vi.mocked(researchApi.get).mock.calls[0][1]
  await act(async () => { await result.current.cancel() })
  expect(signal?.aborted).toBe(true)
  await act(async () => { pending.resolve(snapshot()) })
  expect(result.current.run?.status).toBe('cancelled')
  expect(researchApi.events).not.toHaveBeenCalled()
})

it('cleans up requests and timers on unmount and isolates stored runs by user', async () => {
  const first = renderHook(() => useResearchRun(1))
  await start(first.result)
  const signal = vi.mocked(researchApi.get).mock.calls[0][1]
  first.unmount()
  expect(signal?.aborted).toBe(true)
  const calls = vi.mocked(researchApi.get).mock.calls.length
  const second = renderHook(() => useResearchRun(2))
  expect(second.result.current.prompt).toBe('')
  expect(second.result.current.active).toBe(false)
  await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
  expect(researchApi.get).toHaveBeenCalledTimes(calls)
})
