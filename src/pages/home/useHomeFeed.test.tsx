import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { boardsApi } from '@/api/boards'
import { infoApi } from '@/api/info'
import { servicesApi, type MemberService } from '@/api/services'
import { recruitsApi } from '@/api/recruits'
import { postsApi } from '@/api/posts'
import { useHomeFeed } from './useHomeFeed'

vi.mock('@/api/boards', () => ({ boardsApi: { getBoards: vi.fn() } }))
vi.mock('@/api/info', () => ({ infoApi: { getArticles: vi.fn() } }))
vi.mock('@/api/services', () => ({ servicesApi: { getMemberServices: vi.fn() } }))
vi.mock('@/api/recruits', () => ({ recruitsApi: { getRecruits: vi.fn() } }))
vi.mock('@/api/posts', () => ({ postsApi: { getPosts: vi.fn() } }))
beforeEach(() => {
  vi.mocked(boardsApi.getBoards).mockResolvedValue([])
  vi.mocked(infoApi.getArticles).mockResolvedValue([])
  vi.mocked(servicesApi.getMemberServices).mockResolvedValue([])
  vi.mocked(recruitsApi.getRecruits).mockResolvedValue([])
  vi.mocked(postsApi.getPosts).mockReset().mockResolvedValue([])
})

describe('home feed API scope', () => {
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
