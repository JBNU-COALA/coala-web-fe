import { describe, expect, it } from 'vitest'
import { apiTimestamp, formatKoreanDate, koreanDateKey, parseApiDate } from './dateTime'

describe('API timestamps displayed in Korea', () => {
  it('interprets legacy comment timestamps as UTC and preserves explicit offsets', () => {
    const expected = '2026-12-01T08:10:00.000Z'
    for (const input of ['2026-12-01T08:10:00', '2026-12-01 08:10:00', expected, '2026-12-01T17:10:00+09:00']) {
      expect(parseApiDate(input).toISOString()).toBe(expected)
      expect(formatKoreanDate(input, { hour: '2-digit', minute: '2-digit', hour12: false })).toBe('17:10')
    }
  })
  it('groups chat messages by Korean calendar day without shifting date-only fields', () => {
    expect(koreanDateKey('2026-11-30T15:30:00')).toBe('2026-12-01')
    expect(koreanDateKey('2026-12-01')).toBe('2026-12-01')
    expect(koreanDateKey('2026-12-01T23:30:00-08:00')).toBe('2026-12-02')
    expect(formatKoreanDate('invalid')).toBe('invalid')
  })
  it('sorts offset and legacy UTC timestamps by the same instant', () => {
    expect(apiTimestamp('2026-12-01T08:00:00')).toBe(apiTimestamp('2026-12-01T17:00:00+09:00'))
    expect(apiTimestamp(null)).toBe(0)
    expect(apiTimestamp('invalid')).toBe(0)
    expect(koreanDateKey('2026.12.01')).toBe('2026-12-01')
    expect(apiTimestamp('2026-12-01T08:00:00.123456')).toBe(Date.parse('2026-12-01T08:00:00.123Z'))
  })
})
