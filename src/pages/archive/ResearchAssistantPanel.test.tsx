import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { researchApi, type ResearchRun } from '@/api/research'
import { ResearchAssistantPanel } from './ResearchAssistantPanel'

const auth = vi.hoisted(() => ({ isLoggedIn: true, user: { id: 1 } as { id: number } | null }))
vi.mock('@/auth/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('@/api/research', async importOriginal => ({
  ...await importOriginal<typeof import('@/api/research')>(),
  researchApi: { submit: vi.fn(), get: vi.fn(), events: vi.fn(), cancel: vi.fn() },
}))

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  sessionStorage.clear()
  auth.isLoggedIn = true
  auth.user = { id: 1 }
  vi.mocked(researchApi.submit).mockReset()
  vi.mocked(researchApi.get).mockReset()
  vi.mocked(researchApi.events).mockReset().mockResolvedValue({ events: [], nextAfter: 0 })
})
const renderPanel = () => {
  const view = render(<MemoryRouter initialEntries={['/archive/labs']}><ResearchAssistantPanel /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: '에이전트' }))
  return view
}

it('replaces the question form with progress while submitting', async () => {
  vi.mocked(researchApi.submit).mockImplementation(() => new Promise(() => {}))
  renderPanel()
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '강화학습 연구' } })
  fireEvent.click(screen.getByRole('button', { name: '연구 시작' }))
  await screen.findByText('연구 진행 중')
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.getByText('강화학습 연구')).toBeTruthy()
})

it('opens from the toolbar and preserves the question after closing the modal', async () => {
  render(<MemoryRouter><ResearchAssistantPanel /></MemoryRouter>)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(researchApi.get).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: '에이전트' }))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '보관할 질문' } })
  fireEvent.click(screen.getByRole('button', { name: '코알라 에이전트 닫기' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(screen.getByRole('button', { name: '에이전트' }))
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('보관할 질문')
})

it('keeps the archive usable and offers login without making anonymous requests', () => {
  auth.isLoggedIn = false
  auth.user = null
  renderPanel()
  expect(screen.getByRole('link', { name: '로그인' }).getAttribute('href')).toBe('/login')
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(researchApi.submit).not.toHaveBeenCalled()
  expect(researchApi.get).not.toHaveBeenCalled()
})

it('renders answers and source links while keeping provider details and untrusted links out', async () => {
  const run: ResearchRun = {
    id: 'done', status: 'succeeded', createdAt: '', updatedAt: '', error: null,
    result: {
      answer: '연구 요약입니다. [논문](https://arxiv.org/abs/2405.15793) [미확인](https://unverified.example) ![추적 이미지](https://tracker.example/pixel)',
      citations: ['https://arxiv.org/abs/2405.15793', 'javascript:alert(1)', 'https://user:secret@example.org'],
      evidenceChecked: true, model: 'private-provider-name', steps: 4, tokens: 1123,
    },
  }
  vi.mocked(researchApi.submit).mockResolvedValue(run)
  renderPanel()
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '논문을 찾아줘' } })
  fireEvent.click(screen.getByRole('button', { name: '연구 시작' }))
  const answer = await screen.findByRole('article', { name: '연구 답변' })
  expect(within(answer).getByText('출처 목록 확인')).toBeTruthy()
  expect(within(answer).getByRole('link', { name: '논문' }).getAttribute('rel')).toContain('noopener')
  expect(within(answer).queryByRole('link', { name: '미확인' })).toBeNull()
  expect(within(answer).queryByRole('img')).toBeNull()
  expect(within(answer).getAllByRole('link').every(link => link.getAttribute('href') === 'https://arxiv.org/abs/2405.15793')).toBe(true)
  expect(screen.queryByText('private-provider-name')).toBeNull()
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).readOnly).toBe(false)
})

it('removes the previous account result immediately when auth changes', async () => {
  vi.mocked(researchApi.submit).mockResolvedValue({ id: 'run', status: 'succeeded', createdAt: '', updatedAt: '', error: null,
    result: { answer: '첫 계정의 답변', citations: [], evidenceChecked: false, model: '', steps: 1, tokens: 1 } })
  const view = renderPanel()
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '첫 계정의 질문' } })
  fireEvent.click(screen.getByRole('button', { name: '연구 시작' }))
  await screen.findByRole('article', { name: '연구 답변' })
  auth.user = { id: 2 }
  view.rerender(<MemoryRouter><ResearchAssistantPanel /></MemoryRouter>)
  await waitFor(() => expect(screen.queryByText('첫 계정의 답변')).toBeNull())
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('')
})
