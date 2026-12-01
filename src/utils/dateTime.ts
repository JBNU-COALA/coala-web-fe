export const KOREA_TIME_ZONE = 'Asia/Seoul'

/** The API's legacy LocalDateTime fields contain UTC without an offset. */
export function parseApiDate(value: string): Date {
  const normalized = value.trim().replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T')
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(normalized)
      && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)) return new Date(`${normalized}Z`)
  // A calendar date is not a UTC timestamp. Keep its date in Korea.
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return new Date(`${normalized}T00:00:00+09:00`)
  return new Date(normalized)
}

export function formatKoreanDate(value: string, options: Intl.DateTimeFormatOptions = {}): string {
  const date = parseApiDate(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ko-KR', { ...options, timeZone: KOREA_TIME_ZONE })
}

export function koreanDateKey(value: string | Date): string {
  const date = typeof value === 'string' ? parseApiDate(value) : value
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-CA', {
    timeZone: KOREA_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date)
}
