import { useRef, useState, type FormEvent } from 'react'
import { FEEDBACK_LIMITS, feedbackApi, type FeedbackCategory, type FeedbackDetail } from '../../shared/api/feedback'
import type { AttachmentUploadResponse } from '../../shared/api/attachments'
import { mutationError } from '../../shared/api/mutationError'
import { Icon } from '../../shared/ui/Icon'
import { categoryOptions, contentPlaceholder } from './feedbackModel'
import { FeedbackAttachment } from './FeedbackAttachment'

type FeedbackFormProps = { onCreated: (created: FeedbackDetail) => void }

/** 새 불편·개선 접수 폼. 실패해도 작성 내용은 그대로 둔다. */
export function FeedbackForm({ onCreated }: FeedbackFormProps) {
  const [category, setCategory] = useState<FeedbackCategory>('BUG')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [files, setFiles] = useState<AttachmentUploadResponse[]>([])
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const canSubmit = !busy && !uploading && title.trim().length > 0 && content.trim().length > 0

  const attach = async (list: FileList | null) => {
    if (!list?.length) return
    const room = FEEDBACK_LIMITS.attachments - files.length
    const picked = Array.from(list).slice(0, room)
    if (!picked.length) return
    setUploading(true); setError(null)
    try {
      const uploaded = await Promise.all(picked.map((file) => feedbackApi.upload(file)))
      setFiles((current) => [...current, ...uploaded])
    } catch (cause) {
      setError(mutationError(cause, '파일을 첨부하지 못했어요. 잠시 후 다시 시도해 주세요.'))
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!canSubmit) return
    setBusy(true); setError(null); setDone(false)
    try {
      const created = await feedbackApi.create({ category, title: title.trim(), content: content.trim(), attachmentIds: files.map((file) => file.attachmentId) })
      setTitle(''); setContent(''); setFiles([]); setDone(true)
      onCreated(created)
    } catch (cause) {
      setError(mutationError(cause, '접수하지 못했어요. 작성한 내용은 그대로 있으니 다시 시도해 주세요.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="feedback-form" onSubmit={submit}>
      <fieldset className="feedback-categories">
        <legend>어떤 내용인가요?</legend>
        {categoryOptions.map((option) => (
          <label key={option.value} className={`feedback-category${category === option.value ? ' is-active' : ''}`}>
            <input type="radio" name="feedback-category" value={option.value} checked={category === option.value}
              onChange={() => setCategory(option.value)} />
            <span className="feedback-category-emoji" aria-hidden="true">{option.emoji}</span>
            <span className="feedback-category-copy"><strong>{option.label}</strong><small>{option.hint}</small></span>
          </label>
        ))}
      </fieldset>

      <label className="feedback-field">
        <span className="feedback-label">제목<em>{title.length}/{FEEDBACK_LIMITS.title}</em></span>
        <input className="feedback-input" aria-label="제목" value={title} maxLength={FEEDBACK_LIMITS.title} placeholder="한 줄로 요약해 주세요"
          onChange={(event) => { setTitle(event.target.value); setDone(false) }} />
      </label>

      <label className="feedback-field">
        <span className="feedback-label">내용<em>{content.length}/{FEEDBACK_LIMITS.content}</em></span>
        <textarea aria-label="내용" value={content} rows={7} maxLength={FEEDBACK_LIMITS.content} placeholder={contentPlaceholder[category]}
          onChange={(event) => { setContent(event.target.value); setDone(false) }} />
      </label>

      <div className="feedback-attachments">
        {files.map((file) => (
          <span key={file.attachmentId} className="feedback-file">
            <FeedbackAttachment file={file} compact />
            <span>{file.originalName}</span>
            <button type="button" aria-label={`${file.originalName} 첨부 취소`}
              onClick={() => setFiles((current) => current.filter((item) => item.attachmentId !== file.attachmentId))}>×</button>
          </span>
        ))}
        {files.length < FEEDBACK_LIMITS.attachments && (
          <label className={`feedback-attach${uploading ? ' is-busy' : ''}`}>
            <input ref={fileInput} type="file" multiple accept="image/*,.pdf,.txt,.log" disabled={uploading}
              onChange={(event) => void attach(event.target.files)} />
            <Icon name="plus" size={14} />{uploading ? '첨부 중…' : `스크린샷 첨부 (${files.length}/${FEEDBACK_LIMITS.attachments})`}
          </label>
        )}
      </div>

      {error && <p className="feedback-error" role="alert">{error}</p>}
      {done && <p className="feedback-done" role="status">접수되었어요. 처리 상황은 아래에서 확인할 수 있어요.</p>}

      <div className="feedback-actions">
        <span>운영진이 확인한 뒤 답변을 남겨 드려요.</span>
        <button type="submit" className="feedback-submit" disabled={!canSubmit}>{busy ? '접수 중…' : '접수하기'}</button>
      </div>
    </form>
  )
}
