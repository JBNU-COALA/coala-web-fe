import { useEffect, useState } from 'react'
import client from '../../shared/api/client'
import type { AttachmentUploadResponse } from '../../shared/api/attachments'
import { Icon } from '../../shared/ui/Icon'

type FeedbackAttachmentProps = {
  file: AttachmentUploadResponse
  /** 썸네일 크기로 작게 보여줄지 */
  compact?: boolean
}

type LoadState = { url: string } | { error: 'forbidden' | 'failed' } | null

function isForbidden(cause: unknown): boolean {
  const status = (cause as { response?: { status?: number } })?.response?.status
  return status === 401 || status === 403 || status === 404
}

/**
 * 접수 첨부는 비공개라 일반 <img src>/<a href>로는 인증 헤더가 붙지 않는다.
 * 인증된 client로 blob을 받아 임시 객체 URL로 보여주고, 화면에서 사라지면 즉시 해제한다.
 */
export function FeedbackAttachment({ file, compact = false }: FeedbackAttachmentProps) {
  const [state, setState] = useState<LoadState>(null)
  const isImage = file.contentType.startsWith('image/')

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl = ''
    client.get<Blob>(`/api/attachments/${file.attachmentId}/download`, { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(data)
        setState({ url: objectUrl })
      })
      .catch((cause) => { if (!controller.signal.aborted) setState({ error: isForbidden(cause) ? 'forbidden' : 'failed' }) })
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [file.attachmentId])

  const className = `feedback-attachment${compact ? ' is-compact' : ''}`
  if (state && 'error' in state) {
    return <span className={`${className} is-error`}><Icon name="file-color" size={14} />{state.error === 'forbidden' ? '볼 수 없는 파일' : '불러오지 못한 파일'}</span>
  }
  if (!state) return <span className={`${className} is-loading`} role="status" aria-label={`${file.originalName} 불러오는 중`} />
  if (isImage) {
    return compact
      ? <img className={className} src={state.url} alt={file.originalName} />
      : <a className={className} href={state.url} target="_blank" rel="noreferrer"><img src={state.url} alt={file.originalName} /></a>
  }
  return <a className={`${className} is-file`} href={state.url} download={file.originalName}><Icon name="file-color" size={14} />{file.originalName}</a>
}
