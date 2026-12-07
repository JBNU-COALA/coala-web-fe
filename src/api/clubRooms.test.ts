import { beforeEach, describe, expect, it, vi } from 'vitest'
import client from './client'
import { clubRoomsApi, clubRoomError, type RoomPolicy } from './clubRooms'
vi.mock('./client', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))
beforeEach(() => {
  vi.resetAllMocks()
  for (const method of ['get', 'post', 'put', 'delete'] as const) vi.mocked(client[method]).mockResolvedValue({ data: [] })
})
describe('club room API contracts', () => {
  it('passes authenticated-client reads with inclusive dates and pagination', async () => {
    const signal = new AbortController().signal
    await clubRoomsApi.list(signal)
    await clubRoomsApi.get(2, signal)
    await clubRoomsApi.schedule(2, '2026-12-07', '2026-12-13', signal)
    await clubRoomsApi.mine('PAST', 3, signal)
    expect(client.get).toHaveBeenNthCalledWith(1, '/api/club-rooms', expect.objectContaining({ signal }))
    expect(client.get).toHaveBeenNthCalledWith(2, '/api/club-rooms/2', expect.objectContaining({ signal }))
    expect(client.get).toHaveBeenNthCalledWith(3, '/api/club-rooms/2/schedule', expect.objectContaining({ signal, params: { from: '2026-12-07', to: '2026-12-13' } }))
    expect(client.get).toHaveBeenNthCalledWith(4, '/api/club-rooms/reservations/me', expect.objectContaining({ params: { scope: 'PAST', page: 3 } }))
  })
  it('keeps mutation bodies and optimistic version intact', async () => {
    const input = { date: '2026-12-08', startTime: '13:00', endTime: '14:00', headcount: 4, purpose: '스터디' }
    const policy: RoomPolicy = { name: '동아리실', location: null, capacity: 10, openTime: '09:00', closeTime: '22:00', maxDurationMinutes: 180, bookingWindowDays: 14, cancelDeadlineMinutes: 0, maxActiveReservations: 3, version: 7 }
    await clubRoomsApi.reserve(2, input)
    await clubRoomsApi.cancel(42)
    await clubRoomsApi.cancel(43, '정기 행사')
    await clubRoomsApi.update(2, policy)
    await clubRoomsApi.block(2, { date: '2026-12-10', reason: '행사', cancelConflicts: false })
    await clubRoomsApi.unblock(7)
    expect(client.post).toHaveBeenNthCalledWith(1, '/api/club-rooms/2/reservations', input, expect.any(Object))
    expect(client.post).toHaveBeenNthCalledWith(2, '/api/club-rooms/reservations/42/cancel', undefined, expect.any(Object))
    expect(client.post).toHaveBeenNthCalledWith(3, '/api/club-rooms/reservations/43/cancel', { reason: '정기 행사' }, expect.any(Object))
    expect(client.put).toHaveBeenCalledWith('/api/club-rooms/2', policy, expect.any(Object))
    expect(client.post).toHaveBeenNthCalledWith(4, '/api/club-rooms/2/blocks', { date: '2026-12-10', reason: '행사', cancelConflicts: false }, expect.any(Object))
    expect(client.delete).toHaveBeenCalledWith('/api/club-rooms/blocks/7', expect.any(Object))
  })
  it('branches on errorCode instead of ambiguous HTTP conflict status', () => {
    const error = (errorCode: string) => ({ isAxiosError: true, response: { status: 409, data: { errorCode } } })
    expect(clubRoomError(error('CLUB_ROOM_RESERVATION_LIMIT'))).toContain('보유 가능한 예약 수')
    expect(clubRoomError(error('CLUB_ROOM_BLOCK_CONFLICT'))).toContain('확정 예약과 겹칩니다')
    expect(clubRoomError(error('POST_NOT_EDITABLE'))).toContain('다른 변경이 먼저')
  })
})
