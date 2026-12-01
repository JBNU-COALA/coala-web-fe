import { formatKoreanDate } from '@/utils/dateTime'
import { parseApiDate, KOREA_TIME_ZONE } from '@/utils/dateTime'
import { useEffect, useMemo, useState } from 'react'
import { boardsApi, type BoardData } from '@/api/boards'
import { postsApi, type PostListItem } from '@/api/posts'
import { toPlainContentPreview } from '@/utils/contentPreview'
import { Icon } from '@/components/ui/Icon'
import { SearchField } from '@/components/ui/SearchField'
import { CommunityBanner } from '@/components/layout/CommunityBanner'
import { useAuth } from '@/auth/AuthContext'
import { isAnonymousBoard } from '@/utils/communityBoards'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { LoadErrorState } from '@/components/ui/LoadErrorState'
import './qna-board.css'
import { ListingControls } from '@/components/ui/ListingControls'
import { SelectControl } from '@/components/ui/SelectControl'
import { ViewModeToggle, type ViewMode } from '@/components/ui/ViewModeToggle'

type QnaBoardPageProps = {
  onOpenPost: (boardId: number, postId: number) => void
  onWritePost: () => void
}

const QNA_CAPTION =
  '개발, 진로, 연구실, 대학원 등 궁금한 점이 있다면 자유롭게 질문해주세요!'

const avatarTones = ['mint', 'slate', 'sky', 'sand', 'rose'] as const

function toAuthorTone(seed: number) {
  return avatarTones[Math.abs(seed) % avatarTones.length]
}

function formatPostDateTime(value: string) {
  const parsed = parseApiDate(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleString('ko-KR', { timeZone: KOREA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function QnaBoardPage({ onOpenPost, onWritePost }: QnaBoardPageProps) {
  const { isLoggedIn } = useAuth()
  const [board, setBoard] = useState<BoardData | null>(null)
  const [posts, setPosts] = useState<PostListItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [sortMode, setSortMode] = useState<'latest' | 'popular'>('latest')
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [likeError, setLikeError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let cancelled = false

    const fetchData = async () => {
      setIsLoading(true)
      setLoadError(null)
      try {
        const boards = await boardsApi.getBoards(true)
        const qnaBoard = boards.find(isAnonymousBoard) ?? null
        if (cancelled) return
        setBoard(qnaBoard)

        if (qnaBoard) {
          const list = await postsApi.getPosts(qnaBoard.boardId)
          if (!cancelled) setPosts(list)
        } else {
          setPosts([])
        }
      } catch {
        if (!cancelled) {
          setLoadError('질문 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')
          setBoard(null)
          setPosts([])
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    fetchData()
    return () => {
      cancelled = true
    }
  }, [revision])

  const normalizedQuery = query.trim().toLowerCase()
  const visiblePosts = useMemo(() => {
    const searched = normalizedQuery
      ? posts.filter((post) => {
          const searchable = `${post.title} ${post.content} ${post.authorName ?? ''}`.toLowerCase()
          return searchable.includes(normalizedQuery)
        })
      : posts

    return [...searched].sort(
      (a, b) => (sortMode === 'popular' ? (b.likeCount ?? 0) - (a.likeCount ?? 0) : 0) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  }, [normalizedQuery, posts, sortMode])

  const togglePostLike = async (post: PostListItem) => {
    if (!isLoggedIn) {
      setLikeError('좋아요는 로그인 후 누를 수 있습니다.')
      return
    }

    setLikeError(null)
    try {
      const response = await postsApi.likePost(post.postId)
      setPosts((current) =>
        current.map((item) =>
          item.postId === post.postId
            ? { ...item, likeCount: response.likeCount, likedByMe: response.liked }
            : item,
        ),
      )
    } catch {
      setLikeError('좋아요 처리에 실패했습니다.')
    }
  }

  return (
    <section className="coala-content coala-content--posts">
      <div className="board-page qna-board-page">
        <CommunityBanner title="질문게시판" description={QNA_CAPTION} tone="board" />

        <ListingControls search={<SearchField
              className="community-list-search"
              value={query}
              onChange={setQuery}
              placeholder="질문 제목을 검색하세요"
            />} actions={<><ViewModeToggle value={viewMode} onChange={setViewMode} />
<button
              type="button"
              className="write-post-button write-post-button--board"
              disabled={!board}
              title={!board ? '질문게시판이 아직 준비되지 않았습니다.' : undefined}
              onClick={board ? onWritePost : undefined}
            >
              <Icon name="pencil-color" size={18} />
              글 작성
            </button></>} className="page-container" label="질문게시판 필터"
          message={likeError ? <p className="auth-error" role="alert">{likeError}</p> : null}>

            <SelectControl label="정렬" value={sortMode} onChange={setSortMode}
              options={[{ value: 'latest', label: '최신순' }, { value: 'popular', label: '인기순' }]} />



        </ListingControls>

        <article className={`surface-card board-shell board-shell--editorial board-shell--${viewMode}`}>
          {!isLoading && !loadError && board && visiblePosts.length > 0 && viewMode === 'list' && <div className="board-table-head" aria-hidden="true">
            <span>분류</span><span>제목</span><span>작성자</span><span>작성일</span><span>조회</span><span>댓글</span><span>좋아요</span>
          </div>}
          <ul className={`board-post-list board-post-list--editorial board-post-list--${viewMode}`}>
            {isLoading ? (
              <li className="skeleton-list-slot"><LoadingSkeleton variant={viewMode === 'card' ? 'cards' : 'list'} label="게시글을 불러오는 중..." /></li>
            ) : loadError ? (
              <li><LoadErrorState message={loadError} onRetry={() => setRevision((value) => value + 1)} /></li>
            ) : !board ? (
              <li className="empty-post-state">질문게시판이 아직 준비되지 않았습니다.</li>
            ) : (
              visiblePosts.map((post) => {
                const summary = toPlainContentPreview(post.content)

                return (
                  <li key={post.postId} className={`board-post-row board-post-row--${viewMode}`}>
                    <article
                      className={`board-post-card board-post-card--${viewMode}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenPost(post.boardId, post.postId)}
                      onKeyDown={(event) => {
                        if (event.target !== event.currentTarget) return
                        if (event.key !== 'Enter' && event.key !== ' ') return
                        event.preventDefault()
                        onOpenPost(post.boardId, post.postId)
                      }}
                    >
                      <div className="board-post-main">
                        <div className="board-post-heading">
                          <span className="board-tag board-tag--free">질문</span>
                          <h3 className="board-post-title">{post.title}</h3>
                        </div>

                        <p className="board-post-excerpt">{summary.slice(0, 120)}</p>

                        <p className="board-post-meta">
                          <span className={`board-avatar board-avatar--${toAuthorTone(post.postId)}`}>
                            {(post.authorName ?? '익명')[0]}
                          </span>
                          <span>{post.authorName ?? '익명'}</span>
                          <span className="dot-divider" />
                          <span>{formatPostDateTime(post.createdAt)}</span>
                        </p>
                      </div>

                      {viewMode === 'list' && <div className="board-table-meta" aria-label="게시글 정보">
                        <span className="board-table-author">{post.authorName ?? '익명'}</span>
                        <span>{formatKoreanDate(post.createdAt, { year: 'numeric', month: 'numeric', day: 'numeric' })}</span>
                        <span>{post.viewCount}</span>
                        <span>{post.commentCount ?? 0}</span>
                        <span>{post.likeCount ?? 0}</span>
                      </div>}
                      <div className="board-post-stats">
                        <span className="board-stat">
                          <Icon name="eye" size={14} />
                          <span>{post.viewCount}</span>
                        </span>
                        <span className="board-stat">
                          <Icon name="message" size={14} />
                          <span>{post.commentCount ?? 0}</span>
                        </span>
                        <button
                          type="button"
                          className={post.likedByMe ? 'board-like-button is-liked' : 'board-like-button'}
                          aria-pressed={Boolean(post.likedByMe)}
                          aria-label={`${post.title} 좋아요`}
                          onClick={(event) => {
                            event.stopPropagation()
                            void togglePostLike(post)
                          }}
                        >
                          <Icon name="heart" size={14} />
                          <span>{post.likeCount ?? 0}</span>
                        </button>
                      </div>
                    </article>
                  </li>
                )
              })
            )}

            {!isLoading && !loadError && board && visiblePosts.length === 0 && (
              <li className="empty-post-state">아직 등록된 질문이 없습니다. 첫 질문을 남겨보세요!</li>
            )}
          </ul>
        </article>
      </div>
    </section>
  )
}
