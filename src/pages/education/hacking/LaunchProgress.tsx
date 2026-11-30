import { useEffect, useState } from 'react'

const TICK_MS = 400
const SOFT_CAP = 92
const DONE_HOLD_MS = 700

type LaunchProgressProps = {
  /** 환경을 만드는 요청이 진행 중인지. */
  active: boolean
  /** 진행 중 문구 (예: 환경 준비 중). */
  label: string
}

/**
 * 실습환경 준비 게이지. 서버가 진행률을 주지 않으므로 92%까지는 점점 느려지며 차고,
 * 요청이 끝나면 100%를 잠깐 보여준 뒤 사라져 접속 버튼에 자리를 넘긴다.
 */
export function LaunchProgress({ active, label }: LaunchProgressProps) {
  const [progress, setProgress] = useState({ active, visible: active, percent: active ? 4 : 0 })

  // Reset a new request before rendering it, without a second effect-driven paint.
  if (progress.active !== active) {
    setProgress({ active, visible: active || progress.visible, percent: active ? 4 : 100 })
  }

  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => {
      setProgress(current => ({
        ...current,
        percent: Math.min(SOFT_CAP, current.percent + Math.max(0.6, (SOFT_CAP - current.percent) * 0.08)),
      }))
    }, TICK_MS)
    return () => window.clearInterval(timer)
  }, [active])

  useEffect(() => {
    if (active || !progress.visible) return
    const timer = window.setTimeout(() => setProgress(current => ({ ...current, visible: false })), DONE_HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [active, progress.visible])

  const { percent, visible } = progress
  if (!visible) return null
  const rounded = Math.round(percent)
  return (
    <div className={`ctf-launch-progress${rounded >= 100 ? ' is-done' : ''}`} role="status">
      <div className="ctf-launch-progress-head">
        <span>{rounded >= 100 ? '준비 완료' : label}</span>
        <strong>{rounded}%</strong>
      </div>
      <div className="ctf-launch-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={rounded} aria-label={label}>
        <span style={{ transform: `scaleX(${percent / 100})` }} />
      </div>
    </div>
  )
}
