import { useEffect, useState } from 'react'
import { feedbackApi, type FeedbackDetail, type FeedbackSummary } from '../../shared/api/feedback'
import { Icon } from '../../shared/ui/Icon'
import { categoryLabel, formatFeedbackDate, statusLabel } from './feedbackModel'
import { FeedbackAttachment } from './FeedbackAttachment'

type FeedbackHistoryProps = {
  items: FeedbackSummary[]
  hasNext: boolean
  loadingMore: boolean
  onLoadMore: () => void
}

/** 내 접수 내역. 행을 펼치면 본문·첨부·운영진 답변을 불러온다. */
export function FeedbackHistory({ items, hasNext, loadingMore, onLoadMore }: FeedbackHistoryProps) {
  const [openId, setOpenId] = useState<number | null>(null)
  if (!items.length) return <p className="feedback-empty">아직 접수한 내용이 없어요.</p>
  return (
    <>
      <ul className="feedback-history">
        {items.map((item) => (
          <li key={item.id} className={openId === item.id ? 'is-open' : undefined}>
            <button type="button" className="feedback-row" aria-expanded={openId === item.id}
              onClick={() => setOpenId((current) => current === item.id ? null : item.id)}>
              <span className={`feedback-status feedback-status--${item.status.toLowerCase().replace('_', '-')}`}>{statusLabel[item.status]}</span>
              <span className="feedback-row-title"><small>{categoryLabel[item.category]}</small>{item.title}</span>
              <time dateTime={item.createdAt}>{formatFeedbackDate(item.createdAt)}</time>
              <Icon name="chevron-down" size={16} />
            </button>
            {openId === item.id && <FeedbackDetailPanel id={item.id} />}
          </li>
        ))}
      </ul>
      {hasNext && <button type="button" className="feedback-more" disabled={loadingMore} onClick={onLoadMore}>{loadingMore ? '불러오는 중…' : '더 보기'}</button>}
    </>
  )
}

function FeedbackDetailPanel({ id }: { id: number }) {
  const [detail, setDetail] = useState<FeedbackDetail | null>(null)
  const [error, setError] = useState<'forbidden' | 'failed' | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    feedbackApi.get(id, controller.signal).then(setDetail).catch((cause) => {
      if (controller.signal.aborted) return
      const status = (cause as { response?: { status?: number } })?.response?.status
      // 권한 오류면 이전 본문·미리보기를 남기지 않고 접근 불가로 바꾼다.
      setDetail(null)
      setError(status === 401 || status === 403 || status === 404 ? 'forbidden' : 'failed')
    })
    return () => controller.abort()
  }, [id])
  if (error) return <div className="feedback-detail"><p className="feedback-error" role="alert">{error === 'forbidden' ? '이 접수는 볼 수 없어요. 다시 로그인하거나 새로고침해 주세요.' : '내용을 불러오지 못했어요.'}</p></div>
  if (!detail) return <div className="feedback-detail"><p className="feedback-muted" role="status">불러오는 중…</p></div>
  return (
    <div className="feedback-detail">
      <p className="feedback-detail-body">{detail.content}</p>
      {detail.attachments.length > 0 && <div className="feedback-detail-files">
        {detail.attachments.map((file) => <FeedbackAttachment key={file.attachmentId} file={file} />)}
      </div>}
      {detail.reply
        ? <div className="feedback-reply"><strong><img src="/koala-talk-mascot.png" alt="" width="20" height="20" />운영진 답변{detail.respondedAt && <time dateTime={detail.respondedAt}>{formatFeedbackDate(detail.respondedAt)}</time>}</strong><p>{detail.reply}</p></div>
        : <p className="feedback-muted">운영진이 확인하면 이곳에 답변이 달려요.</p>}
    </div>
  )
}
