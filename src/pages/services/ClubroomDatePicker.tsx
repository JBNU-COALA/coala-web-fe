import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from '@/components/ui/Icon'
import { addDays, dateKey, weekDays } from './clubroomTime'

function moveMonth(value: string, amount: number) {
  const date = new Date(`${value}T12:00:00Z`)
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + amount)
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
  date.setUTCDate(Math.min(day, last))
  return dateKey(date)
}
export function ClubroomDatePicker({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const [focused, setFocused] = useState(value)
  const [month, setMonth] = useState(value.slice(0, 7))
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const id = useId()
  const start = dateKey(weekDays(`${month}-01`)[0])
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const close = useCallback((restoreFocus: boolean) => {
    if (timer.current) clearTimeout(timer.current)
    setClosing(true)
    timer.current = setTimeout(() => { setOpen(false); setClosing(false); if (restoreFocus) trigger.current?.focus() }, 160)
  }, [])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  useEffect(() => {
    if (open && !closing) root.current?.querySelector<HTMLButtonElement>(`[data-date="${focused}"]`)?.focus()
  }, [open, focused, closing])
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open, close])
  const focusDay = (day: string) => { setFocused(day); setMonth(day.slice(0, 7)) }
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>, day: string) => {
    const weekday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday, End: 6 - weekday }
    if (event.key in offsets) { event.preventDefault(); focusDay(addDays(day, offsets[event.key])) }
    if (event.key === 'PageUp' || event.key === 'PageDown') { event.preventDefault(); focusDay(moveMonth(day, event.key === 'PageUp' ? -1 : 1)) }
  }
  return <div className="clubroom-datepicker" ref={root} onKeyDown={event => { if (open && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true) } }}>
    <button ref={trigger} className="clubroom-date-trigger" type="button" disabled={disabled} aria-label="날짜 선택" aria-haspopup="dialog" aria-expanded={open && !closing} aria-controls={open ? id : undefined} onClick={() => {
      if (open) close(true)
      else { setMonth(value.slice(0, 7)); setFocused(value); setOpen(true) }
    }}>{value.replaceAll('-', '. ')}<Icon name="calendar" size={16} /></button>
    {open && <div id={id} role="dialog" aria-label="날짜 선택 달력" className={`clubroom-date-popover${closing ? ' is-leaving' : ''}`} inert={closing}>
      <div className="clubroom-date-month"><button type="button" aria-label="이전 달" onClick={() => focusDay(moveMonth(`${month}-01`, -1))}><Icon name="chevron-left" size={16} /></button><strong aria-live="polite">{month.slice(0, 4)}년 {Number(month.slice(5))}월</strong><button type="button" aria-label="다음 달" onClick={() => focusDay(moveMonth(`${month}-01`, 1))}><Icon name="chevron-right" size={16} /></button></div>
      <div className="clubroom-date-grid" key={month}>
        {['월', '화', '수', '목', '금', '토', '일'].map(day => <span className="clubroom-date-weekday" key={day}>{day}</span>)}
        {days.map(day => <button type="button" key={day} data-date={day} data-outside={day.slice(0, 7) !== month || undefined} aria-label={day} aria-pressed={day === value} tabIndex={day === focused ? 0 : -1} onKeyDown={event => keyDown(event, day)} onClick={() => { onChange(day); close(true) }}>{Number(day.slice(8))}</button>)}
      </div>
    </div>}
  </div>
}
