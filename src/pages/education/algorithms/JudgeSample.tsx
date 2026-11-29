import { useEffect, useState } from 'react'

const COPIED_RESET_MS = 1500

type JudgeSampleProps = {
  title: string
  value: string
}

/** 예제 입출력 블록: 제목 옆 복사 버튼으로 값을 그대로 클립보드에 담는다. */
export function JudgeSample({ title, value }: JudgeSampleProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const timer = window.setTimeout(() => setState('idle'), COPIED_RESET_MS)
    return () => window.clearTimeout(timer)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <section className="judge-sample">
      <h3 className="judge-section-title">
        {title}
        <button type="button" className="judge-copy" onClick={() => void copy()} aria-live="polite">
          {state === 'copied' ? '복사됨' : state === 'failed' ? '복사 실패' : '복사'}
        </button>
      </h3>
      <pre>{value}</pre>
    </section>
  )
}
