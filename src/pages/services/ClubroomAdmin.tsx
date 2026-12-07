import { useId, useState, type FormEvent } from 'react'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Icon } from '@/components/ui/Icon'
import { clubRoomsApi, type ClubRoom, type RoomSchedule, type RoomPolicy } from '@/api/clubRooms'

export function ClubroomAdmin({ room, schedule, busy, run, message }: {
  room: ClubRoom; schedule: RoomSchedule; busy: boolean; message: { text: string; error: boolean } | null
  run: (action: () => Promise<unknown>, message: string, policy?: boolean) => Promise<boolean>
}) {
  const policyFormId = useId()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'reservations' | 'blocks' | 'policy'>('reservations')
  const [policy, setPolicy] = useState<RoomPolicy>(() => ({ name: room.name, location: room.location, capacity: room.capacity, openTime: room.openTime.slice(0, 5), closeTime: room.closeTime.slice(0, 5), maxDurationMinutes: room.maxDurationMinutes, bookingWindowDays: room.bookingWindowDays, cancelDeadlineMinutes: room.cancelDeadlineMinutes, maxActiveReservations: room.maxActiveReservations, version: room.version }))
  const [cancelId, setCancelId] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [removeId, setRemoveId] = useState<number | null>(null)
  const [allDay, setAllDay] = useState(true)
  const submitBlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await run(async () => {
      const result = await clubRoomsApi.block(room.id, { date: String(data.get('date')), reason: String(data.get('reason')).trim(), cancelConflicts: data.get('cancelConflicts') === 'on', ...(allDay ? {} : { startTime: String(data.get('startTime')), endTime: String(data.get('endTime')) }) })
      return result
    }, '이용 제한을 등록했습니다.')
  }
  return <div className="clubroom-management">
    <button className="ghost-button" type="button" disabled={busy} onClick={() => setOpen(true)}><Icon name="settings" size={14} />관리</button>
    <ConfirmDialog open={open} title="동아리실 관리" description={`${schedule.from} — ${schedule.to}`} confirmLabel="닫기" cancelLabel="닫기" hideCancel onConfirm={() => { if (!busy) setOpen(false) }} onCancel={() => { if (!busy) setOpen(false) }} className="clubroom-admin-dialog" footer={<>
      <button type="button" disabled={busy} onClick={() => setOpen(false)}>닫기</button>
      {tab === 'policy' && <button className="clubroom-submit" type="submit" form={policyFormId} disabled={busy}>저장</button>}
    </>}>
    <div className="clubroom-admin">
      <div className="clubroom-tabs" role="group" aria-label="관리 항목">{([{ value: 'reservations', label: '예약' }, { value: 'blocks', label: '이용 제한' }, { value: 'policy', label: '설정' }] as const).map(item => <button key={item.value} type="button" disabled={busy} aria-pressed={tab === item.value} onClick={() => setTab(item.value)}>{item.label}</button>)}</div>
      {message?.error && <p role="alert" className="clubroom-notice is-error">{message.text}</p>}
    <div className="clubroom-panel-transition" key={tab}>
    {tab === 'policy' && <>

    <form id={policyFormId} onSubmit={event => { event.preventDefault(); void run(() => clubRoomsApi.update(room.id, { ...policy, name: policy.name.trim(), location: policy.location?.trim() || null }), '운영 정책을 저장했습니다.', true) }}>
      <h2>운영 정책</h2><p>확정된 예약은 유지됩니다. 취소 마감은 변경된 정책이 적용됩니다.</p>
      <fieldset disabled={busy} className="clubroom-fields">
        <label>동아리실 이름<input required value={policy.name} onChange={e => setPolicy({ ...policy, name: e.target.value })} /></label>
        <label>위치<input value={policy.location ?? ''} onChange={e => setPolicy({ ...policy, location: e.target.value })} /></label>
        {(['openTime', 'closeTime'] as const).map(key => <label key={key}>{key === 'openTime' ? '운영 시작' : '운영 종료'}<input required type="time" step={room.slotMinutes * 60} value={policy[key]} onChange={e => setPolicy({ ...policy, [key]: e.target.value })} /></label>)}
        {([{ key: 'capacity', label: '정원', min: 1, step: 1 }, { key: 'maxDurationMinutes', label: '최대 이용 시간 (분)', min: room.slotMinutes, step: room.slotMinutes }, { key: 'bookingWindowDays', label: '예약 가능 기간 (일)', min: 0, step: 1 }, { key: 'cancelDeadlineMinutes', label: '취소 마감 (시작 전 분)', min: 0, step: 1 }, { key: 'maxActiveReservations', label: '1인 보유 한도', min: 1, step: 1 }] as const).map(({ key, label, min, step }) => <label key={key}>{label}<input required type="number" min={min} step={step} value={policy[key]} onChange={e => setPolicy({ ...policy, [key]: Number(e.target.value) })} /></label>)}
      </fieldset>
    </form>
    </>}
    {tab === 'blocks' && <>
    <form onSubmit={submitBlock}><h2>이용 제한 등록</h2><p>사유는 모든 회원에게 공개됩니다. 개인 정보를 적지 마세요.</p>
      <fieldset disabled={busy} className="clubroom-fields">
        <label>제한 날짜<input type="date" name="date" required /></label><label>제한 사유<input name="reason" required /></label>
        <label className="clubroom-checkbox"><input type="checkbox" checked={allDay} onChange={e => setAllDay(e.target.checked)} />운영 시간 전체</label>
        {!allDay && <><label>시작 시간<input name="startTime" type="time" step={room.slotMinutes * 60} required /></label><label>종료 시간<input name="endTime" type="time" step={room.slotMinutes * 60} required /></label></>}
        <label className="clubroom-checkbox"><input type="checkbox" name="cancelConflicts" />겹치는 확정 예약도 취소하고 회원에게 알림</label>
      </fieldset><button type="submit" disabled={busy}>이용 제한 등록</button>
    </form>
    <ul className="clubroom-reservations">{schedule.blocks.map(block => <li key={block.id}><span>{block.date} {block.startTime.slice(0, 5)}–{block.endTime.slice(0, 5)} · {block.reason}</span>{removeId === block.id ? <div className="clubroom-inline-actions"><button disabled={busy} type="button" onClick={() => void run(() => clubRoomsApi.unblock(block.id), '이용 제한을 해제했습니다.')}>해제 확정</button><button type="button" onClick={() => setRemoveId(null)}>유지</button></div> : <button disabled={busy} type="button" onClick={() => setRemoveId(block.id)}>해제</button>}</li>)}</ul>
    </>}
    {tab === 'reservations' && <>
    {schedule.reservations.length === 0 && <p className="clubroom-empty">이번 주 예약이 없습니다.</p>}<ul className="clubroom-reservations">{schedule.reservations.map((item, index) => <li key={item.id ?? index}><div><strong>{item.date} {item.startTime.slice(0, 5)}–{item.endTime.slice(0, 5)} · {item.reserverName ?? '회원'}</strong><p>{item.purpose} · {item.headcount}명</p></div>{item.id !== undefined && <button type="button" disabled={busy} onClick={() => { setCancelId(item.id!); setReason('') }}>관리자 취소</button>}</li>)}</ul>
    {cancelId !== null && <form className="clubroom-cancel-form clubroom-panel-transition" onSubmit={async e => { e.preventDefault(); if (await run(() => clubRoomsApi.cancel(cancelId, reason.trim()), '예약을 취소하고 회원에게 알렸습니다.')) setCancelId(null) }}>
      <label>관리자 취소 사유<textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="예약자에게 안내할 취소 사유를 입력해 주세요." disabled={busy} required autoFocus /></label>
      <div className="clubroom-cancel-actions">
        <button type="button" disabled={busy} onClick={() => setCancelId(null)}>돌아가기</button>
        <button className="clubroom-submit" type="submit" disabled={busy || !reason.trim()}>예약 취소 확정</button>
      </div>
    </form>}
    </>}
    </div>
    </div>
    </ConfirmDialog>
  </div>
}
