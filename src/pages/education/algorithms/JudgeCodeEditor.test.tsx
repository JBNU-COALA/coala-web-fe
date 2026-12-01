import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { JudgeCodeEditor } from './JudgeCodeEditor'

describe('code preview synchronization', () => {
  it('resynchronizes scrolling when the deferred preview grows', () => {
    const props = { value: 'print(1)', language: 'python', filename: 'main.py', disabled: false, onChange: vi.fn() }
    const { container, rerender } = render(<JudgeCodeEditor {...props} />)
    const input = screen.getByLabelText('소스 코드') as HTMLTextAreaElement
    const preview = container.querySelector('pre')!
    let previewTop = 0
    let previewLeft = 0
    // A browser clamps scrolling while the preview still contains the older, short text.
    const hasNewText = () => preview.textContent!.length > 100
    Object.defineProperties(preview, {
      scrollTop: { configurable: true, get: () => previewTop, set: (next) => { previewTop = hasNewText() ? next : 0 } },
      scrollLeft: { configurable: true, get: () => previewLeft, set: (next) => { previewLeft = hasNewText() ? next : 0 } },
    })
    input.scrollTop = 400
    input.scrollLeft = 120
    fireEvent.scroll(input)
    expect(previewTop).toBe(0)
    rerender(<JudgeCodeEditor {...props} value={'print("long line")\n'.repeat(100)} />)
    expect(preview.textContent).toContain('long line')
    expect(previewTop).toBe(400)
    expect(previewLeft).toBe(120)
  })
  it('preserves a large program as literal text without syntax parsing', () => {
    const value = '# <script>literal</script>\n'.repeat(900)
    const onChange = vi.fn()
    const { container } = render(<JudgeCodeEditor value={value} language="python" filename="main.py" disabled={false} onChange={onChange} />)
    const input = screen.getByLabelText('소스 코드') as HTMLTextAreaElement
    expect(input.value).toBe(value)
    expect(container.querySelector('pre')?.textContent).toBe(`${value}\n`)
    expect(container.querySelector('pre span')).toBeNull()
    expect(container.querySelector('script')).toBeNull()
    fireEvent.change(input, { target: { value: `${value}print(1)` } })
    expect(onChange).toHaveBeenCalledWith(`${value}print(1)`)
  })
})
