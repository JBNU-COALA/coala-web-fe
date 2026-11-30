import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { LaunchProgress } from './LaunchProgress'

beforeEach(() => vi.useFakeTimers())
afterEach(() => { cleanup(); vi.useRealTimers() })

it('starts at 4%, caps pending progress at 92%, and holds completion for 700ms', () => {
  const view = render(<LaunchProgress active={false} label="환경 준비 중" />)
  expect(screen.queryByRole('progressbar')).toBeNull()
  view.rerender(<LaunchProgress active label="환경 준비 중" />)
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('4')
  act(() => vi.advanceTimersByTime(400))
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('11')
  act(() => vi.advanceTimersByTime(120_000))
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('92')
  view.rerender(<LaunchProgress active={false} label="환경 준비 중" />)
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100')
  expect(screen.getByText('준비 완료')).toBeTruthy()
  act(() => vi.advanceTimersByTime(699))
  expect(screen.getByRole('progressbar')).toBeTruthy()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.queryByRole('progressbar')).toBeNull()
})

it('restarts immediately and cancels the old completion hold when another launch begins', () => {
  const view = render(<LaunchProgress active label="환경 준비 중" />)
  act(() => vi.advanceTimersByTime(400))
  view.rerender(<LaunchProgress active={false} label="환경 준비 중" />)
  act(() => vi.advanceTimersByTime(300))
  view.rerender(<LaunchProgress active label="환경 준비 중" />)
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('4')
  act(() => vi.advanceTimersByTime(700))
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('11')
  expect(screen.queryByText('준비 완료')).toBeNull()
})
