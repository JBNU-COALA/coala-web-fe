import { useEffect, useRef, useState } from 'react'
import { chatApi, type ChatImage, type ChatRoom } from '@/api/chat'
import { useAuth } from '@/auth/AuthContext'
import { Icon } from '@/components/ui/Icon'
import { useChat } from '@/chat/ChatContext'

export function PrivateChatImage({ file, avatar = false, onLoad }: { file: ChatImage; avatar?: boolean; onLoad?: () => void }) {
  const { user } = useAuth()
  const [state, setState] = useState<{ id: number; userId: number | undefined; url?: string; error?: boolean } | null>(null)
  useEffect(() => {
    const controller = new AbortController(); let url = ''
    setState(null)
    chatApi.imageBlob(file.attachmentId, controller.signal).then(blob => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(blob); setState({ id: file.attachmentId, userId: user?.id, url })
    }).catch(() => { if (!controller.signal.aborted) setState({ id: file.attachmentId, userId: user?.id, error: true }) })
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url) }
  }, [file.attachmentId, user?.id])
  const current = state?.id === file.attachmentId && state.userId === user?.id ? state : null
  if (!current?.url) return <span className={`chat-private-image-placeholder${avatar ? ' is-avatar' : ''}`} role="status">{current?.error ? '이미지 접근 불가' : '이미지 로딩 중'}</span>
  const image = <img src={current.url} alt={avatar ? '그룹 이미지' : file.originalName} onLoad={onLoad} />
  return avatar ? image : <a className="chat-private-image" href={current.url} target="_blank" rel="noreferrer" aria-label={`${file.originalName} 크게 보기`}>{image}</a>
}

export function ChatImagePicker({ files, onChange, onBusy, onError, disabled = false, max = 5, label = '이미지 첨부' }: {
  files: ChatImage[]; onChange: (files: ChatImage[]) => void; onBusy: (busy: boolean) => void; onError: (error: string) => void;
  disabled?: boolean; max?: number; label?: string;
}) {
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const inFlight = useRef(false)
  const busyCallback = useRef(onBusy)
  busyCallback.current = onBusy
  useEffect(() => () => { controller.current?.abort(); busyCallback.current(false) }, [])
  async function upload(selected: File[]) {
    if (inFlight.current || !selected.length) return
    if (selected.length + files.length > max) { onError(`이미지는 최대 ${max}개까지 첨부할 수 있습니다.`); return }
    if (selected.some(file => !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 10 * 1024 * 1024)) {
      onError('PNG, JPEG, WebP, GIF 파일을 각 10MB 이하로 선택해주세요.'); return
    }
    const request = new AbortController(); controller.current = request
    inFlight.current = true; setUploading(true); onBusy(true); onError('')
    const added = [...files]
    try {
      for (const file of selected) {
        const uploaded = await chatApi.uploadImage(file, request.signal)
        if (request.signal.aborted) return
        added.push(uploaded); onChange([...added])
      }
    } catch { if (!request.signal.aborted) onError('이미지를 업로드하지 못했습니다. 파일 크기와 연결 상태를 확인해주세요.') }
    finally { inFlight.current = false; if (!request.signal.aborted) { setUploading(false); onBusy(false) } }
  }
  return <div className={`chat-image-picker${max === 1 ? ' chat-image-picker--group' : ''}`}>
    <input ref={input} hidden aria-label={label} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple={max > 1} disabled={disabled || uploading || files.length >= max} onChange={e => { void upload(Array.from(e.target.files || [])); e.target.value = '' }} />
    {!!files.length && <ul className="chat-image-previews">{files.map(file => <li key={file.attachmentId}><PrivateChatImage file={file} /><button type="button" disabled={disabled || uploading} aria-label={`${file.originalName} 첨부 취소`} onClick={() => onChange(files.filter(f => f.attachmentId !== file.attachmentId))}><Icon name="close" size={12} /></button></li>)}</ul>}
    <button type="button" className="chat-image-add" aria-label={uploading ? '이미지 업로드 중' : `${label} 버튼`} title={uploading ? '이미지 업로드 중' : label} disabled={disabled || uploading || files.length >= max} onClick={() => input.current?.click()}>
      {uploading ? <span className="chat-send-spinner" aria-hidden="true" /> : <Icon name={max === 1 ? 'plus' : 'image-color'} size={18} />}
      {max === 1 && <span>{uploading ? '업로드 중…' : '이미지 추가'}</span>}
    </button>
  </div>
}

export function GroupImageSettings({ room }: { room: ChatRoom }) {
  const { store } = useChat()
  const [files, setFiles] = useState<ChatImage[]>([])
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function change(id: number | null) {
    if (busy || uploading) return
    setBusy(true); setError('')
    try { await chatApi.roomImage(room.id, id); setFiles([]); await store.refresh() }
    catch { setError('그룹 이미지를 변경하지 못했습니다. 방장 권한과 연결 상태를 확인해주세요.') }
    finally { setBusy(false) }
  }
  return <div className="chat-group-image-settings">
    <ChatImagePicker files={files} onChange={setFiles} onBusy={setUploading} onError={setError} disabled={busy} max={1} label="그룹 이미지 선택" />
    <button type="button" disabled={!files.length || uploading || busy} onClick={() => void change(files[0].attachmentId)}>그룹 이미지 적용</button>
    {room.image && <button type="button" disabled={uploading || busy} onClick={() => void change(null)}>그룹 이미지 제거</button>}
    {error && <p role="alert">{error}</p>}
  </div>
}
