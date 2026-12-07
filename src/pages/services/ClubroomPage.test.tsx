import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { clearAuthSession } from '@/auth/tokenStorage'
import { ClubroomPage } from './ClubroomPage'
import { clubRoomsApi, type ClubRoom, type RoomSchedule, type Reservation } from '@/api/clubRooms'
import { addDays, dateKey, rangeError, roomToday, roomSlots, slotState, weekDays } from './clubroomTime'

vi.mock('@/auth/AuthContext', () => ({ useAuth: () => ({ user: { name: '최홍석' } }) }))

vi.mock('@/auth/tokenStorage', async importOriginal => ({ ...await importOriginal<typeof import('@/auth/tokenStorage')>(), clearAuthSession: vi.fn() }))

vi.mock('@/api/clubRooms', async importOriginal => ({
  ...await importOriginal<typeof import('@/api/clubRooms')>(),
  clubRoomsApi: { list: vi.fn(), schedule: vi.fn(), reserve: vi.fn(), mine: vi.fn(), cancel: vi.fn(), update: vi.fn(), block: vi.fn(), unblock: vi.fn() },
}))
const room: ClubRoom = { id: 1, name: '동아리실', location: '공대', capacity: 3, openTime: '09:00', closeTime: '12:00', slotMinutes: 30, maxDurationMinutes: 60, bookingWindowDays: 2, cancelDeadlineMinutes: 60, maxActiveReservations: 2, timeZone: 'Asia/Seoul', approval: 'IMMEDIATE', version: 4 }
const schedule: RoomSchedule = { roomId: 1, from: '2026-12-07', to: '2026-12-13', canManage: false, reservations: [], blocks: [] }
const reservation: Reservation = { id: 42, roomId: 1, roomName: '동아리실', date: '2026-12-08', startTime: '10:00', endTime: '11:00', startAt: '2026-12-08T10:00+09:00', endAt: '2026-12-08T11:00+09:00', headcount: 2, purpose: '스터디', status: 'CONFIRMED', cancelledByAdmin: false, cancelReason: null, cancellable: true, createdAt: '2026-12-07T00:00:00Z' }
const conflict = (code: string) => ({ isAxiosError: true, response: { status: 409, data: { errorCode: code } } })
const button = (time: string, day = '2026-12-08') => screen.getByLabelText(`${day} ${time} 시간 선택`)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-07T09:00:00+09:00'))
  vi.mocked(clubRoomsApi.list).mockResolvedValue([room])
  vi.mocked(clubRoomsApi.schedule).mockResolvedValue(schedule)
  vi.mocked(clubRoomsApi.mine).mockResolvedValue({ content: [], last: true })
  vi.mocked(clubRoomsApi.reserve).mockResolvedValue(reservation)
  vi.mocked(clubRoomsApi.cancel).mockResolvedValue({ ...reservation, status: 'CANCELLED', cancellable: false })
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.resetAllMocks() })

function LoginDestination() {
  const location = useLocation()
  return <div>로그인 화면<output>{location.state?.from?.pathname}{location.state?.from?.search}{location.state?.from?.hash}</output></div>
}
function renderPage() {
  return render(<MemoryRouter initialEntries={['/services/clubroom?week=current#calendar']}><Routes><Route path="/services/clubroom" element={<ClubroomPage />} /><Route path="/login" element={<LoginDestination />} /></Routes></MemoryRouter>)
}
async function renderCalendar() {
  renderPage()
  await screen.findByLabelText('2026-12-08 10:00 시간 선택')
}
describe('clubroom time policy', () => {
  it('uses Korean dates independently of browser timezone and handles year boundaries', () => {
    expect(roomToday(new Date('2026-12-07T16:00:00Z'))).toBe('2026-12-08')
    expect(weekDays('2027-01-01').map(dateKey)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('uses policy hours, inclusive booking window, and exclusive reservation end', () => {
    expect(roomSlots(room)).toEqual([540, 570, 600, 630, 660, 690])
    expect(slotState(room, schedule, '2026-12-09', 600, Date.now()).unavailable).toBe(false)
    expect(slotState(room, schedule, '2026-12-10', 600, Date.now()).unavailable).toBe(true)
    expect(slotState(room, schedule, '2026-12-07', 540, Date.now()).unavailable).toBe(true)
    const occupied = { ...schedule, reservations: [{ ...reservation, mine: false }] }
    expect(slotState(room, occupied, '2026-12-08', 630, Date.now()).unavailable).toBe(true)
    expect(slotState(room, occupied, '2026-12-08', 660, Date.now()).unavailable).toBe(false)
    expect(rangeError(room, schedule, '2026-12-08', 540, 630, Date.now())).toContain('최대 60분')
  })
})
describe('clubroom reservation API flow', () => {
  it('selects an inclusive range in reverse order and sends a trimmed reservation', async () => {
    await renderCalendar()
    fireEvent.click(button('10:30'))
    fireEvent.click(button('10:00'))
    expect(button('10:00').getAttribute('aria-pressed')).toBe('true')
    expect(button('10:30').getAttribute('aria-pressed')).toBe('true')
    expect(button('10:00').textContent).toBe('10:00–11:00')
    expect(button('10:30').textContent).toBe('')
    expect(screen.queryByLabelText('종료 시간')).toBeNull()
    expect(button('11:00').getAttribute('aria-pressed')).toBe('false')
    expect((screen.getByLabelText('이용 인원') as HTMLInputElement).max).toBe('3')
    fireEvent.change(screen.getByLabelText('이용 인원'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('이용 목적'), { target: { value: ' 스터디 ' } })
    fireEvent.submit(screen.getByRole('form', { name: '예약 정보' }))
    await waitFor(() => expect(clubRoomsApi.reserve).toHaveBeenCalledWith(1, { date: '2026-12-08', startTime: '10:00', endTime: '11:00', headcount: 2, purpose: '스터디' }))
    await screen.findByText('예약이 확정되었습니다. 내 예약에서 확인할 수 있습니다.')
    expect(screen.queryByRole('form', { name: '예약 정보' })).toBeNull()
  })
  it('merges each reservation into a centered cell and uses reserver names', async () => {
    vi.mocked(clubRoomsApi.schedule).mockResolvedValue({ ...schedule, reservations: [
      { ...reservation, startTime: '09:00', endTime: '10:00', mine: true },
      { ...reservation, id: 43, startTime: '10:00', endTime: '11:00', mine: false, reserverName: '김코알라' },
    ] })
    renderPage()
    const mine = await screen.findByText('최홍석')
    const other = screen.getByText('김코알라')
    expect(mine.closest('td')?.rowSpan).toBe(2)
    expect(other.closest('td')?.rowSpan).toBe(2)
    expect(mine.closest('td')).not.toBe(other.closest('td'))
    expect(screen.getAllByText('최홍석')).toHaveLength(1)
    expect(screen.queryByText(/예약 가능$/)).toBeNull()
    expect(screen.queryByRole('navigation', { name: '목록 페이지' })).toBeNull()
  })
  it('finishes deselection after the exit animation and cancels it for a new selection', async () => {
    await renderCalendar()
    vi.useFakeTimers()
    fireEvent.click(button('10:00'))
    fireEvent.click(screen.getByRole('button', { name: '선택 해제' }))
    expect(screen.getByRole('form', { name: '예약 정보' }).classList.contains('is-leaving')).toBe(true)
    act(() => vi.advanceTimersByTime(180))
    expect(screen.queryByRole('form', { name: '예약 정보' })).toBeNull()
    fireEvent.click(button('10:00'))
    fireEvent.click(screen.getByRole('button', { name: '선택 해제' }))
    fireEvent.click(button('10:30'))
    act(() => vi.advanceTimersByTime(180))
    expect(screen.getByRole('form', { name: '예약 정보' }).classList.contains('is-leaving')).toBe(false)
  })
  it('prevents a range from crossing a reservation and starts a new range on another date', async () => {
    vi.mocked(clubRoomsApi.schedule).mockResolvedValue({ ...schedule, reservations: [{ ...reservation, startTime: '10:30', endTime: '11:00', mine: false }] })
    await renderCalendar()
    fireEvent.click(button('10:00'))
    fireEvent.click(button('11:00'))
    expect(screen.getByRole('alert').textContent).toContain('최대 60분')
    expect(button('11:00').getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText('예약자 비공개').closest('td')?.rowSpan).toBe(1)
    fireEvent.click(button('10:00', '2026-12-09'))
    expect(button('10:00').getAttribute('aria-pressed')).toBe('false')
    expect(button('10:00', '2026-12-09').getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('button', { name: '관리' })).toBeNull()
  })
  it('rejects an otherwise valid-duration range containing a block', () => {
    const blocked = { ...schedule, blocks: [{ id: 7, date: '2026-12-08', startTime: '10:30', endTime: '11:00', startAt: '', endAt: '', reason: '행사' }] }
    expect(rangeError(room, blocked, '2026-12-08', 600, 660, Date.now())).toContain('예약할 수 없는 시간')
  })
  it('refreshes the schedule after a concurrent reservation conflict', async () => {
    vi.mocked(clubRoomsApi.reserve).mockRejectedValue(conflict('CLUB_ROOM_TIME_CONFLICT'))
    await renderCalendar()
    fireEvent.click(button('10:00'))
    fireEvent.change(screen.getByLabelText('이용 목적'), { target: { value: '스터디' } })
    fireEvent.submit(screen.getByRole('form', { name: '예약 정보' }))
    await waitFor(() => expect(clubRoomsApi.schedule).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('alert').textContent).toContain('새로 불러온 시간표')
    expect(screen.queryByRole('form', { name: '예약 정보' })).toBeNull()
  })
  it('ignores an old schedule response after navigating to another week', async () => {
    let resolve!: (value: RoomSchedule) => void
    vi.mocked(clubRoomsApi.schedule).mockReturnValueOnce(new Promise(done => { resolve = done })).mockResolvedValueOnce({ ...schedule, from: '2026-12-14', to: '2026-12-20' })
    renderPage()
    await waitFor(() => expect(clubRoomsApi.schedule).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('table')).toBeNull()
    fireEvent.click(screen.getByLabelText('다음 주'))
    await screen.findByLabelText('2026-12-14 10:00 예약 불가')
    await act(async () => resolve({ ...schedule, reservations: [{ ...reservation, date: '2026-12-14', mine: false }] }))
    expect(screen.queryByLabelText('2026-12-14 10:00 예약됨')).toBeNull()
    expect(screen.getByLabelText('2026-12-14 10:00 예약 불가')).toBeTruthy()
  })
  it('does not send duplicate reservation requests while one is pending', async () => {
    let resolve!: (value: Reservation) => void
    vi.mocked(clubRoomsApi.reserve).mockReturnValue(new Promise(done => { resolve = done }))
    await renderCalendar()
    fireEvent.click(button('10:00'))
    fireEvent.change(screen.getByLabelText('이용 목적'), { target: { value: '스터디' } })
    const form = screen.getByRole('form', { name: '예약 정보' })
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(clubRoomsApi.reserve).toHaveBeenCalledTimes(1)
    await act(async () => resolve(reservation))
    await screen.findByText('예약이 확정되었습니다. 내 예약에서 확인할 수 있습니다.')
  })
  it('requires explicit opt-in to cancel conflicting reservations for an all-day block', async () => {
    vi.mocked(clubRoomsApi.schedule).mockResolvedValue({ ...schedule, canManage: true })
    vi.mocked(clubRoomsApi.block).mockRejectedValueOnce(conflict('CLUB_ROOM_BLOCK_CONFLICT')).mockResolvedValueOnce({ block: { id: 7, date: '2026-12-08', startTime: '09:00', endTime: '12:00', startAt: '', endAt: '', reason: '행사' }, cancelledReservations: 1 })
    await renderCalendar()
    fireEvent.click(screen.getByRole('button', { name: '관리' }))
    fireEvent.click(screen.getByRole('button', { name: '이용 제한' }))
    fireEvent.change(screen.getByLabelText('제한 날짜'), { target: { value: '2026-12-08' } })
    fireEvent.change(screen.getByLabelText('제한 사유'), { target: { value: '행사' } })
    fireEvent.click(screen.getByRole('button', { name: '이용 제한 등록' }))
    await screen.findAllByText('확정 예약과 겹칩니다. 함께 취소하려면 해당 옵션을 선택해 주세요.')
    expect(clubRoomsApi.block).toHaveBeenLastCalledWith(1, { date: '2026-12-08', reason: '행사', cancelConflicts: false })
    fireEvent.click(screen.getByLabelText('겹치는 확정 예약도 취소하고 회원에게 알림'))
    fireEvent.click(screen.getByRole('button', { name: '이용 제한 등록' }))
    await screen.findByText('이용 제한을 등록했습니다.')
    expect(clubRoomsApi.block).toHaveBeenLastCalledWith(1, { date: '2026-12-08', reason: '행사', cancelConflicts: true })
  })
  it('uses server cancellable and confirms cancellation before sending it', async () => {
    vi.mocked(clubRoomsApi.mine).mockResolvedValue({ content: [reservation, { ...reservation, id: 43, cancellable: false }], last: true })
    await renderCalendar()
    const cancel = await screen.findAllByRole('button', { name: '예약 취소' })
    expect(cancel).toHaveLength(1)
    fireEvent.click(cancel[0])
    expect(clubRoomsApi.cancel).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '취소 확정' }))
    await screen.findByText('예약을 취소했습니다.')
    expect(clubRoomsApi.cancel).toHaveBeenCalledWith(42)
  })
  it.each(['list', 'schedule', 'mine'] as const)('opens login instead of an error when %s returns 401', async method => {
    vi.mocked(clubRoomsApi[method]).mockRejectedValue({ isAxiosError: true, response: { status: 401 } })
    renderPage()
    await screen.findByText('로그인 화면')
    expect(screen.getByText('/services/clubroom?week=current#calendar')).toBeTruthy()
    expect(clearAuthSession).toHaveBeenCalled()
    expect(screen.queryByText('로그인이 필요합니다. 다시 로그인해 주세요.')).toBeNull()
  })
  it('opens login when submitting a reservation returns 401', async () => {
    vi.mocked(clubRoomsApi.reserve).mockRejectedValue({ isAxiosError: true, response: { status: 401 } })
    await renderCalendar()
    fireEvent.click(button('10:00'))
    fireEvent.change(screen.getByLabelText('이용 목적'), { target: { value: '스터디' } })
    fireEvent.submit(screen.getByRole('form', { name: '예약 정보' }))
    await screen.findByText('로그인 화면')
    expect(clearAuthSession).toHaveBeenCalled()
  })
  it('renders a permission error instead of an empty available calendar', async () => {
    vi.mocked(clubRoomsApi.schedule).mockRejectedValue({ isAxiosError: true, response: { status: 403, data: { errorCode: 'EMAIL_NOT_VERIFIED' } } })
    renderPage()
    await screen.findByText('이메일 인증을 완료한 뒤 이용해 주세요.')
    expect(screen.queryByRole('table')).toBeNull()
  })
  it('submits policy version and only renders administration when allowed by the schedule', async () => {
    vi.mocked(clubRoomsApi.schedule).mockResolvedValue({ ...schedule, canManage: true })
    vi.mocked(clubRoomsApi.update).mockResolvedValue({ ...room, capacity: 5, version: 5 })
    await renderCalendar()
    fireEvent.click(screen.getByRole('button', { name: '관리' }))
    expect(screen.queryByLabelText('정원')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '설정' }))
    fireEvent.change(screen.getByLabelText('정원'), { target: { value: '5' } })
    const save = screen.getByRole('button', { name: '저장' })
    expect(save.closest('.confirm-dialog-actions')?.firstElementChild?.textContent).toBe('닫기')
    expect(screen.queryByRole('button', { name: '정책 저장' })).toBeNull()
    fireEvent.click(save)
    await screen.findByText('운영 정책을 저장했습니다.')
    expect(clubRoomsApi.update).toHaveBeenCalledWith(1, expect.objectContaining({ capacity: 5, version: 4 }))
  })
})
