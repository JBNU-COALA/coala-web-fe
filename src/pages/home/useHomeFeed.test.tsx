import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { boardsApi } from '@/api/boards'
import { infoApi, type InfoArticle } from '@/api/info'
import { servicesApi, type MemberService } from '@/api/services'
import { recruitsApi, type RecruitItem } from '@/api/recruits'
import { postsApi, type PostListItem } from '@/api/posts'
import { useHomeFeed } from './useHomeFeed'

vi.mock('@/api/boards', () => ({ boardsApi: { getBoards: vi.fn() } }))
vi.mock('@/api/info', () => ({ infoApi: { getArticles: vi.fn() } }))
vi.mock('@/api/services', () => ({ servicesApi: { getMemberServices: vi.fn() } }))
vi.mock('@/api/recruits', () => ({ recruitsApi: { getRecruits: vi.fn() } }))
vi.mock('@/api/posts', () => ({ postsApi: { getPosts: vi.fn() } }))
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(boardsApi.getBoards).mockResolvedValue([])
  vi.mocked(infoApi.getArticles).mockResolvedValue([])
  vi.mocked(servicesApi.getMemberServices).mockResolvedValue([])
  vi.mocked(recruitsApi.getRecruits).mockResolvedValue([])
  vi.mocked(postsApi.getPosts).mockReset().mockResolvedValue([])
})

describe('home feed API scope', () => {
  const board = (id: number) => ({ boardId: id, boardName: '자유', boardType: 'NORMAL' as const, description: '', isActive: true, createdAt: '', updatedAt: '' })
  const post = (id: number, date: string, views = 0): PostListItem => ({ postId: id, boardId: 1, userId: 1, title: `글 ${id}`, content: '', viewCount: views, createdAt: date, updatedAt: date })

  it('sorts by upload date without substituting future publication dates and truncates recruits after sorting', async () => {
    vi.mocked(infoApi.getArticles).mockResolvedValue([
      { id: 1, createdAt: '2026-11-30', sourceDate: '2030-01-01' },
      { id: 2, createdAt: 'invalid', sourceDate: '2026-11-29' },
      { id: 3, createdAt: '2026-12-01', sourceDate: '2020-01-01' },
      { id: 4, createdAt: null, sourceDate: '2027-01-01' },
    ] as InfoArticle[])
    vi.mocked(recruitsApi.getRecruits).mockResolvedValue([
      { id: '1', createdAt: '2025-01-01' }, { id: '2', createdAt: '2026-11-30' },
      { id: '10', createdAt: '2026-11-30' }, { id: '3', createdAt: '2026-11-29' },
      { id: '4', createdAt: '2026-12-01', status: 'closed' },
    ] as RecruitItem[])
    const { result } = renderHook(useHomeFeed)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.articles.map(row => row.id)).toEqual([3, 1, 4, 2])
    expect(result.current.recruits.map(row => row.id)).toEqual(['4', '10', '2', '3'])
  })

  it('does not start dependent post requests after unmount', async () => {
    let finish!: (items: ReturnType<typeof board>[]) => void
    vi.mocked(boardsApi.getBoards).mockReturnValue(new Promise(resolve => { finish = resolve }))
    const { unmount } = renderHook(useHomeFeed)
    unmount()
    await act(async () => finish([board(1)]))
    expect(postsApi.getPosts).not.toHaveBeenCalled()
  })

  it('orders posts newest first across boards regardless of popularity and breaks ties by ID', async () => {
    vi.mocked(boardsApi.getBoards).mockResolvedValue([board(1), board(2)])
    vi.mocked(postsApi.getPosts).mockImplementation(async id => id === 1
      ? [post(1, '2026-01-01', 99999), post(3, '2026-11-30'), post(0, 'invalid')]
      : [post(2, '2026-11-30'), post(4, '2026-11-29')])
    const { result } = renderHook(useHomeFeed)
    await waitFor(() => expect(result.current.pending.posts).toBe(false))
    expect(result.current.posts.map(row => row.postId)).toEqual([3, 2, 4, 1])
  })

  it('loads boards and services without waiting for a slow information feed', async () => {
    vi.mocked(infoApi.getArticles).mockReturnValue(new Promise(() => {}))
    vi.mocked(boardsApi.getBoards).mockResolvedValue([board(1)])
    vi.mocked(postsApi.getPosts).mockResolvedValue([post(1, '2026-11-30')])
    const { result } = renderHook(useHomeFeed)
    await waitFor(() => expect(result.current.posts).toHaveLength(1))
    expect(result.current.pending.articles).toBe(true)
    expect(result.current.pending.services).toBe(false)
  })

  it('retries only the failed section and suppresses duplicate retry requests', async () => {
    vi.mocked(infoApi.getArticles).mockRejectedValueOnce(new Error('offline'))
    const { result } = renderHook(useHomeFeed)
    await waitFor(() => expect(result.current.errors.articles).toBe(true))
    let finish!: (items: []) => void
    vi.mocked(infoApi.getArticles).mockReturnValue(new Promise(resolve => { finish = resolve }))
    act(() => { result.current.retry('articles'); result.current.retry('articles') })
    expect(result.current.pending.articles).toBe(true)
    expect(infoApi.getArticles).toHaveBeenCalledTimes(2)
    expect(servicesApi.getMemberServices).toHaveBeenCalledTimes(1)
    await act(async () => finish([]))
    expect(result.current.errors.articles).toBe(false)
  })

  it('reports partial board failure while keeping successful posts', async () => {
    vi.mocked(boardsApi.getBoards).mockResolvedValue([board(1), board(2)])
    vi.mocked(postsApi.getPosts).mockImplementation(async id => {
      if (id === 2) throw new Error('offline')
      return [post(1, '2026-11-30')]
    })
    const { result } = renderHook(useHomeFeed)
    await waitFor(() => expect(result.current.pending.posts).toBe(false))
    expect(result.current.posts).toHaveLength(1)
    expect(result.current.errors.posts).toBe(true)
    vi.mocked(postsApi.getPosts).mockRejectedValue(new Error('offline'))
    act(() => result.current.retry('posts'))
    await waitFor(() => expect(result.current.pending.posts).toBe(false))
    expect(result.current.posts).toHaveLength(1)
  })

  it('does not fetch anonymous boards when no public category is found', async () => {
    vi.mocked(boardsApi.getBoards).mockResolvedValue([{ boardId: 99, boardName: '질문', boardType: 'ANONYMOUS', description: '', isActive: true, createdAt: '', updatedAt: '' }])
    const { result } = renderHook(useHomeFeed)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(postsApi.getPosts).not.toHaveBeenCalled()
  })
  it('keeps successful feeds and reports failed domains separately', async () => {
    vi.mocked(infoApi.getArticles).mockRejectedValue(new Error('offline'))
    const services: MemberService[] = Array.from({ length: 12 }, (_, index) => ({
      id: `service-${index}`, title: `Service ${index}`, category: 'community', owner: 'COALA',
      summary: 'Service preview', url: 'https://example.com', githubUrl: '', imageUrl: '',
      tags: [], status: '운영중', audience: '', visibility: 'PUBLIC', period: '',
      description: '', features: [], stack: [],
    }))
    vi.mocked(servicesApi.getMemberServices).mockResolvedValue(services)
    const { result } = renderHook(useHomeFeed)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.errors.articles).toBe(true)
    expect(result.current.errors.services).toBe(false)
    expect(result.current.services).toEqual(services)
    expect(result.current.errors.posts).toBe(false)
  })
})
