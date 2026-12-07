import { useCallback, useState } from 'react'
import { clubRoomsApi, type ReservationScope } from '@/api/clubRooms'
import { Pagination } from '@/components/ui/Pagination/Pagination'
import { useClubroomResource } from './useClubroomResource'

export function ClubroomReservations({ revision, busy, run }: {
  revision: number; busy: boolean; run: (action: () => Promise<unknown>, message: string) => Promise<boolean>
}) {
  const [scope, setScope] = useState<ReservationScope>('UPCOMING')
  const [page, setPage] = useState(0)
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const loader = useCallback((signal: AbortSignal) => clubRoomsApi.mine(scope, page, signal), [scope, page])
  const resource = useClubroomResource(`${scope}:${page}:${revision}`, loader)
  const data = resource.data
  const reservations = Array.isArray(data) ? data : data?.content ?? []
  const last = !data || (Array.isArray(data) ? data.length < 30 : data.last ?? (data.totalPages !== undefined ? page + 1 >= data.totalPages : reservations.length < 30))
  return <section className="clubroom-my" aria-label="내 예약">
    <div className="clubroom-form-title"><h2>내 예약</h2><div className="clubroom-tabs" role="group" aria-label="예약 조회 범위">
      {(['UPCOMING', 'PAST'] as const).map(value => <button type="button" key={value} aria-pressed={scope === value} disabled={busy} onClick={() => { setScope(value); setPage(0); setConfirmId(null) }}>{value === 'UPCOMING' ? '예정된 예약' : '지난 예약'}</button>)}
    </div></div>
    <div key={`${scope}:${page}:${resource.loading}`} className="clubroom-panel-transition">
    {resource.loading ? <p role="status">내 예약을 불러오는 중입니다.</p> : resource.error ? <p role="alert">{resource.error}</p> : reservations.length === 0 ? <p className="clubroom-empty">예약 내역이 없습니다.</p> : <ul className="clubroom-reservations">{reservations.map(item => <li key={item.id}>
      <div><strong>{item.roomName} · {item.date} {item.startTime.slice(0, 5)}–{item.endTime.slice(0, 5)}</strong><p>{item.purpose} · {item.headcount}명 · {item.status === 'CANCELLED' ? '취소됨' : '확정'}</p>{item.cancelledByAdmin && <p>관리자 취소{item.cancelReason ? ` · ${item.cancelReason}` : ''}</p>}</div>
      {item.cancellable && (confirmId === item.id ? <div className="clubroom-inline-actions"><span>예약을 취소할까요?</span><button type="button" disabled={busy} onClick={async () => { if (await run(() => clubRoomsApi.cancel(item.id), '예약을 취소했습니다.')) setConfirmId(null) }}>취소 확정</button><button type="button" disabled={busy} onClick={() => setConfirmId(null)}>유지</button></div> : <button type="button" disabled={busy} onClick={() => setConfirmId(item.id)}>예약 취소</button>)}
    </li>)}</ul>}
    </div>
    {!resource.loading && !resource.error && <Pagination page={page + 1} pageCount={data && !Array.isArray(data) && data.totalPages !== undefined ? data.totalPages : last ? page + 1 : page + 2} onChange={value => { if (!busy) setPage(value - 1) }} />}
  </section>
}
