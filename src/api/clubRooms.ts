import { isAxiosError } from 'axios'
import client from './client'

export type ClubRoom = {
  id: number; name: string; location: string | null; capacity: number
  openTime: string; closeTime: string; slotMinutes: number; maxDurationMinutes: number
  bookingWindowDays: number; cancelDeadlineMinutes: number; maxActiveReservations: number
  timeZone: string; approval: 'IMMEDIATE'; version: number
}
export type RoomPolicy = Omit<ClubRoom, 'id' | 'slotMinutes' | 'timeZone' | 'approval'>
export type ReservationInput = { date: string; startTime: string; endTime: string; headcount: number; purpose: string }
export type Reservation = ReservationInput & {
  id: number; roomId: number; roomName: string; startAt: string; endAt: string
  status: 'CONFIRMED' | 'CANCELLED'; cancelledByAdmin: boolean; cancelReason: string | null
  cancellable: boolean; createdAt: string
}
export type ScheduleReservation = {
  date: string; startTime: string; endTime: string; startAt: string; endAt: string; mine: boolean
  id?: number; headcount?: number; purpose?: string; reserverName?: string; reserverProfileImageUrl?: string
}
export type RoomBlock = { id: number; date: string; startTime: string; endTime: string; startAt: string; endAt: string; reason: string }
export type RoomSchedule = { roomId: number; from: string; to: string; canManage: boolean; reservations: ScheduleReservation[]; blocks: RoomBlock[] }
export type BlockInput = { date: string; startTime?: string; endTime?: string; reason: string; cancelConflicts: boolean }
export type ReservationPage = { content: Reservation[]; last?: boolean; totalPages?: number }
export type ReservationScope = 'UPCOMING' | 'PAST'
const base = '/api/club-rooms'
const options = (signal?: AbortSignal) => ({ signal, timeout: 15000 })
export const clubRoomsApi = {
  list: (signal?: AbortSignal) => client.get<ClubRoom[]>(base, options(signal)).then(r => r.data),
  get: (id: number, signal?: AbortSignal) => client.get<ClubRoom>(`${base}/${id}`, options(signal)).then(r => r.data),
  update: (id: number, body: RoomPolicy) => client.put<ClubRoom>(`${base}/${id}`, body, options()).then(r => r.data),
  schedule: (id: number, from: string, to: string, signal?: AbortSignal) => client.get<RoomSchedule>(`${base}/${id}/schedule`, { ...options(signal), params: { from, to } }).then(r => r.data),
  reserve: (id: number, body: ReservationInput) => client.post<Reservation>(`${base}/${id}/reservations`, body, options()).then(r => r.data),
  mine: (scope: ReservationScope, page: number, signal?: AbortSignal) => client.get<ReservationPage | Reservation[]>(`${base}/reservations/me`, { ...options(signal), params: { scope, page } }).then(r => r.data),
  cancel: (id: number, reason?: string) => client.post<Reservation>(`${base}/reservations/${id}/cancel`, reason === undefined ? undefined : { reason }, options()).then(r => r.data),
  block: (id: number, body: BlockInput) => client.post<{ block: RoomBlock; cancelledReservations: number }>(`${base}/${id}/blocks`, body, options()).then(r => r.data),
  unblock: (id: number) => client.delete<void>(`${base}/blocks/${id}`, options()).then(r => r.data),
}
const errors: Record<string, string> = {
  VALIDATION_FAILED: '입력한 항목과 조회 기간을 확인해 주세요.',
  CLUB_ROOM_INVALID_TIME: '운영 시간과 예약 시간 단위를 확인해 주세요.',
  CLUB_ROOM_PAST_TIME: '이미 시작한 시간입니다. 다른 시간을 선택해 주세요.',
  CLUB_ROOM_OUTSIDE_BOOKING_WINDOW: '예약 가능한 날짜를 벗어났습니다.',
  CLUB_ROOM_DURATION_EXCEEDED: '최대 이용 시간을 초과했습니다.',
  CLUB_ROOM_CAPACITY_EXCEEDED: '동아리실 정원을 초과했습니다.',
  EMAIL_NOT_VERIFIED: '이메일 인증을 완료한 뒤 이용해 주세요.',
  USER_SANCTIONED: '현재 계정은 이용이 제한되어 예약할 수 없습니다.',
  ACCESS_DENIED: '이 작업을 수행할 권한이 없습니다.',
  CLUB_ROOM_NOT_FOUND: '동아리실을 찾을 수 없습니다.',
  CLUB_ROOM_RESERVATION_NOT_FOUND: '예약을 찾을 수 없습니다.',
  CLUB_ROOM_TIME_CONFLICT: '다른 예약 또는 이용 제한과 겹칩니다. 새로 불러온 시간표에서 다시 선택해 주세요.',
  CLUB_ROOM_RESERVATION_LIMIT: '보유 가능한 예약 수를 초과했습니다. 내 예약을 확인해 주세요.',
  CLUB_ROOM_CANCEL_CLOSED: '취소 마감이 지났거나 이미 종료·취소된 예약입니다.',
  CLUB_ROOM_BLOCK_CONFLICT: '확정 예약과 겹칩니다. 함께 취소하려면 해당 옵션을 선택해 주세요.',
  POST_NOT_EDITABLE: '다른 변경이 먼저 반영되었습니다. 최신 정보를 확인한 뒤 다시 시도해 주세요.',
}
export function clubRoomError(error: unknown) {
  if (isAxiosError(error)) {
    const code = error.response?.data?.errorCode
    if (errors[code]) return errors[code]
    if (error.response?.status === 401) return '로그인이 필요합니다. 다시 로그인해 주세요.'
    if (error.response?.status === 403) return '권한 또는 이메일 인증 상태를 확인해 주세요.'
  }
  return '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'
}
