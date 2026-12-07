import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClubroomNotice } from './ClubroomNotice'

afterEach(() => vi.useRealTimers())
describe('clubroom success notice', () => {
  it('shows a check icon, exits after four seconds, then removes the notice', () => {
    vi.useFakeTimers()
    render(<ClubroomNotice message={{ text: '예약 완료', error: false }} />)
    expect(screen.getByRole('status').querySelector('svg')).toBeTruthy()
    act(() => vi.advanceTimersByTime(4000))
    expect(screen.getByRole('status').closest('.clubroom-notice-wrap')?.classList.contains('is-leaving')).toBe(true)
    act(() => vi.advanceTimersByTime(240))
    expect(screen.queryByRole('status')).toBeNull()
  })
  it('keeps errors visible and gives a new success its own timer', () => {
    vi.useFakeTimers()
    const { rerender } = render(<ClubroomNotice message={{ text: '오류', error: true }} />)
    act(() => vi.advanceTimersByTime(5000))
    expect(screen.getByRole('alert')).toBeTruthy()
    rerender(<ClubroomNotice message={{ text: '예약 완료', error: false }} />)
    act(() => vi.advanceTimersByTime(4000))
    rerender(<ClubroomNotice message={{ text: '취소 완료', error: false }} />)
    act(() => vi.advanceTimersByTime(240))
    expect(screen.getByRole('status').textContent).toBe('취소 완료')
    expect(screen.getByRole('status').closest('.clubroom-notice-wrap')?.classList.contains('is-leaving')).toBe(false)
  })
})
