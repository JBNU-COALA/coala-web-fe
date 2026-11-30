import { useCallback, useEffect, useRef, useState } from 'react'
import { boardsApi } from '@/api/boards'
import { infoApi, type InfoArticle } from '@/api/info'
import { postsApi, type PostListItem } from '@/api/posts'
import { recruitsApi, type RecruitItem } from '@/api/recruits'
import { servicesApi, type MemberService } from '@/api/services'
import { isCommunityBoard } from '@/utils/communityBoards'

export type FeedSection = 'articles' | 'posts' | 'recruits' | 'services'
export type HomeFeed = {
  articles: InfoArticle[]
  posts: PostListItem[]
  recruits: RecruitItem[]
  services: MemberService[]
  loading: boolean
  pending: Record<FeedSection, boolean>
  errors: Partial<Record<FeedSection, boolean>>
}
const initialFeed: HomeFeed = {
  articles: [], posts: [], recruits: [], services: [], loading: true,
  pending: { articles: true, posts: true, recruits: true, services: true }, errors: {},
}
function timestamp(value?: string | null) {
  const parsed = value ? new Date(value).getTime() : 0
  return Number.isFinite(parsed) ? parsed : 0
}
export function useHomeFeed() {
  const [feed, setFeed] = useState<HomeFeed>(initialFeed)
  const reload = useRef<(section: FeedSection) => void>(() => {})
  const retry = useCallback((section: FeedSection) => reload.current(section), [])
  useEffect(() => {
    let active = true
    const inFlight = new Set<FeedSection>()
    async function load(section: FeedSection, initial = false) {
      if (!active || inFlight.has(section)) return
      inFlight.add(section)
      if (!initial) setFeed(current => ({ ...current, loading: true, pending: { ...current.pending, [section]: true } }))
      const patch: Partial<HomeFeed> = {}
      let failed = false
      try {
        if (section === 'posts') {
          const boards = (await boardsApi.getBoards(true)).filter(isCommunityBoard)
          if (!active) return
          const results = await Promise.allSettled(boards.map(board => postsApi.getPosts(board.boardId)))
          failed = results.some(result => result.status === 'rejected')
          // Preserve the previous list if every board failed during a retry.
          if (!results.length || results.some(result => result.status === 'fulfilled')) {
            patch.posts = results.flatMap(result => result.status === 'fulfilled' ? result.value : [])
              .sort((a, b) => timestamp(b.createdAt) - timestamp(a.createdAt) || b.postId - a.postId || b.boardId - a.boardId).slice(0, 4)
          }
        } else if (section === 'articles') {
          patch.articles = [...await infoApi.getArticles('all')].sort((a, b) =>
            (timestamp(b.createdAt) || timestamp(b.sourceDate)) - (timestamp(a.createdAt) || timestamp(a.sourceDate)) || b.id - a.id).slice(0, 4)
        } else if (section === 'recruits') {
          patch.recruits = [...await recruitsApi.getRecruits({ status: 'all', sort: 'latest' })]
            .sort((a, b) => timestamp(b.createdAt) - timestamp(a.createdAt) || b.id.localeCompare(a.id, 'en', { numeric: true })).slice(0, 4)
        } else {
          patch.services = await servicesApi.getMemberServices()
        }
      } catch {
        failed = true
      } finally {
        inFlight.delete(section)
        if (active) setFeed(current => {
          const pending = { ...current.pending, [section]: false }
          return { ...current, ...patch, pending, loading: Object.values(pending).some(Boolean), errors: { ...current.errors, [section]: failed } }
        })
      }
    }
    reload.current = section => { void load(section) }
    for (const section of ['articles', 'posts', 'recruits', 'services'] as const) void load(section, true)
    return () => { active = false }
  }, [])
  return { ...feed, retry }
}
