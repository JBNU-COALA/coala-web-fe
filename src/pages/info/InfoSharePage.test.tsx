import { render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { infoApi, type InfoArticle } from '@/api/info'
import { InfoSharePage } from './InfoSharePage'

vi.mock('@/api/info', () => ({ infoApi: { getArticles: vi.fn() } }))
vi.mock('@/auth/AuthContext', () => ({ useAuth: () => ({ isLoggedIn: false }) }))

it('orders and dates uploaded articles independently from publication metadata', async () => {
  const article: InfoArticle = { id: 1, filter: 'lab', tag: '', title: '미래 발행 논문', meta: '', source: '연구실 | 2027년',
    sourceName: '연구실', sourceDate: '2027-01-01', publicationYear: 2027, createdAt: '2026-11-27T23:55:33',
    content: '', imageUrl: '', viewCount: 0, bookmarkCount: 0 }
  vi.mocked(infoApi.getArticles).mockResolvedValue([
    article,
    { ...article, id: 2, title: '최근 업로드', createdAt: '2026-12-01T08:00:00', sourceDate: '2020-01-01' },
    { ...article, id: 3, title: '업로드 날짜 없음', createdAt: null },
  ])
  render(<InfoSharePage />)
  await screen.findByRole('heading', { name: '최근 업로드' })
  const list = screen.getByRole('article', { name: '정보공유 목록' })
  expect(within(list).getAllByRole('heading').map(el => el.textContent)).toEqual(['최근 업로드', '미래 발행 논문', '업로드 날짜 없음'])
  expect(within(list).getAllByTitle('업로드 날짜').map(el => el.textContent)).toEqual(['2026. 12. 1.', '2026. 11. 28.'])
  expect(within(list).queryByText('2027년')).toBeNull()
})
