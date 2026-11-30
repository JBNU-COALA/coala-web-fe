import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { feedbackApi, type FeedbackDetail, type FeedbackSummary } from '../../shared/api/feedback'
import { FeedbackListPage } from './FeedbackListPage'
import { FeedbackDetailPage } from './FeedbackDetailPage'
import { replaceDraftImages } from './feedbackDraft'

const auth = vi.hoisted(() => ({ verified: true }))
vi.mock('../../shared/auth/AuthContext', () => ({
  useAuth: () => ({ isLoggedIn: true, user: { id: 7, name: '최홍석', email: 'me@example.invalid', verified: auth.verified } }),
}))
vi.mock('../../shared/api/feedback', async (original) => ({
  ...await original<typeof import('../../shared/api/feedback')>(),
  feedbackApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), upload: vi.fn() },
}))
vi.mock('./FeedbackAttachment', () => ({ FeedbackAttachment: ({ file }: { file: { originalName: string } }) => <span data-testid="private-file">{file.originalName}</span> }))

const summary = (id: number, values: Partial<FeedbackSummary> = {}): FeedbackSummary => ({
  id, authorId: 7, authorName: '최홍석', category: 'BUG', title: `접수 ${id}`, status: 'RECEIVED',
  createdAt: '2026-11-30T01:00:00Z', updatedAt: '2026-11-30T01:00:00Z', ...values,
})
const detail = (row: FeedbackSummary, values: Partial<FeedbackDetail> = {}): FeedbackDetail => ({
  feedback: row, content: '본문입니다', reply: null, respondedBy: null, respondedAt: null, version: 0, attachments: [], ...values,
})
function Where() { return <p data-testid="where">{useLocation().pathname}</p> }
const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><Routes>
  <Route path="/users/feedback" element={<FeedbackListPage />} />
  <Route path="/users/feedback/:feedbackId" element={<FeedbackDetailPage />} />
  <Route path="*" element={<Where />} />
</Routes><Where /></MemoryRouter>)

beforeEach(() => {
  auth.verified = true
  vi.mocked(feedbackApi.list).mockResolvedValue({ items: [], hasNext: false })
})
afterEach(() => { cleanup(); vi.resetAllMocks() })

describe('feedback list', () => {
  it('lists my submissions like the board and filters them by status', async () => {
    vi.mocked(feedbackApi.list).mockResolvedValue({ items: [
      summary(2, { title: '다크 모드 주세요', category: 'SUGGESTION', status: 'IN_PROGRESS' }),
      summary(1, { title: '채팅이 확대돼요', status: 'COMPLETED' }),
    ], hasNext: false })
    at('/users/feedback')
    expect(await screen.findByText('다크 모드 주세요')).toBeTruthy()
    expect(screen.getByText('#개선 제안')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '완료' }))
    expect(screen.queryByText('다크 모드 주세요')).toBeNull()
    expect(screen.getByText('채팅이 확대돼요')).toBeTruthy()
  })

  it('opens the writing page from the top-right action and a row from the list', async () => {
    vi.mocked(feedbackApi.list).mockResolvedValue({ items: [summary(5, { title: '알림이 늦어요' })], hasNext: false })
    vi.mocked(feedbackApi.get).mockResolvedValue(detail(summary(5, { title: '알림이 늦어요' })))
    at('/users/feedback')
    fireEvent.click(await screen.findByRole('button', { name: /알림이 늦어요/ }))
    expect(screen.getAllByTestId('where').at(-1)?.textContent).toBe('/users/feedback/5')
  })

  it('loads older submissions on demand', async () => {
    vi.mocked(feedbackApi.list)
      .mockResolvedValueOnce({ items: [summary(2)], hasNext: true })
      .mockResolvedValueOnce({ items: [summary(1)], hasNext: false })
    at('/users/feedback')
    await screen.findByText('접수 2')
    fireEvent.click(screen.getByRole('button', { name: '더 보기' }))
    await screen.findByText('접수 1')
    expect(feedbackApi.list).toHaveBeenLastCalledWith(1, expect.anything())
  })

  it('asks unverified members to verify their email first', () => {
    auth.verified = false
    at('/users/feedback')
    expect(screen.getByRole('link', { name: /이메일 인증/ })).toBeTruthy()
    expect(feedbackApi.list).not.toHaveBeenCalled()
  })
})

describe('feedback detail', () => {
  it('renders inline private images through the authenticated renderer and shows the admin reply', async () => {
    const row = summary(3, { status: 'COMPLETED', title: '모바일 채팅 확대' })
    vi.mocked(feedbackApi.get).mockResolvedValue(detail(row, {
      content: '화면이 커져요\n\n![shot.png](/media/attachments/9/download)\n\n![외부](https://tracker.example/pixel.png)',
      attachments: [{ attachmentId: 9, originalName: 'shot.png', contentType: 'image/png', fileSize: 1, url: '/media/attachments/9/download', status: 'ACTIVE' }],
      reply: '수정해서 배포했어요.', respondedAt: '2026-11-30T03:00:00Z',
    }))
    const view = at('/users/feedback/3')
    expect(await screen.findByRole('heading', { name: '모바일 채팅 확대' })).toBeTruthy()
    expect(screen.getByText('완료')).toBeTruthy()
    expect(screen.getByTestId('private-file').textContent).toBe('shot.png')
    expect(view.container.querySelector('img[src^="https://tracker.example"]')).toBeNull()
    expect(view.container.querySelector('img[src="/media/attachments/9/download"]')).toBeNull()
    expect(screen.getByText('수정해서 배포했어요.')).toBeTruthy()
  })

  it('clears the content and shows an access message on a permission error', async () => {
    vi.mocked(feedbackApi.get).mockRejectedValue({ response: { status: 403 } })
    at('/users/feedback/4')
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('볼 수 없'))
  })
})

describe('replaceDraftImages', () => {
  it('swaps local preview URLs for private attachment paths and keeps only referenced files', () => {
    const drafts = [
      { previewUrl: 'blob:a', attachmentId: 11 },
      { previewUrl: 'blob:b', attachmentId: 12 },
    ]
    const result = replaceDraftImages('앞 ![a](blob:a) 뒤', drafts)
    expect(result.content).toBe('앞 ![a](/media/attachments/11/download) 뒤')
    expect(result.attachmentIds).toEqual([11])
  })
})
