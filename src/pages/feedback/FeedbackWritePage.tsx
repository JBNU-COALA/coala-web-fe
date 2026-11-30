import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import '@uiw/react-markdown-preview/markdown.css'
import { FEEDBACK_LIMITS, feedbackApi, type FeedbackCategory } from '../../shared/api/feedback'
import { mutationError } from '../../shared/api/mutationError'
import { useAuth } from '../../shared/auth/AuthContext'
import { routes } from '../../shared/routes'
import { RichPostEditor } from '../../shared/ui/RichPostEditor'
import { CommunityBanner } from '../community/CommunityBanner'
import { WriterCategoryPicker } from '../posts/WriterCategoryPicker'
import { categoryOptions, FEEDBACK_BANNER } from './feedbackModel'
import { FeedbackVerifiedGate } from './FeedbackShell'
import { type DraftImage, replaceDraftImages } from './feedbackDraft'
import '../posts/postWriter.css'

const today = () => new Intl.DateTimeFormat('sv-SE').format(new Date())

/** 유저 > 불편·개선 접수 > 작성하기. 게시글 작성 화면과 같은 구성. */
export function FeedbackWritePage() {
  return <FeedbackVerifiedGate><FeedbackWriter /></FeedbackVerifiedGate>
}

function FeedbackWriter() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [category, setCategory] = useState<FeedbackCategory>('BUG')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const drafts = useRef<DraftImage[]>([])

  // 작성 화면을 떠나면 미리보기용 임시 주소를 모두 해제한다.
  useEffect(() => () => { drafts.current.forEach((draft) => URL.revokeObjectURL(draft.previewUrl)) }, [])

  const uploadImage = useCallback(async (file: File) => {
    if (drafts.current.length >= FEEDBACK_LIMITS.attachments) throw new Error(`이미지는 ${FEEDBACK_LIMITS.attachments}장까지 첨부할 수 있어요.`)
    setUploading((count) => count + 1)
    try {
      const uploaded = await feedbackApi.upload(file)
      const previewUrl = URL.createObjectURL(file)
      drafts.current = [...drafts.current, { previewUrl, attachmentId: uploaded.attachmentId }]
      return previewUrl
    } catch (cause) {
      throw new Error(mutationError(cause, '이미지를 첨부하지 못했어요.'))
    } finally {
      setUploading((count) => count - 1)
    }
  }, [])

  const trimmedTitle = title.trim()
  const contentOver = content.length > FEEDBACK_LIMITS.content
  const canSubmit = !busy && uploading === 0 && trimmedTitle.length > 0 && content.trim().length > 0 && !contentOver

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!canSubmit) return
    setBusy(true); setError(null)
    try {
      const prepared = replaceDraftImages(content.trim(), drafts.current)
      const created = await feedbackApi.create({ category, title: trimmedTitle, content: prepared.content, attachmentIds: prepared.attachmentIds })
      navigate(routes.users.feedbackDetail(created.feedback.id), { replace: true })
    } catch (cause) {
      setError(mutationError(cause, '접수하지 못했어요. 작성한 내용은 그대로 있으니 다시 시도해 주세요.'))
      setBusy(false)
    }
  }

  return (
    <section className="coala-content coala-content--post-writer coala-content--velog-writer post-writer-has-banner feedback-page">
      <CommunityBanner title={FEEDBACK_BANNER.title} tone="users" description={FEEDBACK_BANNER.description} />
      <form className="post-writer-layout post-writer-layout--velog" onSubmit={submit}>
        <article className="post-writer post-writer--velog">
          <fieldset className="post-writer-fields velog-writer-fields" disabled={busy} style={{ border: 0, margin: 0, minWidth: 0 }}>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <label className="velog-title-field">
              <input className="velog-title-input" type="text" value={title} placeholder="제목" maxLength={FEEDBACK_LIMITS.title}
                aria-label="제목" onChange={(event) => setTitle(event.target.value)} />
            </label>
            <div className="info-writer-details">
              <div className="info-writer-detail-row">
                <span className="info-writer-detail-label">분류</span>
                <div className="info-writer-category-field">
                  <WriterCategoryPicker label="접수 분류" value={category} disabled={busy}
                    options={categoryOptions.map((option) => ({ value: option.value, label: `${option.emoji} ${option.label}` }))}
                    onChange={(value) => setCategory(value as FeedbackCategory)} />
                </div>
                <span className="info-writer-detail-label">작성일</span><span className="info-writer-detail-value">{today()}</span>
              </div>
              <div className="info-writer-detail-row info-writer-detail-row--author">
                <span className="info-writer-detail-label">작성자</span><span className="info-writer-detail-value">{user?.name || '나'}</span>
              </div>
            </div>
            <div className="pw-editor-wrap velog-editor-wrap" data-color-mode="light">
              <RichPostEditor value={content} onChange={setContent} disabled={busy} uploadImage={uploadImage} onError={setError} />
              <div className="writer-body-counter" aria-live="polite">
                <span className={`pw-counter${contentOver ? ' pw-counter--over' : ''}`}>{content.length} / {FEEDBACK_LIMITS.content}자</span>
              </div>
            </div>
            <p className="feedback-writer-hint">{categoryOptions.find((option) => option.value === category)?.hint}. 스크린샷은 편집기의 이미지 버튼으로 최대 {FEEDBACK_LIMITS.attachments}장 첨부할 수 있고, 운영진만 볼 수 있어요.</p>
          </fieldset>
          <footer className="velog-writer-footer" aria-live="polite">
            <button type="button" className="ghost-button writer-cancel-button" disabled={busy} onClick={() => navigate(routes.users.feedback)}>취소</button>
            <button type="submit" className="write-post-button velog-publish-button" disabled={!canSubmit}>
              {busy ? '접수 중...' : uploading ? '이미지 올리는 중...' : '접수하기'}
            </button>
          </footer>
        </article>
      </form>
    </section>
  )
}
