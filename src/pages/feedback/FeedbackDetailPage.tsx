import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import MDEditor from '@uiw/react-md-editor/nohighlight'
import '@uiw/react-markdown-preview/markdown.css'
import type { AttachmentUploadResponse } from '../../shared/api/attachments'
import { feedbackApi, type FeedbackDetail } from '../../shared/api/feedback'
import { useAuth } from '../../shared/auth/AuthContext'
import { routes } from '../../shared/routes'
import { CharacterAvatar } from '../../shared/ui/CharacterAvatar'
import { Icon } from '../../shared/ui/Icon'
import { LoadingSkeleton } from '../../shared/ui/LoadingSkeleton'
import { CommunityBanner } from '../community/CommunityBanner'
import { FeedbackAttachment } from './FeedbackAttachment'
import { categoryTag, formatFeedbackDate, statusLabel, FEEDBACK_BANNER } from './feedbackModel'
import { FeedbackVerifiedGate } from './FeedbackShell'

const attachmentIdPattern = /^\/(?:api|media)\/attachments\/(\d+)\/download$/

/** 본문 이미지: 이 접수의 비공개 첨부만 인증 요청으로 보여주고, 그 밖의 주소(외부 이미지)는 자동으로 불러오지 않는다. */
function inlineImage(files: AttachmentUploadResponse[]) {
  return function FeedbackInlineImage({ src = '', alt = '' }: { src?: string; alt?: string }): ReactNode {
    const id = Number(src.match(attachmentIdPattern)?.[1])
    const file = files.find((item) => item.attachmentId === id)
    if (!file) return <span className="feedback-blocked-image">[이미지: {alt || '외부 이미지'}]</span>
    return <FeedbackAttachment file={file} />
  }
}

/** 본문에 이미지로 들어간 첨부 번호 */
function referencedIds(content: string): Set<number> {
  return new Set([...content.matchAll(/\/(?:api|media)\/attachments\/(\d+)\/download/g)].map((match) => Number(match[1])))
}

export function FeedbackDetailPage() {
  const { user } = useAuth()
  const { feedbackId = '' } = useParams()
  return <FeedbackVerifiedGate><FeedbackDetailView key={`${user?.id ?? 'guest'}:${feedbackId}`} id={Number(feedbackId)} /></FeedbackVerifiedGate>
}

function FeedbackDetailView({ id }: { id: number }) {
  const navigate = useNavigate()
  const [detail, setDetail] = useState<FeedbackDetail | null>(null)
  const [error, setError] = useState<'forbidden' | 'failed' | null>(Number.isSafeInteger(id) && id > 0 ? null : 'forbidden')

  useEffect(() => {
    if (!Number.isSafeInteger(id) || id <= 0) return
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

  const back = <button type="button" className="post-back-button" onClick={() => navigate(routes.users.feedback)}><Icon name="chevron-left" size={16} /><span>목록으로 돌아가기</span></button>
  const files = detail?.attachments ?? []
  const inline = detail ? referencedIds(detail.content) : new Set<number>()
  const leftover = files.filter((file) => !inline.has(file.attachmentId))

  return (
    <section className="coala-content coala-content--post-detail feedback-page">
      <CommunityBanner title={FEEDBACK_BANNER.title} tone="users" description={FEEDBACK_BANNER.description} />
      <div className="page-container">
        <article className="surface-card post-detail feedback-detail-page">
          <header className="post-detail-header">{back}</header>
          {error ? <p className="auth-error" role="alert">{error === 'forbidden' ? '이 접수는 볼 수 없어요. 본인이 작성한 접수만 열람할 수 있어요.' : '접수 내용을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'}</p>
            : !detail ? <LoadingSkeleton variant="detail" label="접수 내용을 불러오는 중입니다." />
              : <>
                <div className="post-cover">
                  <div className="post-cover-text">
                    <div className="post-category-meta-row">
                      <span className="board-context-pill post-cover-pill">{categoryTag[detail.feedback.category]}</span>
                      <span className={`feedback-status feedback-status--${detail.feedback.status.toLowerCase().replace('_', '-')}`}>{statusLabel[detail.feedback.status]}</span>
                    </div>
                    <h1 className="post-cover-title">{detail.feedback.title}</h1>
                  </div>
                  <div className="post-cover-meta">
                    <div className="post-meta-author">
                      <CharacterAvatar name={detail.feedback.authorName} seed={detail.feedback.authorId} size="sm" className="board-avatar" />
                      <div><strong>{detail.feedback.authorName}</strong><span>{formatFeedbackDate(detail.feedback.createdAt)}</span></div>
                    </div>
                  </div>
                </div>
                <div className="post-body" data-color-mode="light">
                  <MDEditor.Markdown className="post-content post-content--markdown" source={detail.content} skipHtml
                    components={{ img: inlineImage(files) }} />
                  {leftover.length > 0 && <div className="feedback-detail-files" aria-label="첨부 파일">{leftover.map((file) => <FeedbackAttachment key={file.attachmentId} file={file} />)}</div>}
                  {detail.reply
                    ? <section className="feedback-reply" aria-label="운영진 답변">
                      <strong><img src="/koala-talk-mascot.png" alt="" width="20" height="20" />운영진 답변{detail.respondedAt && <time dateTime={detail.respondedAt}>{formatFeedbackDate(detail.respondedAt)}</time>}</strong>
                      <p>{detail.reply}</p>
                    </section>
                    : <p className="feedback-waiting">운영진이 확인하면 이곳에 답변이 달려요.</p>}
                </div>
              </>}
        </article>
      </div>
    </section>
  )
}
