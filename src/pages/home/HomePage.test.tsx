import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { HomePage } from './HomePage'
import { useHomeFeed } from './useHomeFeed'
import type { InfoArticle } from '@/api/info'

vi.mock('./useHomeFeed', () => ({ useHomeFeed: vi.fn() }))
vi.mock('./HomeCarousel', () => ({ HomeCarousel: () => null }))
const retry = vi.fn()
beforeEach(() => {
  retry.mockClear()
  vi.mocked(useHomeFeed).mockReturnValue({
    articles: [], services: [], recruits: [], loading: true,
    posts: [{ postId: 2, boardId: 1, userId: 1, title: '최신 글', content: '내용', viewCount: 0, createdAt: '2026-11-30', updatedAt: '' }],
    errors: { posts: true }, pending: { posts: false, articles: true, recruits: false, services: false }, retry,
  })
})
it('shows available posts, a partial failure retry and a separate loading section', () => {
  render(<MemoryRouter><HomePage /></MemoryRouter>)
  expect(screen.getByRole('link', { name: /최신 글/ }).getAttribute('href')).toBe('/community/board/1/posts/2')
  expect(screen.getByText(/게시글 일부를 불러오지 못했습니다/)).toBeTruthy()
  expect(screen.getByText('정보공유 불러오는 중')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '게시글 다시 시도' }))
  expect(retry).toHaveBeenCalledWith('posts')
  expect(screen.getByRole('link', { name: '게시판 더보기' })).toBeTruthy()
})
it('preserves legacy navigation callbacks without intercepting modified clicks', () => {
  const onOpenPost = vi.fn()
  render(<MemoryRouter><HomePage onOpenPost={onOpenPost} /></MemoryRouter>)
  const link = screen.getByRole('link', { name: /최신 글/ })
  fireEvent.click(link, { ctrlKey: true })
  expect(onOpenPost).not.toHaveBeenCalled()
  fireEvent.click(link)
  expect(onOpenPost).toHaveBeenCalledWith(1, 2)
})

it('uses upload dates on the home feed and does not substitute publication dates', () => {
  const feed = vi.mocked(useHomeFeed).getMockImplementation()!()
  vi.mocked(useHomeFeed).mockReturnValue({ ...feed, pending: { ...feed.pending, articles: false }, articles: [
    { id: 1, filter: 'lab', title: '미래 발행 논문', content: '', viewCount: 0,
      createdAt: '2026-11-27T23:55:33', sourceDate: '2027-01-01', publicationYear: 2027 },
    { id: 2, filter: 'lab', title: '날짜 없는 논문', content: '', viewCount: 0,
      createdAt: null, sourceDate: '2027-01-01', publicationYear: 2027 },
  ] as InfoArticle[] })
  render(<MemoryRouter><HomePage /></MemoryRouter>)
  expect(screen.getByRole('link', { name: /미래 발행 논문/ }).querySelector('time')?.textContent).toBe('11월 28일')
  expect(screen.getByRole('link', { name: /날짜 없는 논문/ }).querySelector('time')?.textContent).toBe('')
})
