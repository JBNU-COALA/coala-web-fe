import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { CommunityBanner } from '@/components/layout/CommunityBanner'
import { useAuth } from '@/auth/AuthContext'
import { CharacterAvatar } from '@/components/ui/CharacterAvatar'
import { ClubroomDatePicker } from './ClubroomDatePicker'
import { ClubroomNotice } from './ClubroomNotice'
import { Icon } from '@/components/ui/Icon'
import { clubRoomsApi, clubRoomError } from '@/api/clubRooms'
import { addDays, dateKey, rangeError, roomSlots, roomToday, slotState, timeLabel, timeMinutes, weekDays } from './clubroomTime'
import { useClubroomResource } from './useClubroomResource'
import { ClubroomReservations } from './ClubroomReservations'
import { ClubroomAdmin } from './ClubroomAdmin'
import { useClubroomLogin } from './useClubroomLogin'
import './clubroom.css'

type Selection = { date: string; start: number; end: number }
export function ClubroomPage() {
  const redirectToLogin = useClubroomLogin()
  const { user } = useAuth()
  const [date, setDate] = useState(() => roomToday())
  const [roomId, setRoomId] = useState<number | null>(null)
  const [roomRevision, setRoomRevision] = useState(0)
  const [revision, setRevision] = useState(0)
  const [now, setNow] = useState(Date.now)
  const [selectionClosing, setSelectionClosing] = useState(false)
  const selectionTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')
  const [selection, setSelection] = useState<Selection | null>(null)
  const [anchor, setAnchor] = useState<{ date: string; start: number } | null>(null)
  const [headcount, setHeadcount] = useState('1')
  const [purpose, setPurpose] = useState('')
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const loadRooms = useCallback((signal: AbortSignal) => clubRoomsApi.list(signal), [])
  const rooms = useClubroomResource(`rooms:${roomRevision}`, loadRooms)
  const room = rooms.data?.find(item => item.id === roomId) ?? rooms.data?.[0]
  const days = weekDays(date)
  const from = dateKey(days[0])
  const to = dateKey(days[6])
  const activeId = room?.id
  const loadSchedule = useCallback((signal: AbortSignal) => activeId === undefined ? Promise.resolve(null) : clubRoomsApi.schedule(activeId, from, to, signal), [activeId, from, to])
  const scheduleResource = useClubroomResource(`${activeId}:${from}:${to}:${revision}`, loadSchedule)
  const schedule = scheduleResource.data
  const today = roomToday(new Date(now), room?.timeZone)
  const slots = room ? roomSlots(room) : []
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    return () => { window.clearInterval(timer); if (selectionTimer.current) clearTimeout(selectionTimer.current) }
  }, [])
  const clearSelection = () => { if (selectionTimer.current) clearTimeout(selectionTimer.current); setSelectionClosing(false); setSelection(null); setAnchor(null) }
  const dismissSelection = () => { setSelectionClosing(true); selectionTimer.current = setTimeout(clearSelection, 180) }
  const changeDate = (value: string) => { if (value) { setDirection(value < date ? 'backward' : 'forward'); setDate(value); clearSelection() } }
  const refresh = () => { clearSelection(); setRevision(value => value + 1); setRoomRevision(value => value + 1) }
  const run = async (action: () => Promise<unknown>, success: string, policy = false) => {
    if (inFlight.current) return false
    inFlight.current = true
    setBusy(true)
    setMessage(null)
    try {
      await action()
      setMessage({ text: success, error: false })
      clearSelection()
      setRevision(value => value + 1)
      if (policy) setRoomRevision(value => value + 1)
      return true
    } catch (error) {
      if (redirectToLogin(error)) return false
      setMessage({ text: clubRoomError(error), error: true })
      const code = isAxiosError(error) ? error.response?.data?.errorCode : undefined
      if (['CLUB_ROOM_TIME_CONFLICT', 'CLUB_ROOM_CANCEL_CLOSED', 'POST_NOT_EDITABLE', 'CLUB_ROOM_PAST_TIME'].includes(code)) {
        clearSelection()
        setRevision(value => value + 1)
        if (policy) setRoomRevision(value => value + 1)
      }
      return false
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  const selectTime = (day: string, start: number) => {
    if (!room || !schedule || busy) return
    const next = anchor?.date === day ? { date: day, start: Math.min(anchor.start, start), end: Math.max(anchor.start, start) + room.slotMinutes } : { date: day, start, end: start + room.slotMinutes }
    const error = rangeError(room, schedule, next.date, next.start, next.end, Date.now())
    if (error) { setMessage({ text: error, error: true }); return }
    if (selectionTimer.current) clearTimeout(selectionTimer.current)
    setSelectionClosing(false)
    setMessage(null)
    setSelection(next)
    setAnchor(anchor?.date === day ? null : { date: day, start })
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!room || !schedule || !selection || selectionClosing) return
    const error = rangeError(room, schedule, selection.date, selection.start, selection.end, Date.now())
    if (error) { setMessage({ text: error, error: true }); return }
    if (!Number.isInteger(Number(headcount)) || Number(headcount) < 1 || Number(headcount) > room.capacity || !purpose.trim() || purpose.trim().length > 100) {
      setMessage({ text: `이용 인원은 1~${room.capacity}명, 목적은 1~100자로 입력해 주세요.`, error: true }); return
    }
    if (await run(() => clubRoomsApi.reserve(room.id, { date: selection.date, startTime: timeLabel(selection.start), endTime: timeLabel(selection.end), headcount: Number(headcount), purpose: purpose.trim() }), '예약이 확정되었습니다. 내 예약에서 확인할 수 있습니다.')) {
      setPurpose(''); setHeadcount('1')
    }
  }
  return <section className="clubroom-page">
    <CommunityBanner title="동아리실 예약" description="함께 공부하고 모이는 공간, 코알라 동아리실" tone="service" headingLevel={1} />
    <div className="clubroom-content">
      <ClubroomNotice message={message} />
      {rooms.loading ? <p role="status">동아리실을 불러오는 중입니다.</p> : rooms.error ? <div role="alert"><p>{rooms.error}</p><button type="button" onClick={refresh}>다시 시도</button></div> : !room ? <p className="clubroom-empty">등록된 동아리실이 없습니다.</p> : <>
        <header className="clubroom-room-info">
          <div className="clubroom-heading"><span className="clubroom-heading-icon"><Icon name="calendar" size={32} /></span><div><h2>{room.name} 예약</h2>{room.location && <p>{room.location}</p>}</div></div>
          <div className="clubroom-header-actions">{rooms.data!.length > 1 && <label><span className="clubroom-sr-only">동아리실 선택</span><select disabled={busy} value={room.id} onChange={e => { setRoomId(Number(e.target.value)); clearSelection() }}>{rooms.data!.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
            {schedule?.canManage && <ClubroomAdmin key={`${room.id}:${room.version}`} room={room} schedule={schedule} busy={busy} run={run} message={message} />}
          </div>
        </header>
        <div className="clubroom-toolbar">
          <div className="clubroom-week-heading" role="group" aria-label="주 이동">
            <button className="clubroom-icon-button" type="button" disabled={busy} aria-label="이전 주" onClick={() => changeDate(addDays(date, -7))}><Icon name="chevron-left" size={18} /></button>
            <div key={from} className="clubroom-week-title" data-direction={direction}><h2>{days[0].getUTCFullYear()}년 {days[0].getUTCMonth() + 1}월</h2><p>{from.slice(5).replace('-', '.')} — {to.slice(5).replace('-', '.')}</p></div>
            <button className="clubroom-icon-button" type="button" disabled={busy} aria-label="다음 주" onClick={() => changeDate(addDays(date, 7))}><Icon name="chevron-right" size={18} /></button>
          </div>
          <ClubroomDatePicker value={date} onChange={changeDate} disabled={busy} />
        </div>
        <div className="clubroom-legend"><span><i className="is-reserved" />예약됨</span><span><i className="is-mine" />내 예약</span><span><i className="is-blocked" />이용 제한</span></div>
        {scheduleResource.loading ? <p role="status" className="clubroom-empty">시간표를 불러오는 중입니다.</p> : scheduleResource.error ? <div role="alert"><p>{scheduleResource.error}</p><button type="button" onClick={refresh}>시간표 다시 불러오기</button></div> : schedule && <>
          <div key={from} className="clubroom-calendar" data-direction={direction} tabIndex={0} role="region" aria-label="동아리실 주간 시간표, 가로 및 세로 스크롤 가능"><table><caption className="clubroom-sr-only">{room.name} 주간 예약 시간표</caption><thead><tr><th scope="col">시간</th>{days.map(day => <th scope="col" key={dateKey(day)} aria-current={dateKey(day) === today ? 'date' : undefined}><span>{day.toLocaleDateString('ko-KR', { weekday: 'short', timeZone: 'UTC' })}</span><strong>{day.getUTCDate()}</strong></th>)}</tr></thead>
            <tbody>{slots.map(start => <tr key={start}><th scope="row">{timeLabel(start)}</th>{days.map(day => {
              const key = dateKey(day)
              const state = slotState(room, schedule, key, start, now)
              const selected = selection?.date === key && start >= selection.start && start < selection.end
              const rangeStart = selected && start === selection.start
              const rangeEnd = selected && start + room.slotMinutes === selection.end
              if (state.periodStart !== undefined && state.periodEnd !== undefined) {
                const first = Math.max(state.periodStart, timeMinutes(room.openTime))
                if (start !== first) return null
                const rowSpan = Math.max(1, (Math.min(state.periodEnd, timeMinutes(room.closeTime)) - first) / room.slotMinutes)
                const name = state.reserverName?.trim() || (state.mine ? user?.name?.trim() : '')
                const label = state.label === '이용 제한' ? state.detail || state.label : name || '예약자 비공개'
                return <td key={key} rowSpan={rowSpan} className="clubroom-occupied" data-status={state.label}>
                  <span className="clubroom-booking-label" title={state.detail} aria-label={`${key} ${timeLabel(first)}–${timeLabel(state.periodEnd)} ${label}`}>
                    {state.label !== '이용 제한' && <CharacterAvatar name={label} src={state.profileImageUrl} seed={state.mine ? user?.id : name} gender={state.mine ? user?.gender : undefined} size="xs" />}
                    <span>{label}</span>
                  </span>
                </td>
              }
              return <td key={key} data-selected={selected || undefined} data-range-end={rangeEnd || undefined}><button className="clubroom-slot" type="button" disabled={busy || state.unavailable} data-status={state.label} data-range-start={rangeStart || undefined} data-range-end={rangeEnd || undefined} aria-pressed={selected} title={state.detail} aria-label={`${key} ${timeLabel(start)} ${state.label}`} onClick={() => selectTime(key, start)}>{selected ? rangeStart ? <span className="clubroom-range-label">{timeLabel(selection.start)}–{timeLabel(selection.end)}</span> : null : null}</button></td>
            })}</tr>)}</tbody></table></div>
          {selection ? <form className={`clubroom-form${selectionClosing ? ' is-leaving' : ''}`} onSubmit={submit} aria-label="예약 정보"><div className="clubroom-form-title"><div><h2>예약하기</h2><p>{selection.date} · {timeLabel(selection.start)}–{timeLabel(selection.end)} · {selection.end - selection.start}분</p></div><button type="button" disabled={busy || selectionClosing} onClick={dismissSelection}>선택 해제</button></div>
            <fieldset disabled={busy || selectionClosing} className="clubroom-fields"><label>이용 인원<input type="number" min={1} max={room.capacity} step={1} value={headcount} onChange={e => setHeadcount(e.target.value)} required /></label><label className="clubroom-purpose">이용 목적<input maxLength={100} value={purpose} onChange={e => setPurpose(e.target.value)} placeholder="예: 알고리즘 스터디" required /></label></fieldset>
            <div className="clubroom-form-footer"><p>{room.cancelDeadlineMinutes === 0 ? '시작 시각까지 취소할 수 있습니다.' : `시작 ${room.cancelDeadlineMinutes}분 전까지 취소할 수 있습니다.`}</p><button className="clubroom-submit" type="submit" disabled={busy || selectionClosing || !!rangeError(room, schedule, selection.date, selection.start, selection.end, now)}>{busy ? '처리 중…' : '예약 확정'}</button></div>
          </form> : null}

        </>}
        <ClubroomReservations revision={revision} busy={busy} run={run} />
      </>}
    </div>
  </section>
}
