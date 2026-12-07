import type { ClubRoom, RoomSchedule } from '@/api/clubRooms'

export const timeMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5))
export const timeLabel = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
export function dateKey(date: Date) {
  return date.toISOString().slice(0, 10)
}
const dateFormatters = new Map<string, Intl.DateTimeFormat>()
export function roomToday(now = new Date(), timeZone = 'Asia/Seoul') {
  if (!dateFormatters.has(timeZone)) dateFormatters.set(timeZone, new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }))
  const parts = dateFormatters.get(timeZone)!.formatToParts(now)
  const part = (type: string) => parts.find(p => p.type === type)!.value
  return `${part('year')}-${part('month')}-${part('day')}`
}
export function addDays(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return dateKey(date)
}
export function weekDays(value: string) {
  const date = new Date(`${value}T12:00:00Z`)
  const monday = addDays(value, -(date.getUTCDay() + 6) % 7)
  return Array.from({ length: 7 }, (_, index) => new Date(`${addDays(monday, index)}T12:00:00Z`))
}
export function roomSlots(room: ClubRoom) {
  return Array.from({ length: Math.max(0, Math.floor((timeMinutes(room.closeTime) - timeMinutes(room.openTime)) / room.slotMinutes)) }, (_, i) => timeMinutes(room.openTime) + i * room.slotMinutes)
}
export function slotState(room: ClubRoom, schedule: RoomSchedule, date: string, start: number, now: number) {
  const end = start + room.slotMinutes
  const overlaps = (item: { date: string; startTime: string; endTime: string }) => item.date === date && start < timeMinutes(item.endTime) && end > timeMinutes(item.startTime)
  const block = schedule.blocks.find(overlaps)
  if (block) return { unavailable: true, label: '이용 제한', detail: block.reason, periodStart: timeMinutes(block.startTime), periodEnd: timeMinutes(block.endTime) }
  const reservation = schedule.reservations.find(overlaps)
  if (reservation) return { unavailable: true, label: reservation.mine ? '내 예약' : '예약됨', detail: reservation.purpose, mine: reservation.mine, reserverName: reservation.reserverName, profileImageUrl: reservation.reserverProfileImageUrl, periodStart: timeMinutes(reservation.startTime), periodEnd: timeMinutes(reservation.endTime) }
  const today = roomToday(new Date(now), room.timeZone)
  const unavailable = date < today || date > addDays(today, room.bookingWindowDays) || new Date(`${date}T${timeLabel(start)}:00+09:00`).getTime() <= now
  return { unavailable, label: unavailable ? '예약 불가' : '시간 선택' }
}
export function rangeError(room: ClubRoom, schedule: RoomSchedule, date: string, start: number, end: number, now: number) {
  if (end <= start || start < timeMinutes(room.openTime) || end > timeMinutes(room.closeTime) || start % room.slotMinutes || end % room.slotMinutes) return '운영 시간과 예약 단위를 확인해 주세요.'
  if (end - start > room.maxDurationMinutes) return `한 번에 최대 ${room.maxDurationMinutes}분까지 이용할 수 있습니다.`
  for (let slot = start; slot < end; slot += room.slotMinutes) {
    if (slotState(room, schedule, date, slot, now).unavailable) return '선택한 범위에 예약할 수 없는 시간이 있습니다.'
  }
  return null
}
