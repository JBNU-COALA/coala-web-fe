import { useEffect, type Dispatch, type SetStateAction } from 'react'
import { judgeApi, isJudgeActive, type JudgeSubmission } from '@/api/judge'

/** SSE is an invalidation signal. Refresh on reconnect and retain a low-frequency recovery poll. */
export function useJudgeProgress(result: JudgeSubmission | null, setResult: Dispatch<SetStateAction<JudgeSubmission | null>>) {
  const id = result?.id
  const active = result ? isJudgeActive(result.verdict) : false
  useEffect(() => {
    if (!id || !active) return
    let disposed = false
    let pending = false
    let again = false
    const controller = new AbortController()
    async function load() {
      if (pending) { again = true; return }
      pending = true
      try {
        const next = await judgeApi.submission(id!, controller.signal)
        if (!disposed) setResult(current => current?.id === next.id && (next.version ?? 0) >= (current.version ?? 0) ? next : current)
      } catch { /* Preserve the last confirmed progress and retry on the next signal. */ }
      finally { pending = false; if (again && !disposed) { again = false; void load() } }
    }
    const changed = () => { void load() }
    window.addEventListener('coala:judge-progress', changed)
    const recovery = window.setInterval(changed, 10000)
    changed()
    return () => { disposed = true; controller.abort(); window.clearInterval(recovery); window.removeEventListener('coala:judge-progress', changed) }
  }, [id, active, setResult])
}
