import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { ChallengeEnvironment } from './ChallengeEnvironment'
import { createCtfApi } from './api'
import type { CtfChallengeDetail, CtfInstance } from './types'

vi.mock('../../../shared/auth/AuthContext', () => ({ useAuth: () => ({ isLoggedIn: false, user: null }) }))

const challenge: CtfChallengeDetail = { id: 'web-one', title: '웹 문제', category: 'web', difficulty: 'easy', points: 30, type: 'dynamic', solved: false, description: '설명', author: 'COALA', hints: [], solve_count: 0, files: [], instance: { required: true, kind: 'http', port: 8080, ttl_minutes: 30 } }
const instance: CtfInstance = { id: 'one', challenge_id: 'web-one', kind: 'http', host: '', port: 8080, url: null, connection_url: `/ctf/container/ctf-${'a'.repeat(32)}.${'b'.repeat(64)}/`, expires_at: new Date(Date.now() + 1800000).toISOString(), dry_run: false }
const session = { user: { id: 1, username: '테스터', is_admin: false } }

it('starts the problem environment, exposes its connection, and stops it from the same panel', async () => {
  const api = createCtfApi()
  let instances: CtfInstance[] = []
  vi.spyOn(api, 'instances').mockImplementation(async () => ({ instances }))
  let complete!: (value: { instance: CtfInstance }) => void
  vi.spyOn(api, 'launch').mockImplementation(() => new Promise((resolve) => { complete = resolve }))
  vi.spyOn(api, 'stop').mockImplementation(async () => { instances = []; return { ok: true } })
  render(<MemoryRouter><ChallengeEnvironment api={api} session={session} challenge={challenge} /></MemoryRouter>)
  const start = await screen.findByRole('button', { name: '실습환경 시작' })
  fireEvent.click(start)
  expect((screen.getByRole('button', { name: '실습환경 준비 중…' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: '실습환경 준비 중…' }))
  expect(api.launch).toHaveBeenCalledTimes(1)
  instances = [instance]; complete({ instance })
  expect((await screen.findByRole('link', { name: /실습 환경 열기/ })).getAttribute('href')).toContain('/ctf/container/')
  expect(screen.getByText(/남은 시간/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '실습환경 종료' }))
  expect(api.stop).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: '환경 종료' }))
  await screen.findByRole('button', { name: '실습환경 시작' })
  expect(api.stop).toHaveBeenCalledWith('web-one')
})

it('switches problems in place only after confirmation and successful old-environment stop', async () => {
  const api = createCtfApi()
  let instances = [{ ...instance, challenge_id: 'another' }]
  vi.spyOn(api, 'instances').mockImplementation(async () => ({ instances }))
  let stopped!: (value: { ok: boolean }) => void
  vi.spyOn(api, 'stop').mockImplementation(() => new Promise(resolve => { stopped = resolve }))
  vi.spyOn(api, 'launch').mockImplementation(async () => { instances = [instance]; return { instance } })
  render(<MemoryRouter><ChallengeEnvironment api={api} session={session} challenge={challenge} /></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: '기존 환경 종료 후 이 문제 시작' }))
  expect(screen.queryByRole('button', { name: '실습환경 시작' })).toBeNull()
  expect(api.launch).not.toHaveBeenCalled()
  expect(api.stop).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: '종료하고 이 문제 시작' }))
  expect(api.stop).toHaveBeenCalledWith('another')
  expect(api.launch).not.toHaveBeenCalled()
  stopped({ ok: true })
  await screen.findByRole('button', { name: '실습환경 종료' })
  expect(api.launch).toHaveBeenCalledWith('web-one')
})

it('does not launch a replacement when the previous environment cannot be stopped', async () => {
  const api = createCtfApi()
  vi.spyOn(api, 'instances').mockResolvedValue({ instances: [{ ...instance, challenge_id: 'another' }] })
  vi.spyOn(api, 'stop').mockRejectedValue(new Error('unavailable'))
  vi.spyOn(api, 'launch')
  render(<MemoryRouter><ChallengeEnvironment api={api} session={session} challenge={challenge} /></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: '기존 환경 종료 후 이 문제 시작' }))
  fireEvent.click(screen.getByRole('button', { name: '종료하고 이 문제 시작' }))
  await screen.findByRole('alert')
  expect(api.launch).not.toHaveBeenCalled()
})

it('shows a login action to guests without requesting private environments', async () => {
  const api = createCtfApi(); vi.spyOn(api, 'instances')
  render(<MemoryRouter><ChallengeEnvironment api={api} session={null} challenge={challenge} /></MemoryRouter>)
  expect(screen.getByRole('link', { name: '로그인하고 시작하기' }).getAttribute('href')).toBe('/login')
  await waitFor(() => expect(api.instances).not.toHaveBeenCalled())
})

it('explains static problems without offering a fake runtime', async () => {
  const api = createCtfApi(); vi.spyOn(api, 'instances')
  render(<MemoryRouter><ChallengeEnvironment api={api} session={session} challenge={{ ...challenge, type: 'static', instance: { ...challenge.instance, required: false } }} /></MemoryRouter>)
  expect(screen.getByText('실습환경 생성 불필요')).toBeTruthy()
  expect(screen.getByRole('link', { name: '문제 내용 확인' }).getAttribute('href')).toBe('#ctf-problem')
  expect(screen.queryByRole('link', { name: '내 실습환경' })).toBeNull()
  expect(screen.queryByRole('button', { name: '실습환경 시작' })).toBeNull()
  await waitFor(() => expect(api.instances).not.toHaveBeenCalled())
})
