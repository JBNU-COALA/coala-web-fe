import { useRef, type KeyboardEvent, type PointerEvent } from 'react'

type Props = {
  label: string
  axis: 'x' | 'y'
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  pixels?: boolean
}

/** A focusable separator shared by the editor, result panels and reading pane. */
export function JudgeResizeHandle({ label, axis, value, min, max, onChange, pixels = false }: Props) {
  const drag = useRef<{ pointerId: number; start: number; value: number; size: number } | null>(null)
  const clamp = (next: number) => Math.min(max, Math.max(min, next))
  const position = (event: PointerEvent) => axis === 'x' ? event.clientX : event.clientY
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || drag.current) return
    const rect = event.currentTarget.parentElement?.getBoundingClientRect()
    const size = axis === 'x' ? rect?.width : rect?.height
    if (!size) return
    event.preventDefault()
    event.currentTarget.focus()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { pointerId: event.pointerId, start: position(event), value, size }
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (!current || event.pointerId !== current.pointerId) return
    const delta = position(event) - current.start
    onChange(clamp(Math.round(current.value + delta * (pixels ? 1 : 100 / current.size))))
  }
  const stop = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId === drag.current?.pointerId) drag.current = null
  }
  const finish = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== drag.current?.pointerId) return
    stop(event)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  const key = (event: KeyboardEvent) => {
    const decrease = axis === 'x' ? 'ArrowLeft' : 'ArrowUp'
    const increase = axis === 'x' ? 'ArrowRight' : 'ArrowDown'
    if (![decrease, increase, 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const step = pixels ? 32 : 2
    onChange(clamp(event.key === 'Home' ? min : event.key === 'End' ? max : value + (event.key === decrease ? -step : step)))
  }
  return <div className={`judge-resize-handle is-${axis}${pixels ? ' is-height' : ''}`}
    role="separator" tabIndex={0} aria-label={label} aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
    aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${value}${pixels ? 'px' : '%'}`}
    title={`${label} (방향키로 조절)`} onKeyDown={key} onPointerDown={start} onPointerMove={move}
    onPointerUp={finish} onPointerCancel={stop} onLostPointerCapture={stop} />
}
