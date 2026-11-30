import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it } from 'vitest'
import { TechStackPicker } from './TechStackPicker'

function Harness() {
  const [value, setValue] = useState('')
  return <><TechStackPicker value={value} onChange={setValue} /><output>{value}</output></>
}
afterEach(cleanup)

it('keeps the input focused when a result is pressed so touch browsers do not close the list before the tap lands', () => {
  render(<Harness />)
  const input = screen.getByLabelText('기술 스택 (선택)')
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: 'reac' } })
  const option = screen.getByRole('button', { name: /React/ })
  // iOS Safari는 버튼을 눌러도 포커스를 옮기지 않아, 누르기 시작할 때 입력칸 blur가 먼저 일어난다.
  const pressed = fireEvent.pointerDown(option)
  expect(pressed).toBe(false) // 기본 동작(포커스 이동)을 막아 입력칸 blur가 생기지 않는다
  fireEvent.click(option)
  expect(document.querySelector('output')?.textContent).toBe('React')
})
