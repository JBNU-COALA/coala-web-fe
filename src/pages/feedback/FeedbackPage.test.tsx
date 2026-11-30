import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { feedbackApi, type FeedbackDetail, type FeedbackSummary } from '../../shared/api/feedback'
import { FeedbackPage } from './FeedbackPage'

const auth = vi.hoisted(() => ({ verified: true }))
vi.mock('../../shared/auth/AuthContext', () => ({
  useAuth: () => ({ isLoggedIn: true, user: { id: 7, email: 'me@example.invalid', verified: auth.verified } }),
}))
vi.mock('../../shared/api/feedback', async (original) => ({
  ...await original<typeof import('../../shared/api/feedback')>(),
  feedbackApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), upload: vi.fn() },
}))

const summary = (id: number, values: Partial<FeedbackSummary> = {}): FeedbackSummary => ({
  id, authorId: 7, authorName: '나', category: 'BUG', title: `접수 ${id}`, status: 'RECEIVED',
  createdAt: '2026-11-30T01:00:00Z', updatedAt: '2026-11-30T01:00:00Z', ...values,
})
const detail = (row: FeedbackSummary, values: Partial<FeedbackDetail> = {}): FeedbackDetail => ({
  feedback: row, content: '본문입니다', reply: null, respondedBy: null, respondedAt: null, version: 0, attachments: [], ...values,
})
const show = () => render(<MemoryRouter><FeedbackPage /></MemoryRouter>)

beforeEach(() => {
  auth.verified = true
  vi.mocked(feedbackApi.list).mockResolvedValue({ items: [], hasNext: false })
})
afterEach(() => { cleanup(); vi.resetAllMocks() })

describe('FeedbackPage', () => {
  it('submits the chosen category, title and content and shows it in my history', async () => {
    const created = summary(11, { category: 'SUGGESTION', title: '다크 모드가 있으면 좋겠어요' })
    vi.mocked(feedbackApi.create).mockResolvedValue(detail(created))
    show()
    await screen.findByText('아직 접수한 내용이 없어요.')
    fireEvent.click(screen.getByRole('radio', { name: /개선 제안/ }))
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '  다크 모드가 있으면 좋겠어요 ' } })
    fireEvent.change(screen.getByLabelText('내용'), { target: { value: '밤에 보기 편하도록요.' } })
    fireEvent.click(screen.getByRole('button', { name: '접수하기' }))
    await screen.findByText('접수되었어요. 처리 상황은 아래에서 확인할 수 있어요.')
    expect(feedbackApi.create).toHaveBeenCalledWith({ category: 'SUGGESTION', title: '다크 모드가 있으면 좋겠어요', content: '밤에 보기 편하도록요.', attachmentIds: [] })
    expect(screen.getByText('다크 모드가 있으면 좋겠어요')).toBeTruthy()
    expect((screen.getByLabelText('제목') as HTMLInputElement).value).toBe('')
  })

  it('does not submit without a title and content', async () => {
    show()
    await screen.findByText('아직 접수한 내용이 없어요.')
    expect((screen.getByRole('button', { name: '접수하기' }) as HTMLButtonElement).disabled).toBe(true)
    expect(feedbackApi.create).not.toHaveBeenCalled()
  })

  it('keeps the draft and explains the failure when submission fails', async () => {
    vi.mocked(feedbackApi.create).mockRejectedValue(new Error('offline'))
    show()
    await screen.findByText('아직 접수한 내용이 없어요.')
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '로그인이 풀려요' } })
    fireEvent.change(screen.getByLabelText('내용'), { target: { value: '자주 풀립니다' } })
    fireEvent.click(screen.getByRole('button', { name: '접수하기' }))
    expect((await screen.findByRole('alert')).textContent).toBeTruthy()
    expect((screen.getByLabelText('제목') as HTMLInputElement).value).toBe('로그인이 풀려요')
  })

  it('shows status and the admin reply when a past submission is opened', async () => {
    const row = summary(3, { status: 'COMPLETED', title: '모바일 채팅이 확대돼요' })
    vi.mocked(feedbackApi.list).mockResolvedValue({ items: [row], hasNext: false })
    vi.mocked(feedbackApi.get).mockResolvedValue(detail(row, { reply: '수정해서 배포했어요. 감사합니다!', respondedAt: '2026-11-30T03:00:00Z' }))
    show()
    expect(await screen.findByText('완료')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /모바일 채팅이 확대돼요/ }))
    expect(await screen.findByText('수정해서 배포했어요. 감사합니다!')).toBeTruthy()
    expect(feedbackApi.get).toHaveBeenCalledWith(3, expect.anything())
  })

  it('loads older submissions on demand', async () => {
    vi.mocked(feedbackApi.list)
      .mockResolvedValueOnce({ items: [summary(2)], hasNext: true })
      .mockResolvedValueOnce({ items: [summary(1)], hasNext: false })
    show()
    await screen.findByText('접수 2')
    fireEvent.click(screen.getByRole('button', { name: '더 보기' }))
    await screen.findByText('접수 1')
    expect(feedbackApi.list).toHaveBeenLastCalledWith(1, expect.anything())
    await waitFor(() => expect(screen.queryByRole('button', { name: '더 보기' })).toBeNull())
  })

  it('asks unverified members to verify their email before writing', async () => {
    auth.verified = false
    show()
    expect(screen.getByRole('link', { name: /이메일 인증/ })).toBeTruthy()
    expect(screen.queryByLabelText('제목')).toBeNull()
    expect(feedbackApi.list).not.toHaveBeenCalled()
  })
})
