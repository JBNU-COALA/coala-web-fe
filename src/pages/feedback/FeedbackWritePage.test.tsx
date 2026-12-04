import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { feedbackApi } from '@/api/feedback'
import { FeedbackWritePage } from './FeedbackWritePage'

vi.mock('@/auth/AuthContext', () => ({ useAuth: () => ({ isLoggedIn: true, user: { id: 7, name: '회원', verified: true } }) }))
vi.mock('@/api/feedback', async original => ({ ...await original<typeof import('@/api/feedback')>(), feedbackApi: { create: vi.fn() } }))
vi.mock('@/components/editor/RichPostEditor', () => ({ RichPostEditor: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => <textarea aria-label="본문" value={value} onChange={event => onChange(event.target.value)} /> }))
afterEach(() => { cleanup(); vi.clearAllMocks() })

it('warns above 10000 characters and blocks both the button and form submission', async () => {
  render(<MemoryRouter><FeedbackWritePage /></MemoryRouter>)
  fireEvent.change(screen.getByRole('textbox', { name: '제목' }), { target: { value: '긴 글' } })
  const body = screen.getByRole('textbox', { name: '본문' })
  fireEvent.change(body, { target: { value: '가'.repeat(10001) } })
  expect(await screen.findByRole('dialog', { name: '글자 수를 초과했습니다' })).toBeTruthy()
  expect(screen.getByText('10001 / 10000자', { selector: '.pw-counter--over' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '확인' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect((screen.getByRole('button', { name: '접수하기' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.submit(body.closest('form')!)
  expect(feedbackApi.create).not.toHaveBeenCalled()
  fireEvent.change(body, { target: { value: '가'.repeat(10000) } })
  expect((screen.getByRole('button', { name: '접수하기' }) as HTMLButtonElement).disabled).toBe(false)
})
