import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from './Button'

afterEach(cleanup)

describe('Button', () => {
  it('defaults to a non-submitting secondary medium button', () => {
    render(<Button>취소</Button>)
    const button = screen.getByRole('button', { name: '취소' })
    expect(button.getAttribute('type')).toBe('button')
    expect(button.className).toContain('coala-button--secondary')
    expect(button.className).toContain('coala-button--md')
  })

  it('applies variant, size and extra classes and forwards native props', () => {
    const onClick = vi.fn()
    render(<Button variant="primary" size="lg" type="submit" className="extra" aria-describedby="hint" onClick={onClick}>저장하기</Button>)
    const button = screen.getByRole('button', { name: '저장하기' })
    expect(button.className).toContain('coala-button--primary')
    expect(button.className).toContain('coala-button--lg')
    expect(button.className).toContain('extra')
    expect(button.getAttribute('type')).toBe('submit')
    expect(button.getAttribute('aria-describedby')).toBe('hint')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('shows a busy label and blocks clicks while loading', () => {
    const onClick = vi.fn()
    render(<Button loading loadingLabel="저장 중…" onClick={onClick}>저장하기</Button>)
    const button = screen.getByRole('button', { name: '저장 중…' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('aria-busy')).toBe('true')
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('renders a leading icon without adding it to the accessible name', () => {
    render(<Button icon="plus">추가</Button>)
    expect(screen.getByRole('button', { name: '추가' }).querySelector('svg')).toBeTruthy()
  })
})
