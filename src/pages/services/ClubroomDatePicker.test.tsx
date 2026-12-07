import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClubroomDatePicker } from './ClubroomDatePicker'

afterEach(() => vi.useRealTimers())
describe('clubroom date picker', () => {
  it('selects a date and restores focus after the closing animation', () => {
    vi.useFakeTimers()
    const onChange = vi.fn()
    render(<ClubroomDatePicker value="2026-12-08" onChange={onChange} disabled={false} />)
    const trigger = screen.getByRole('button', { name: '날짜 선택' })
    fireEvent.click(trigger)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '2026-12-08' }))
    fireEvent.click(screen.getByRole('button', { name: '2026-12-09' }))
    expect(onChange).toHaveBeenCalledWith('2026-12-09')
    expect(document.querySelector('.clubroom-date-popover')?.classList.contains('is-leaving')).toBe(true)
    act(() => vi.advanceTimersByTime(160))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })
  it('supports month boundaries with keyboard navigation and Escape without selecting', () => {
    vi.useFakeTimers()
    const onChange = vi.fn()
    render(<ClubroomDatePicker value="2026-12-31" onChange={onChange} disabled={false} />)
    fireEvent.click(screen.getByRole('button', { name: '날짜 선택' }))
    fireEvent.keyDown(screen.getByRole('button', { name: '2026-12-31' }), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '2027-01-01' }))
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    act(() => vi.advanceTimersByTime(160))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
  })
})
