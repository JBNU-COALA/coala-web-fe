import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { feedbackApi, type FeedbackStatus, type FeedbackSummary } from '../../shared/api/feedback'
import { useAuth } from '../../shared/auth/AuthContext'
import { routes } from '../../shared/routes'
import { CharacterAvatar } from '../../shared/ui/CharacterAvatar'
import { Icon } from '../../shared/ui/Icon'
import { ListingControls } from '../../shared/ui/ListingControls'
import { LoadErrorState } from '../../shared/ui/LoadErrorState'
import { LoadingSkeleton } from '../../shared/ui/LoadingSkeleton'
import { SearchField } from '../../shared/ui/SearchField'
import { CommunityBanner } from '../community/CommunityBanner'
import { categoryTag, formatFeedbackDate, statusLabel, FEEDBACK_BANNER } from './feedbackModel'
import { FeedbackVerifiedGate } from './FeedbackShell'
import '../posts/all-posts.css'

const statusFilters: (FeedbackStatus | 'ALL')[] = ['ALL', 'RECEIVED', 'REVIEWING', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD']

/** 유저 > 불편·개선 접수: 게시판과 같은 목록, 오른쪽 위 작성하기, 오른쪽 상태 필터. */
export function FeedbackListPage() {
  const { user } = useAuth()
  return (
    <FeedbackVerifiedGate>
      {/* 계정이 바뀌면 이전 계정의 접수 목록이 남지 않도록 통째로 다시 그린다. */}
      <FeedbackList key={user?.id ?? 'guest'} />
    </FeedbackVerifiedGate>
  )
}

function FeedbackList() {
  const navigate = useNavigate()
  const [items, setItems] = useState<FeedbackSummary[]>([])
  const [page, setPage] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<FeedbackStatus | 'ALL'>('ALL')

  useEffect(() => {
    const controller = new AbortController()
    feedbackApi.list(0, controller.signal)
      .then((data) => { setItems(data.items); setHasNext(data.hasNext); setPage(0); setError(false) })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [revision])

  const loadMore = useCallback(async () => {
    setLoadingMore(true)
    try {
      const data = await feedbackApi.list(page + 1, new AbortController().signal)
      setItems((current) => [...current, ...data.items.filter((item) => !current.some((row) => row.id === item.id))])
      setHasNext(data.hasNext); setPage(page + 1)
    } catch {
      setError(true)
    } finally {
      setLoadingMore(false)
    }
  }, [page])

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return items.filter((item) => (status === 'ALL' || item.status === status) && (!keyword || item.title.toLowerCase().includes(keyword)))
  }, [items, query, status])

  return (
    <section className="coala-content coala-content--posts feedback-page">
      <CommunityBanner title={FEEDBACK_BANNER.title} tone="users" description={FEEDBACK_BANNER.description} />
      <div className="community-board page-container">
        <div className="community-board-layout">
          <div className="community-board-main">
            <ListingControls label="접수 내역 검색" search={<SearchField value={query} onChange={setQuery} placeholder="제목으로 검색" />}
              actions={<button type="button" className="community-board-write" onClick={() => navigate(routes.users.feedbackNew)}><Icon name="pencil-color" size={16} />작성하기</button>} />
            <ul className="community-board-posts community-board-posts--reveal" aria-busy={loading}>
              {loading ? <li className="skeleton-list-slot"><LoadingSkeleton variant="list" label="접수 내역을 불러오는 중입니다." /></li>
                : error && !items.length ? <li><LoadErrorState message="접수 내역을 불러오지 못했어요." onRetry={() => { setLoading(true); setRevision((value) => value + 1) }} /></li>
                  : visible.map((item) => (
                    <li key={item.id} className="community-board-post">
                      <article>
                        <button type="button" className="community-board-post-link" onClick={() => navigate(routes.users.feedbackDetail(item.id))}>
                          <span className="community-board-post-copy">
                            <span className="community-board-post-heading">
                              <span className="community-board-tag">{categoryTag[item.category]}</span>
                              <strong>{item.title}</strong>
                            </span>
                          </span>
                        </button>
                        <div className="community-board-post-meta">
                          <span className={`feedback-status feedback-status--${item.status.toLowerCase().replace('_', '-')}`}>{statusLabel[item.status]}</span>
                          <span className="community-board-author"><CharacterAvatar name={item.authorName} seed={item.authorId} size="xs" /><span>{item.authorName}</span></span>
                          <time dateTime={item.createdAt}>{formatFeedbackDate(item.createdAt)}</time>
                        </div>
                      </article>
                    </li>
                  ))}
              {!loading && !(error && !items.length) && visible.length === 0 && <li className="community-board-empty">
                {items.length ? '조건에 맞는 접수가 없어요.' : '아직 접수한 내용이 없어요. 오른쪽 위 작성하기로 알려 주세요.'}
              </li>}
            </ul>
            {hasNext && <button type="button" className="feedback-more" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? '불러오는 중…' : '더 보기'}</button>}
          </div>
          <aside className="community-board-filters" aria-labelledby="feedback-filter-title">
            <h2 id="feedback-filter-title">상태로 찾기</h2>
            <div>{statusFilters.map((value) => <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}>{value === 'ALL' ? '전체' : statusLabel[value]}</button>)}</div>
          </aside>
        </div>
      </div>
    </section>
  )
}
