import { useCallback, useEffect, useState } from 'react'
import { feedbackApi, type FeedbackDetail, type FeedbackSummary } from '../../shared/api/feedback'
import { useAuth } from '../../shared/auth/AuthContext'
import { CommunityBanner } from '../community/CommunityBanner'
import { PracticeAccessLink } from '../education/PracticeAccessLink'
import { LoadErrorState } from '../../shared/ui/LoadErrorState'
import { LoadingSkeleton } from '../../shared/ui/LoadingSkeleton'
import { FeedbackForm } from './FeedbackForm'
import { FeedbackHistory } from './FeedbackHistory'
import './feedback.css'

/** 유저 > 불편·개선 접수: 새 접수와 내 접수 내역(처리 상태·운영진 답변). */
export function FeedbackPage() {
  const { user } = useAuth()
  const verified = user?.verified !== false
  return (
    <section className="coala-content feedback-page">
      <CommunityBanner title="불편·개선 접수" tone="users" description="쓰면서 불편했던 점이나 바라는 점을 알려 주세요. 코알라를 함께 다듬어요." />
      <div className="page-container feedback-body">
        {/* 계정이 바뀌면 이전 계정의 접수 데이터와 첨부 blob URL이 남지 않도록 통째로 다시 그린다. */}
        {verified ? <FeedbackWorkspace key={user?.id ?? 'guest'} /> : (
          <div className="feedback-gate">
            <img src="/koala-talk-mascot.png" alt="" width="96" height="96" />
            <p>이메일 인증을 마친 회원만 접수할 수 있어요.</p>
            <PracticeAccessLink className="feedback-submit" action="접수하기" />
          </div>
        )}
      </div>
    </section>
  )
}

function FeedbackWorkspace() {
  const [items, setItems] = useState<FeedbackSummary[]>([])
  const [page, setPage] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)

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

  const added = (created: FeedbackDetail) => setItems((current) => [created.feedback, ...current.filter((row) => row.id !== created.feedback.id)])

  return (
    <div className="feedback-layout">
      <section className="feedback-card" aria-labelledby="feedback-new-title">
        <h2 id="feedback-new-title">새로 접수하기</h2>
        <FeedbackForm onCreated={added} />
      </section>
      <section className="feedback-card feedback-card--history" aria-labelledby="feedback-history-title">
        <h2 id="feedback-history-title">내 접수 내역</h2>
        {loading ? <LoadingSkeleton variant="list" count={3} label="접수 내역을 불러오는 중입니다." />
          : error && !items.length ? <LoadErrorState message="접수 내역을 불러오지 못했어요." onRetry={() => { setLoading(true); setRevision((value) => value + 1) }} />
            : <FeedbackHistory items={items} hasNext={hasNext} loadingMore={loadingMore} onLoadMore={() => void loadMore()} />}
      </section>
    </div>
  )
}
