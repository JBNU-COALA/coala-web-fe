import { useEffect, useId, useRef, useState } from 'react'

type HelpTipProps = {
  /** 말풍선 안에 보여줄 안내 문구. */
  text: string
  /** 스크린 리더용 버튼 이름. */
  label?: string
}

/** 작은 ? 버튼. 마우스를 올리거나 누르면 안내 말풍선이 부드럽게 나타난다. */
export function HelpTip({ text, label = '도움말' }: HelpTipProps) {
  const [pinned, setPinned] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)
  const id = useId()

  useEffect(() => {
    if (!pinned) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setPinned(false)
    }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setPinned(false) }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [pinned])

  return (
    <span ref={rootRef} className={`ctf-help${pinned ? ' is-open' : ''}`}>
      <button type="button" className="ctf-help-trigger" aria-label={label} aria-describedby={id} aria-expanded={pinned}
        onClick={() => setPinned((value) => !value)}>?</button>
      <span id={id} role="tooltip" className="ctf-help-bubble">{text}</span>
    </span>
  )
}
