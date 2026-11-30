import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ChatOnboarding } from './ChatOnboarding'
import { chatOnboardingKey, useChatOnboarding } from './useChatOnboarding'

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

describe('useChatOnboarding', () => {
  it('opens automatically for a user who has not finished the guide', () => {
    const { result } = renderHook(() => useChatOnboarding(7))
    expect(result.current.open).toBe(true)
  })

  it('stays closed once the user has finished it, and can be reopened on demand', () => {
    window.localStorage.setItem(chatOnboardingKey(7), 'done')
    const { result } = renderHook(() => useChatOnboarding(7))
    expect(result.current.open).toBe(false)
    act(() => result.current.show())
    expect(result.current.open).toBe(true)
  })

  it('remembers completion per account', () => {
    const { result } = renderHook(() => useChatOnboarding(7))
    act(() => result.current.close())
    expect(window.localStorage.getItem(chatOnboardingKey(7))).toBe('done')
    expect(renderHook(() => useChatOnboarding(8)).result.current.open).toBe(true)
  })
})

describe('ChatOnboarding', () => {
  it('walks through every step and finishes on the last one', () => {
    let closed = 0
    render(<ChatOnboarding open onClose={() => { closed += 1 }} />)
    expect(screen.getByRole('heading', { name: /코알라톡에 오신 걸 환영해요/ })).toBeTruthy()
    expect((screen.getByRole('button', { name: '이전' }) as HTMLButtonElement).disabled).toBe(true)
    for (let step = 0; step < 4; step += 1) fireEvent.click(screen.getByRole('button', { name: '다음' }))
    expect(screen.getByText('5 / 5')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '시작하기' }))
    expect(closed).toBe(1)
  })

  it('moves with arrow keys and can be skipped at any step', () => {
    let closed = 0
    render(<ChatOnboarding open onClose={() => { closed += 1 }} />)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' })
    expect(screen.getByText('2 / 5')).toBeTruthy()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowLeft' })
    expect(screen.getByText('1 / 5')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '건너뛰기' }))
    expect(closed).toBe(1)
  })
})
