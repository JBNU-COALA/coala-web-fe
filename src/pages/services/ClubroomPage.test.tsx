import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClubroomPage, dateKey, weekDays } from './ClubroomPage'
import { isNavPathActive } from '@/routes/navigation'

afterEach(() => vi.useRealTimers())
describe('clubroom reservation preview', () => {
  it('keeps a Monday–Sunday week across a year boundary', () => {
    expect(weekDays('2027-01-01').map(dateKey)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  })
  it('selects a future time, updates duration, and does not claim to submit without a server', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-07T09:00:00'))
    render(<ClubroomPage />)
    expect((screen.getByRole('button', { name: '2026-12-07 08:30 시간 선택' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '2026-12-07 10:00 시간 선택' }))
    fireEvent.change(screen.getByLabelText('종료 시간'), { target: { value: '660' } })
    expect(screen.getByRole('button', { name: '2026-12-07 10:30 시간 선택' }).getAttribute('aria-pressed')).toBe('true')
    expect((screen.getByRole('button', { name: '예약 신청 준비 중' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '다음 주' }))
    expect(screen.getByRole('button', { name: '2026-12-14 10:00 시간 선택' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '선택 해제' }))
    expect(screen.queryByRole('form', { name: '예약 정보' })).toBeNull()
  })
  it('highlights only the clubroom service menu', () => {
    expect(isNavPathActive('/services/clubroom', '/services/clubroom')).toBe(true)
    expect(isNavPathActive('/services', '/services/clubroom')).toBe(false)
  })
})
