import { formatKoreanDate, koreanDateKey } from '@/utils/dateTime'
import axios from 'axios'
import { ChatListSkeleton, ChatMessagesSkeleton } from './ChatSkeleton'
import { ChatOnboarding } from './ChatOnboarding'
import { useChatOnboarding } from './useChatOnboarding'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { chatApi, roomTitle, type ChatRoom, type ChatImage } from '@/api/chat'
import { usersApi, type ActivityMember } from '@/api/users'
import { useAuth } from '@/auth/AuthContext'
import { CharacterAvatar } from '@/components/ui/CharacterAvatar'
import { Icon } from '@/components/ui/Icon'
import { useChat } from '@/chat/ChatContext'
import { ChatImagePicker, GroupImageSettings, PrivateChatImage } from './ChatImages'
import './chat.css'
import './chat-interactions.css'

function RoomAvatar({ room, userId }: { room: ChatRoom; userId: number }) {
  const other = room.members.find(member => member.userId !== userId)
  return room.kind === 'GROUP'
    ? <span className="chat-avatar chat-avatar--group">{room.image ? <PrivateChatImage key={room.image.attachmentId} file={room.image} avatar /> : <Icon name="users-color" size={22} />}</span>
    : <CharacterAvatar className="chat-avatar" name={other?.nickname || other?.name || '회원'} seed={other?.userId || room.id} size="sm" />
}
function RoomPresence({ room, onlineIds }: { room: ChatRoom; onlineIds: number[] }) {
  const panel = useRef<HTMLDetailsElement>(null)
  return <details className="chat-presence" ref={panel}
    onMouseEnter={() => { if (window.matchMedia('(hover: hover)').matches && panel.current) panel.current.open = true }}
    onMouseLeave={() => { if (panel.current && !panel.current.contains(document.activeElement)) panel.current.open = false }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget) && panel.current) panel.current.open = false }}
    onKeyDown={event => { if (event.key === 'Escape' && panel.current) panel.current.open = false }}>
    <summary aria-label="참여자 접속 상태"><span className={`chat-presence-dot${onlineIds.length ? ' is-online' : ''}`} />{room.members.length}명 · {onlineIds.length}명 접속 중</summary>
    <div className="chat-presence-popover"><strong>참여자</strong><ul>{room.members.map(member => <li key={member.userId}><span className={`chat-presence-dot${onlineIds.includes(member.userId) ? ' is-online' : ''}`} /><span>{member.nickname || member.name}{member.userId === room.ownerId ? ' · 방장' : ''}</span><small>{onlineIds.includes(member.userId) ? '접속 중' : '오프라인'}</small></li>)}</ul></div>
  </details>
}
function messageTime(value: string) {
  return formatKoreanDate(value, { hour: 'numeric', minute: '2-digit' })
}
function roomTime(value: string) {
  return koreanDateKey(value) === koreanDateKey(new Date()) ? messageTime(value) : formatKoreanDate(value, { month: 'numeric', day: 'numeric' })
}

function MemberPicker({ room, onClose, onDone }: { room?: ChatRoom; onClose: () => void; onDone: (room: ChatRoom) => void }) {
  const { user } = useAuth()
  const [members, setMembers] = useState<ActivityMember[]>([])
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<number[]>([])
  const [group, setGroup] = useState(Boolean(room))
  const [name, setName] = useState('')
  const [groupImages, setGroupImages] = useState<ChatImage[]>([])
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
    let live = true
    usersApi.getUsers().then(items => { if (live) setMembers(items) }).catch(() => { if (live) setError('회원 목록을 불러오지 못했습니다. 닫은 뒤 다시 시도해 주세요.') }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [])
  const capacity = room ? 100 - room.members.length : group ? 99 : 1
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || uploading || !selected.length || selected.length > capacity) return
    setBusy(true); setError('')
    try {
      const result = room ? await chatApi.invite(room.id, selected) : group ? await chatApi.group(name.trim(), selected, groupImages[0]?.attachmentId) : await chatApi.direct(selected[0])
      onDone(result)
    } catch { setError('요청을 완료하지 못했습니다. 참여 인원과 권한을 확인해 주세요.') }
    finally { setBusy(false) }
  }
  return <dialog ref={dialog} className="chat-dialog" onCancel={onClose} aria-labelledby="chat-picker-title">
    <form onSubmit={submit}>
      <header><h2 id="chat-picker-title">{room ? '멤버 초대' : '새 대화'}</h2><button type="button" onClick={onClose} aria-label="닫기"><Icon name="close" /></button></header>
      {!room && <div className="chat-tabs"><button type="button" aria-pressed={!group} onClick={() => { setGroup(false); setSelected([]) }}>개인 채팅</button><button type="button" aria-pressed={group} onClick={() => { setGroup(true); setSelected([]) }}>그룹 채팅</button></div>}
      {group && !room && <ChatImagePicker files={groupImages} onChange={setGroupImages} onBusy={setUploading} onError={setError} disabled={busy} max={1} label="그룹 이미지 선택" />}
      {group && !room && <label>그룹 이름<input value={name} onChange={e => setName(e.target.value)} maxLength={100} required placeholder="예: 알고리즘 스터디" /></label>}
      <label>회원 검색<input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="이름으로 검색" /></label>
      <div key={group ? 'group' : 'direct'} className="chat-picker-list">
        {loading ? <ChatListSkeleton label="회원을 불러오는 중입니다." count={4} /> : members.filter(member => Number(member.id) !== user?.id && !room?.members.some(m => m.userId === Number(member.id)) && member.name.toLowerCase().includes(query.toLowerCase())).map(member => <label key={member.id}><input type="checkbox" checked={selected.includes(Number(member.id))} disabled={!selected.includes(Number(member.id)) && selected.length >= capacity} onChange={e => setSelected(ids => e.target.checked ? [...ids, Number(member.id)] : ids.filter(id => id !== Number(member.id)))} /><CharacterAvatar name={member.name} seed={member.id} src={member.customization?.profileImageUrl || undefined} size="sm" className="chat-picker-avatar" /><span>{member.name}<small>{member.lab}</small></span></label>)}
        {!loading && members.length === 0 && <p>표시할 회원이 없습니다.</p>}
      </div>
      {error && <p role="alert" className="chat-error">{error}</p>}
      <button className="chat-primary" disabled={busy || uploading || !selected.length || (group && !room && !name.trim())}>{busy ? '처리 중…' : room ? '초대하기' : '대화 시작'}</button>
    </form>
  </dialog>
}

function Conversation({ room }: { room: ChatRoom }) {
  const { user } = useAuth()
  const { store, messages, older, presence, typing } = useChat()
  const roomMessages = messages[room.id]
  // A stable empty list keeps the effects below from re-running on every render of an empty room.
  const items = useMemo(() => roomMessages ?? [], [roomMessages])
  const typists = room.members.filter(member => member.userId !== user!.id && (typing[room.id] || []).includes(member.userId))
  const typingLabel = typists.length > 2 ? `${typists.slice(0, 2).map(member => member.nickname || member.name).join(', ')} 외 ${typists.length - 2}명이 입력 중`
    : `${typists.map(member => member.nickname || member.name).join(', ')} 입력 중`
  useEffect(() => () => store.stopTyping(room.id), [store, room.id])
  const [draft, setDraft] = useState(() => store.composers.get(room.id)?.draft || '')
  const [files, setFiles] = useState<ChatImage[]>(() => store.composers.get(room.id)?.files || [])
  const [uploading, setUploading] = useState(false)
  const [pending, setPending] = useState<{ id: string; content: string; attachmentIds?: number[] } | null>(() => store.composers.get(room.id)?.pending || null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [invite, setInvite] = useState(false)
  const [details, setDetails] = useState(false)
  const menuDialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (details) menuDialog.current?.showModal() }, [details])
  const [leaving, setLeaving] = useState(false)
  const [historyBusy, setHistoryBusy] = useState(false)
  const [awayFromBottom, setAwayFromBottom] = useState(false)
  const [newMessageCount, setNewMessageCount] = useState(0)
  const observedSequence = useRef<number | undefined>(messages[room.id] ? items.at(-1)?.sequence ?? 0 : undefined)
  const viewport = useRef<HTMLDivElement>(null)
  const lastMessage = useRef<HTMLLIElement>(null)
  const composer = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const input = composer.current
    if (!input) return
    const resize = () => {
      input.style.height = 'auto'
      input.style.height = `${Math.min(input.scrollHeight, 140)}px`
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [draft, pending])
  const pinned = useRef(true)
  const scrollingToLatest = useRef(false)
  const scrollToLatest = (animate = false) => {
    pinned.current = true
    setAwayFromBottom(false)
    setNewMessageCount(0)
    const node = viewport.current
    if (!node) return
    const smooth = animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scrollingToLatest.current = smooth
    if (smooth && typeof node.scrollTo === 'function') node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
    else { scrollingToLatest.current = false; node.scrollTop = node.scrollHeight }
  }
  useEffect(() => {
    const node = viewport.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (pinned.current) node.scrollTop = node.scrollHeight
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const initialSequence = useRef<number | undefined>(messages[room.id] ? items.at(-1)?.sequence ?? 0 : undefined)
  useEffect(() => {
    if (initialSequence.current === undefined && messages[room.id]) initialSequence.current = items.at(-1)?.sequence ?? 0
  }, [items, messages, room.id])
  useEffect(() => { store.composers.set(room.id, { draft, pending, files }) }, [store, room.id, draft, pending, files])
  const lastReadMessage = [...items].reverse().find(message => message.senderId === user!.id && room.members.every(member => member.userId === user!.id || member.lastReadSequence >= message.sequence))
  useEffect(() => {
    if (!messages[room.id]) return
    const latest = items.at(-1)?.sequence ?? 0
    if (observedSequence.current !== undefined && !pinned.current) {
      const previous = observedSequence.current
      const count = items.filter(message => message.sequence > previous && message.senderId !== user!.id).length
      if (count) setNewMessageCount(value => value + count)
    }
    observedSequence.current = latest
  }, [items, messages, room.id, user])
  const lastSequence = items.at(-1)?.sequence
  useEffect(() => {
    if (pinned.current && viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight
  }, [lastSequence])
  useEffect(() => {
    const node = lastMessage.current
    if (!node || lastSequence === undefined || lastSequence <= room.lastReadSequence) return
    const mark = () => {
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return
      const box = node.getBoundingClientRect(), container = viewport.current?.getBoundingClientRect()
      if (container && box.bottom <= container.bottom + 1 && box.bottom > container.top && box.top < container.bottom) void store.read(room.id, lastSequence)
    }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) mark() }, { root: viewport.current, threshold: [0, 1] })
    observer.observe(node)
    const scroller = viewport.current
    scroller?.addEventListener('scroll', mark)
    window.addEventListener('focus', mark); document.addEventListener('visibilitychange', mark)
    mark()
    return () => { observer.disconnect(); scroller?.removeEventListener('scroll', mark); window.removeEventListener('focus', mark); document.removeEventListener('visibilitychange', mark) }
  }, [lastSequence, room.id, room.lastReadSequence, store])
  const send = async (event?: FormEvent) => {
    event?.preventDefault()
    if (busy || uploading || (!pending && !draft.trim() && !files.length)) return
    store.stopTyping(room.id)
    const request = pending || { id: crypto.randomUUID(), content: draft, attachmentIds: files.map(file => file.attachmentId) }
    composer.current?.focus({ preventScroll: true })
    setPending(request); setBusy(true); setError('')
    try {
      await chatApi.send(room.id, request.id, request.content, request.attachmentIds || [])
      store.composers.set(room.id, { draft: '', pending: null, files: [] })
      setPending(null); setDraft(''); setFiles([]); pinned.current = true
      await store.refresh()
    } catch (failure) {
      const status = axios.isAxiosError(failure) ? failure.response?.status : undefined
      if (status && [400, 403, 404, 409, 422, 429].includes(status)) {
        setPending(null)
        const data = axios.isAxiosError(failure) ? failure.response?.data : undefined
        const reasons: Record<number, string> = {
          400: '메시지 또는 첨부 이미지가 유효하지 않습니다. 이미지를 다시 첨부해 주세요.',
          403: '메시지 전송 권한이 없습니다. 채팅방 참여 상태를 확인해 주세요.',
          404: '채팅방 또는 첨부 이미지를 찾을 수 없습니다.',
          409: '같은 요청 ID의 메시지가 이미 존재합니다. 대화를 새로고침해 확인해 주세요.',
          422: '메시지 내용을 확인해 주세요.',
          429: '메시지를 너무 빠르게 보냈습니다. 잠시 후 다시 시도해 주세요.',
        }
        const message = typeof data?.message === 'string' && data.message.trim() ? data.message : reasons[status]
        setError(`${message} (HTTP ${status}${typeof data?.errorCode === 'string' ? ` · ${data.errorCode}` : ''})`)
      } else setError('전송을 확인하지 못했습니다. 재시도하면 같은 메시지로 확인합니다.')
    }
    finally { setBusy(false) }
  }
  const loadOlder = async () => {
    if (historyBusy) return
    setHistoryBusy(true)
    const node = viewport.current
    const height = node?.scrollHeight || 0
    await store.older(room.id)
    requestAnimationFrame(() => { if (node) node.scrollTop += node.scrollHeight - height })
    setHistoryBusy(false)
  }
  return <section className="chat-conversation" aria-label="대화">
    <header className="chat-conversation-header">
      <button className="chat-back" aria-label="채팅 목록으로" onClick={() => store.select(null)}><Icon name="chevron-left" /></button>
      {room.kind === 'GROUP' ? <button className="chat-profile-open" aria-label="채팅방 프로필 관리" aria-haspopup="dialog" onClick={() => setDetails(true)}><RoomAvatar room={room} userId={user!.id} /></button> : <RoomAvatar room={room} userId={user!.id} />}
      <div><h2>{room.kind === 'GROUP' ? <button className="chat-title-open" aria-haspopup="dialog" onClick={() => setDetails(true)}>{roomTitle(room, user!.id)}</button> : roomTitle(room, user!.id)}</h2><RoomPresence room={room} onlineIds={presence.filter(member => member.online && room.members.some(m => m.userId === member.userId)).map(member => member.userId)} /></div>
      {room.kind === 'GROUP' && <button aria-label="채팅방 메뉴" aria-controls="chat-room-menu" aria-expanded={details} onClick={() => setDetails(!details)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>}
    </header>
    {details && room.kind === 'GROUP' && <dialog ref={menuDialog} id="chat-room-menu" className="chat-menu-drawer" aria-label="채팅방 메뉴" onClose={() => setDetails(false)} onClick={event => { if (event.target === event.currentTarget) menuDialog.current?.close() }}>
      <div className="chat-menu-content"><header><h2>채팅방 메뉴</h2><button type="button" aria-label="메뉴 닫기" onClick={() => menuDialog.current?.close()}><Icon name="close" /></button></header>
      <h3>{roomTitle(room, user!.id)}</h3><p>참여자 {room.members.length}명</p>
      {room.ownerId === user!.id && <GroupImageSettings room={room} />}
      <ul>{room.members.map(member => <li key={member.userId}><CharacterAvatar name={member.nickname || member.name} seed={member.userId} size="sm" /><span>{member.nickname || member.name}</span>{member.userId === room.ownerId && <small>방장</small>}</li>)}</ul>
      <footer>{room.ownerId === user!.id && <button disabled={room.members.length >= 100} onClick={() => setInvite(true)}>멤버 초대</button>}<button onClick={() => { menuDialog.current?.close(); setLeaving(true) }}>그룹 나가기</button></footer></div>
    </dialog>}
    {leaving && <div className="chat-leave" role="alert"><p>그룹을 나가면 대화를 더 이상 볼 수 없습니다. 나가시겠어요?</p><button disabled={busy} onClick={async () => { setBusy(true); try { await chatApi.leave(room.id); store.select(null); await store.refresh() } catch { setError('그룹을 나가지 못했습니다. 다시 시도해 주세요.') } finally { setBusy(false) } }}>나가기</button><button onClick={() => setLeaving(false)}>취소</button></div>}
    <div className="chat-messages" ref={viewport} onWheel={() => { scrollingToLatest.current = false }} onTouchStart={() => { scrollingToLatest.current = false }} onScroll={() => { const node = viewport.current; if (node) { const atBottom = node.scrollHeight - node.scrollTop - node.clientHeight < 60; if (scrollingToLatest.current && !atBottom) return; scrollingToLatest.current = false; pinned.current = atBottom; setAwayFromBottom(!pinned.current); if (pinned.current) setNewMessageCount(0) } }}>
      {older[room.id] && <button className="chat-history" disabled={historyBusy} onClick={() => void loadOlder()}>{historyBusy ? '불러오는 중…' : '이전 메시지 보기'}</button>}
      {messages[room.id] && !older[room.id] && <div className="chat-start-notice"><Icon name="message-color" size={15} /><span>채팅방이 시작되었습니다.</span></div>}
      {!messages[room.id] ? <ChatMessagesSkeleton label="대화를 불러오는 중입니다." /> : !items.length ? <div className="chat-empty"><Icon name="message-color" size={36} /><p>첫 인사를 건네 보세요.</p></div> : <ol>{items.map((message, index) => {
        const mine = message.senderId === user!.id
        const sender = room.members.find(member => member.userId === message.senderId)
        const unread = room.members.filter(member => member.userId !== message.senderId && member.lastReadSequence < message.sequence).length
        const previous = items[index - 1]
        const showDate = !previous || koreanDateKey(previous.sentAt) !== koreanDateKey(message.sentAt)
        const senderName = sender?.nickname || sender?.name || '이전 참여자'
        return <Fragment key={message.sequence}>
          {showDate && <li className="chat-date"><time dateTime={message.sentAt}>{formatKoreanDate(message.sentAt, { year: 'numeric', month: 'long', day: 'numeric' })} ({formatKoreanDate(message.sentAt, { weekday: 'short' })})</time></li>}
          <li ref={index === items.length - 1 ? lastMessage : undefined} className={`chat-message${mine ? ' is-mine' : ''}${initialSequence.current !== undefined && message.sequence > initialSequence.current ? ' is-new' : ''}`}>
            {!mine && <CharacterAvatar name={senderName} seed={message.senderId} size="sm" className="chat-sender-avatar" />}
            <div className="chat-message-content">
              {!mine && <small className="chat-sender-name">{senderName}</small>}
              <div className="chat-message-line"><div className="chat-bubble">{message.content && <span>{message.content}</span>}{!!message.attachments?.length && <div className="chat-message-images">{message.attachments.map(file => <PrivateChatImage key={file.attachmentId} file={file} onLoad={() => { if (pinned.current) scrollToLatest() }} />)}</div>}</div><div className="chat-message-meta">{mine && (unread > 0 || message.sequence === lastReadMessage?.sequence) && <span aria-label={unread ? `${unread}명 안 읽음` : '모두 읽음'}>{unread || '읽음'}</span>}<time dateTime={message.sentAt}>{messageTime(message.sentAt)}</time></div></div>
            </div>
          </li>
        </Fragment>
      })}</ol>}
    </div>
    {awayFromBottom && <div className="chat-latest-wrap"><button className="chat-latest" type="button" onClick={() => scrollToLatest(true)}><Icon name="chevron-down" size={16} />{newMessageCount ? `새 메시지 ${newMessageCount}개` : '맨 아래로'}</button></div>}
    {error && <p role="alert" className="chat-error">{error}</p>}
    {pending && !busy && <p className="chat-muted">저장 여부가 확인되지 않은 메시지입니다. 다시 전송하여 확인해 주세요.</p>}
    {typists.length > 0 && <div className="chat-typing" role="status" aria-label={typingLabel}>
      <span className="chat-typing-dots" aria-hidden="true"><span /><span /><span /></span>
      <span>{typingLabel}</span>
    </div>}
    <form className="chat-compose" onSubmit={send}><label className="chat-sr-only" htmlFor="chat-message">메시지</label><textarea ref={composer} onFocus={() => scrollToLatest()} id="chat-message" value={pending ? pending.content : draft} readOnly={Boolean(pending)} onBlur={() => store.stopTyping(room.id)} onChange={e => { setDraft(e.target.value); store.setTyping(room.id, Boolean(e.target.value.trim())) }} maxLength={4000} placeholder="메시지를 입력하세요" rows={2} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() } }} /><div className="chat-compose-actions"><ChatImagePicker files={files} onChange={setFiles} onBusy={setUploading} onError={setError} disabled={busy || Boolean(pending)} /><button className="chat-primary chat-send" aria-label={busy ? '전송 중' : pending ? '다시 전송' : '보내기'} title={pending ? '다시 전송' : '보내기'} disabled={busy || uploading || (!pending && !draft.trim() && !files.length)}>{busy ? <span className="chat-send-spinner" aria-hidden="true" /> : <Icon name="send" size={18} />}</button></div></form>
    {invite && <MemberPicker room={room} onClose={() => setInvite(false)} onDone={() => { setInvite(false); void store.refresh() }} />}
  </section>
}

export function ChatPage() {
  const { user } = useAuth()
  const { store, rooms, active, loading, error, status, connectionState } = useChat()
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'ALL' | 'DIRECT' | 'GROUP'>('ALL')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [selectedRooms, setSelectedRooms] = useState<string[]>([])
  const [leaveBusy, setLeaveBusy] = useState(false)
  const [leaveError, setLeaveError] = useState('')
  const leaveSelected = async () => {
    if (leaveBusy || !selectedRooms.length) return
    setLeaveBusy(true); setLeaveError('')
    const failed: string[] = []
    for (const id of selectedRooms) {
      try { await chatApi.leave(id); if (id === active) store.select(null) }
      catch { failed.push(id) }
    }
    setSelectedRooms(failed)
    if (failed.length) setLeaveError('일부 채팅방에서 나가지 못했습니다. 다시 시도해 주세요.')
    else setDeleting(false)
    try { await store.refresh() } catch { setLeaveError('목록을 새로고침하지 못했습니다.') }
    setLeaveBusy(false)
  }
  const onboarding = useChatOnboarding(user!.id)
  useEffect(() => () => store.select(null), [store])
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    // iOS는 키보드가 올라올 때 창을 위로 밀어 올린다. 보이는 영역의 높이와 위치를 함께 따라가
    // 헤더·대화·입력창이 키보드 위에 그대로 붙어 있게 한다.
    const root = document.documentElement
    const sync = () => {
      root.style.setProperty('--chat-viewport-height', `${viewport.height}px`)
      root.style.setProperty('--chat-viewport-top', `${viewport.offsetTop}px`)
    }
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
      root.style.removeProperty('--chat-viewport-height')
      root.style.removeProperty('--chat-viewport-top')
    }
  }, [])
  const room = rooms.find(item => item.id === active)
  const visibleRooms = rooms.filter(item => (filter === 'ALL' || item.kind === filter) && (!unreadOnly || item.unreadCount > 0) && roomTitle(item, user!.id).toLowerCase().includes(query.toLowerCase()))
  return <section className="chat-page" aria-label="코알라톡">
    <ChatOnboarding open={onboarding.open} onClose={onboarding.close} />
    {error && <div className="chat-error" role="alert">{error} <button onClick={() => void store.refresh()}>다시 시도</button></div>}
    <div className={`chat-layout${active ? ' has-active' : ''}${deleting ? ' is-selecting' : ''}`} onKeyDown={event => { if (event.key === 'Escape' && deleting && !leaveBusy) { setDeleting(false); setSelectedRooms([]); setLeaveError('') } }}>
      {deleting && <button type="button" className="chat-selection-backdrop" aria-label="채팅방 선택 닫기" disabled={leaveBusy} onClick={() => { setDeleting(false); setSelectedRooms([]); setLeaveError('') }} />}
      <nav className="chat-rail" aria-label="채팅 메뉴">
        <CharacterAvatar name={user!.name || '나'} seed={user!.id} size="sm" />
        <button aria-label="모든 채팅" aria-pressed={filter !== 'GROUP'} onClick={() => { setFilter('ALL'); setUnreadOnly(false) }}><Icon name="message-color" size={23} /></button>
        <button aria-label="그룹 채팅 목록" aria-pressed={filter === 'GROUP'} onClick={() => setFilter('GROUP')}><Icon name="users-color" size={21} /></button>
      </nav>
      <aside className="chat-sidebar" aria-label="채팅방 목록">
        <header><div className="chat-brand"><img src="/koala-talk-mascot.png" alt="" width="32" height="32" /><h1 className="chat-wordmark" aria-label="Coala Talk"><img src="/coala-talk-wordmark.png" alt="" width="112" height="37" /></h1></div><div className="chat-head-actions"><button className="chat-help" aria-label="코알라톡 사용법" title="사용법" onClick={onboarding.show}><Icon name="help-circle" size={20} /></button><button className="chat-new" aria-label="새 대화" title="새 대화" onClick={() => setCreating(true)}><Icon name="plus" size={20} /></button><button type="button" className="chat-delete" disabled={leaveBusy} aria-label={deleting ? '선택 취소' : '삭제'} title={deleting ? '선택 취소' : '채팅방 선택 삭제'} aria-pressed={deleting} onClick={() => { setDeleting(!deleting); setSelectedRooms([]); setLeaveError('') }}><Icon name="trash-color" size={20} /></button></div></header>
        <label className="chat-search"><Icon name="search" size={16} /><input aria-label="대화 검색" value={query} onChange={e => setQuery(e.target.value)} placeholder="이름, 채팅방 검색" /></label>
        <div className="chat-filters" aria-label="채팅 종류">{([['ALL', '전체'], ['DIRECT', '개인'], ['GROUP', '그룹']] as const).map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
        <label className="chat-unread-filter"><input type="checkbox" checked={unreadOnly} onChange={e => setUnreadOnly(e.target.checked)} />안 읽은 메시지만 보기</label>
        {deleting && <p className="chat-selection-hint">나갈 채팅방을 선택하세요.</p>}
        {leaveError && <p className="chat-error" role="alert">{leaveError}</p>}
        <div key={`${filter}:${unreadOnly}`} className="chat-room-list">
          {loading ? <ChatListSkeleton label="채팅방을 불러오는 중입니다." /> : visibleRooms.map(item => <button className={`chat-room${item.id === active ? ' is-active' : ''}`} key={item.id} role={deleting ? 'checkbox' : undefined} aria-checked={deleting ? selectedRooms.includes(item.id) : undefined} disabled={leaveBusy} onClick={() => deleting ? setSelectedRooms(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id]) : store.select(item.id)} aria-current={item.id === active ? 'true' : undefined}>
            {deleting && <span className="chat-room-check" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="m3 8 3 3 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>}
            <RoomAvatar room={item} userId={user!.id} />
            <span className="chat-room-copy"><strong>{roomTitle(item, user!.id)}{item.kind === 'GROUP' && <em>{item.members.length}</em>}</strong><span>{item.lastMessage?.content || (item.lastMessage?.attachments?.length ? '사진' : '대화를 시작해 보세요')}</span></span>
            <span className="chat-room-meta">{item.lastMessage && <time dateTime={item.lastMessage.sentAt}>{roomTime(item.lastMessage.sentAt)}</time>}{item.unreadCount > 0 && <span className="chat-unread" aria-label={`안 읽은 메시지 ${item.unreadCount}개`}>{item.unreadCount > 99 ? '99+' : item.unreadCount}</span>}</span>
          </button>)}
          {!loading && !visibleRooms.length && <div className="chat-empty"><Icon name="message-color" size={28} /><p>{rooms.length ? '검색 결과가 없습니다.' : '아직 대화가 없습니다.'}</p><small>{rooms.length ? '다른 이름이나 채팅 종류로 찾아보세요.' : '상단의 + 버튼으로 대화를 시작하세요.'}</small></div>}
        </div>
        {deleting && <div className="chat-selection-actions"><button className="chat-primary" disabled={leaveBusy || !selectedRooms.length} onClick={() => void leaveSelected()}>{leaveBusy ? '나가는 중…' : `선택한 방 나가기 (${selectedRooms.length})`}</button></div>}
        <footer className="chat-sidebar-footer"><span className={`chat-connection is-${connectionState}`} role="status" title={status}><span className="chat-status-dot" aria-hidden="true" />{connectionState === 'live' ? 'Live' : connectionState === 'error' ? '연결 오류' : connectionState === 'unstable' ? '연결 불안정' : '연결 중'}</span></footer>
      </aside>
      {room ? <Conversation key={room.id} room={room} /> : active ? <section className="chat-conversation chat-conversation--loading"><div className="chat-messages"><ChatMessagesSkeleton label="대화를 불러오는 중입니다." /></div><button type="button" className="chat-history" onClick={() => store.select(null)}>목록으로 돌아가기</button></section> : <section className="chat-welcome"><img className="chat-mascot" src="/koala-talk-mascot.png" alt="주황색 말풍선을 안고 있는 코알라" width="180" height="180" /><h2>코알라톡에서 이야기를 나눠요</h2><p>채팅을 선택하거나 새로운 대화를 시작하세요.</p><button className="chat-primary" onClick={() => setCreating(true)}><Icon name="plus" size={15} /> 새 대화</button></section>}
    </div>
    {creating && <MemberPicker onClose={() => setCreating(false)} onDone={newRoom => { setCreating(false); store.select(newRoom.id); void store.refresh() }} />}
  </section>
}
