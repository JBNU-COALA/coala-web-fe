import axios from 'axios'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { chatApi, roomTitle, type ChatRoom } from '../../shared/api/chat'
import { usersApi, type ActivityMember } from '../../shared/api/users'
import { useAuth } from '../../shared/auth/AuthContext'
import { Icon } from '../../shared/ui/Icon'
import { useChat } from './ChatContext'
import './chat.css'

function MemberPicker({ room, onClose, onDone }: { room?: ChatRoom; onClose: () => void; onDone: (room: ChatRoom) => void }) {
  const { user } = useAuth()
  const [members, setMembers] = useState<ActivityMember[]>([])
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<number[]>([])
  const [group, setGroup] = useState(Boolean(room))
  const [name, setName] = useState('')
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
    if (busy || !selected.length || selected.length > capacity) return
    setBusy(true); setError('')
    try {
      const result = room ? await chatApi.invite(room.id, selected) : group ? await chatApi.group(name.trim(), selected) : await chatApi.direct(selected[0])
      onDone(result)
    } catch { setError('요청을 완료하지 못했습니다. 참여 인원과 권한을 확인해 주세요.') }
    finally { setBusy(false) }
  }
  return <dialog ref={dialog} className="chat-dialog" onCancel={onClose} aria-labelledby="chat-picker-title">
    <form onSubmit={submit}>
      <header><h2 id="chat-picker-title">{room ? '멤버 초대' : '새 대화'}</h2><button type="button" onClick={onClose} aria-label="닫기"><Icon name="close" /></button></header>
      {!room && <div className="chat-tabs"><button type="button" aria-pressed={!group} onClick={() => { setGroup(false); setSelected([]) }}>개인 채팅</button><button type="button" aria-pressed={group} onClick={() => { setGroup(true); setSelected([]) }}>그룹 채팅</button></div>}
      {group && !room && <label>그룹 이름<input value={name} onChange={e => setName(e.target.value)} maxLength={100} required placeholder="예: 알고리즘 스터디" /></label>}
      <label>회원 검색<input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="이름으로 검색" /></label>
      <p className="chat-muted">{selected.length}명 선택 · {group ? `최대 ${capacity}명 추가 가능` : '대화할 회원을 선택하세요'}</p>
      <div className="chat-picker-list">
        {loading ? <p role="status">회원을 불러오는 중…</p> : members.filter(member => Number(member.id) !== user?.id && !room?.members.some(m => m.userId === Number(member.id)) && member.name.toLowerCase().includes(query.toLowerCase())).map(member => <label key={member.id}><input type="checkbox" checked={selected.includes(Number(member.id))} disabled={!selected.includes(Number(member.id)) && selected.length >= capacity} onChange={e => setSelected(ids => e.target.checked ? [...ids, Number(member.id)] : ids.filter(id => id !== Number(member.id)))} /><span>{member.name}<small>{member.lab}</small></span></label>)}
        {!loading && members.length === 0 && <p>표시할 회원이 없습니다.</p>}
      </div>
      {error && <p role="alert" className="chat-error">{error}</p>}
      <button className="chat-primary" disabled={busy || !selected.length || (group && !room && !name.trim())}>{busy ? '처리 중…' : room ? '초대하기' : '대화 시작'}</button>
    </form>
  </dialog>
}

function Conversation({ room }: { room: ChatRoom }) {
  const { user } = useAuth()
  const { store, messages, older, presence } = useChat()
  const items = messages[room.id] || []
  const [draft, setDraft] = useState(() => store.composers.get(room.id)?.draft || '')
  const [pending, setPending] = useState<{ id: string; content: string } | null>(() => store.composers.get(room.id)?.pending || null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [invite, setInvite] = useState(false)
  const [details, setDetails] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [historyBusy, setHistoryBusy] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  const lastMessage = useRef<HTMLLIElement>(null)
  const pinned = useRef(true)
  useEffect(() => { store.composers.set(room.id, { draft, pending }) }, [store, room.id, draft, pending])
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
    if (busy || (!pending && !draft.trim())) return
    const request = pending || { id: crypto.randomUUID(), content: draft }
    setPending(request); setBusy(true); setError('')
    try {
      await chatApi.send(room.id, request.id, request.content)
      setPending(null); setDraft(''); pinned.current = true
      await store.refresh()
    } catch (failure) {
      const status = axios.isAxiosError(failure) ? failure.response?.status : undefined
      if (status && [400, 403, 404, 409, 422, 429].includes(status)) {
        setPending(null)
        setError(status === 409 ? '같은 요청 ID의 메시지가 이미 존재합니다. 대화를 새로고침해 확인해 주세요.' : '전송이 거절되었습니다. 내용과 참여 권한을 확인하거나 잠시 후 다시 시도해 주세요.')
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
    <header className="chat-conversation-header"><button className="chat-back" aria-label="채팅 목록으로" onClick={() => store.select(null)}><Icon name="chevron-left" /></button><div><h2>{roomTitle(room, user!.id)}</h2><small>{room.members.length}명 · {presence.filter(member => member.online).length}명 접속 중</small></div><button aria-label="참여자 보기" aria-expanded={details} onClick={() => setDetails(!details)}><Icon name="users" /></button></header>
    {details && <div className="chat-members"><ul>{room.members.map(member => <li key={member.userId}><span className={presence.some(p => p.userId === member.userId && p.online) ? 'chat-online' : ''}>●</span> {member.nickname || member.name}{member.userId === room.ownerId ? ' · 방장' : ''}<small>읽음 {member.lastReadSequence}</small></li>)}</ul>{room.kind === 'GROUP' && <div>{room.ownerId === user!.id && <button disabled={room.members.length >= 100} onClick={() => setInvite(true)}>멤버 초대</button>}<button onClick={() => setLeaving(true)}>그룹 나가기</button></div>}</div>}
    {leaving && <div className="chat-leave" role="alert"><p>그룹을 나가면 대화를 더 이상 볼 수 없습니다. 나가시겠어요?</p><button disabled={busy} onClick={async () => { setBusy(true); try { await chatApi.leave(room.id); store.select(null); await store.refresh() } catch { setError('그룹을 나가지 못했습니다. 다시 시도해 주세요.') } finally { setBusy(false) } }}>나가기</button><button onClick={() => setLeaving(false)}>취소</button></div>}
    <div className="chat-messages" ref={viewport} onScroll={() => { const node = viewport.current; if (node) pinned.current = node.scrollHeight - node.scrollTop - node.clientHeight < 60 }}>
      {older[room.id] && <button className="chat-history" disabled={historyBusy} onClick={() => void loadOlder()}>{historyBusy ? '불러오는 중…' : '이전 메시지 보기'}</button>}
      {!messages[room.id] ? <p className="chat-empty">대화를 불러오는 중…</p> : !items.length ? <div className="chat-empty"><Icon name="message" size={36} /><p>첫 인사를 건네 보세요.</p></div> : <ol>{items.map((message, index) => {
        const mine = message.senderId === user!.id
        const sender = room.members.find(member => member.userId === message.senderId)
        const unread = room.members.filter(member => member.userId !== message.senderId && member.lastReadSequence < message.sequence).length
        return <li key={message.sequence} ref={index === items.length - 1 ? lastMessage : undefined} className={mine ? 'is-mine' : ''}>{!mine && <small>{sender?.nickname || sender?.name || '이전 참여자'}</small>}<div className="chat-bubble">{message.content}</div><div className="chat-message-meta"><time dateTime={message.sentAt}>{new Date(message.sentAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>{mine && <span>{unread ? `${unread}명 안 읽음` : '모두 읽음'}</span>}</div></li>
      })}</ol>}
    </div>
    {error && <p role="alert" className="chat-error">{error}</p>}
    {pending && !busy && <p className="chat-muted">저장 여부가 확인되지 않은 메시지입니다. 다시 전송하여 확인해 주세요.</p>}
    <form className="chat-compose" onSubmit={send}><label className="chat-sr-only" htmlFor="chat-message">메시지</label><textarea id="chat-message" value={pending ? pending.content : draft} disabled={Boolean(pending)} onChange={e => setDraft(e.target.value)} maxLength={4000} placeholder="메시지를 입력하세요" rows={2} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() } }} /><div><small>{(pending?.content || draft).length}/4,000 · Shift+Enter 줄바꿈</small><button className="chat-primary" disabled={busy || (!pending && !draft.trim())}>{busy ? '전송 중…' : pending ? '다시 전송' : '보내기'}</button></div></form>
    {invite && <MemberPicker room={room} onClose={() => setInvite(false)} onDone={() => { setInvite(false); void store.refresh() }} />}
  </section>
}

export function ChatPage() {
  const { user } = useAuth()
  const { store, rooms, active, loading, error, status } = useChat()
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState('')
  useEffect(() => () => store.select(null), [store])
  const room = rooms.find(item => item.id === active)
  return <main className="chat-page"><header className="chat-page-heading"><div><p>COALA COMMUNITY</p><h1>채팅</h1><span>함께하는 사람들과 대화를 이어가세요.</span></div><span className="chat-connection" role="status">{status}</span></header>
    {error && <div className="chat-error" role="alert">{error} <button onClick={() => void store.refresh()}>다시 시도</button></div>}
    <div className={`chat-layout${active ? ' has-active' : ''}`}><aside className="chat-sidebar" aria-label="채팅방 목록"><header><h2>대화 <span>{rooms.length}</span></h2><button className="chat-primary" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> 새 대화</button></header><label className="chat-search"><Icon name="search" size={18} /><input aria-label="대화 검색" value={query} onChange={e => setQuery(e.target.value)} placeholder="대화 검색" /></label><div className="chat-room-list">{loading ? <p className="chat-empty">채팅방을 불러오는 중…</p> : rooms.filter(item => roomTitle(item, user!.id).toLowerCase().includes(query.toLowerCase())).map(item => <button className={`chat-room${item.id === active ? ' is-active' : ''}`} key={item.id} onClick={() => store.select(item.id)} aria-current={item.id === active ? 'true' : undefined}><span className="chat-avatar"><Icon name={item.kind === 'GROUP' ? 'users' : 'user'} size={22} /></span><span className="chat-room-copy"><strong>{roomTitle(item, user!.id)}</strong><span>{item.lastMessage?.content || '대화를 시작해 보세요'}</span></span>{item.unreadCount > 0 && <span className="chat-unread" aria-label={`안 읽은 메시지 ${item.unreadCount}개`}>{item.unreadCount > 99 ? '99+' : item.unreadCount}</span>}</button>)}{!loading && !rooms.length && <div className="chat-empty"><p>아직 대화가 없습니다.</p><small>새 대화를 시작해 보세요.</small></div>}</div></aside>
    {room ? <Conversation key={room.id} room={room} /> : <section className="chat-welcome"><Icon name="message" size={48} /><h2>대화가 시작되는 공간</h2><p>개인 메시지부터 스터디 그룹까지,<br />함께 나누고 싶은 이야기를 보내세요.</p><button className="chat-primary" onClick={() => setCreating(true)}>새 대화 시작</button><small>그룹 채팅은 최대 100명까지 함께할 수 있어요.</small></section>}</div>
    {creating && <MemberPicker onClose={() => setCreating(false)} onDone={newRoom => { setCreating(false); store.select(newRoom.id); void store.refresh() }} />}
  </main>
}
