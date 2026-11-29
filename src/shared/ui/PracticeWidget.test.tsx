import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Link, MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { PracticeWidget } from './PracticeWidget'
const mocks = vi.hoisted(() => ({ instances: vi.fn(), stop: vi.fn() }))
vi.mock('../../pages/education/hacking/api', async (original) => ({ ...await original<typeof import('../../pages/education/hacking/api')>(), createCtfApi: () => mocks }))
const instance = { id: 'one', challenge_id: 'web-one', kind: 'http', host: '', port: 8080, url: null, connection_url: `/ctf/container/ctf-${'a'.repeat(32)}.${'b'.repeat(64)}/`, expires_at: new Date(Date.now() + 1800000).toISOString(), dry_run: false }
beforeEach(() => vi.clearAllMocks())

it('persists through navigation and confirms stopping without stopping on collapse', async () => {
  mocks.instances.mockResolvedValue({ instances: [instance] }); mocks.stop.mockResolvedValue({ ok: true })
  render(<MemoryRouter><Link to="/profile">마이페이지로 이동</Link><PracticeWidget /></MemoryRouter>)
  const widget = await screen.findByRole('region', { name: '실행 중인 내 실습환경' })
  fireEvent.click(screen.getByRole('link', { name: '마이페이지로 이동' }))
  fireEvent.click(within(widget).getByRole('button', { name: /내 실습환경/ }))
  expect(within(widget).getByRole('link', { name: /실습환경 접속/ })).toBeTruthy()
  fireEvent.click(within(widget).getByRole('button', { name: /내 실습환경/ }))
  expect(mocks.stop).not.toHaveBeenCalled()
  fireEvent.click(within(widget).getByRole('button', { name: /내 실습환경/ }))
  fireEvent.click(within(widget).getByRole('button', { name: '환경 종료' }))
  const dialog = await screen.findByRole('dialog', { name: '실습환경을 종료할까요?' })
  expect(mocks.stop).not.toHaveBeenCalled()
  fireEvent.click(within(dialog).getByRole('button', { name: '환경 종료' }))
  await waitFor(() => expect(screen.queryByRole('region', { name: '실행 중인 내 실습환경' })).toBeNull())
  expect(mocks.stop).toHaveBeenCalledWith('web-one')
})

it('discards the old account response when remounted for a different account', async () => {
  let resolveOld!: (data: unknown) => void
  mocks.instances.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve })).mockResolvedValue({ instances: [] })
  const view = render(<MemoryRouter><PracticeWidget key="user-1" /></MemoryRouter>)
  view.rerender(<MemoryRouter><PracticeWidget key="user-2" /></MemoryRouter>)
  resolveOld({ instances: [instance] })
  await waitFor(() => expect(mocks.instances).toHaveBeenCalledTimes(2))
  expect(screen.queryByRole('region', { name: '실행 중인 내 실습환경' })).toBeNull()
})
