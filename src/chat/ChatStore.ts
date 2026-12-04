import axios from 'axios'
import { chatApi, mergeMessages, type ChatImage, type ChatMessage, type ChatPresence, type ChatRoom } from '@/api/chat'
import { apiBaseUrl, refreshAuthToken } from '@/api/client'
import { AUTH_SESSION_EVENT, getAccessToken, getRefreshToken } from '@/auth/tokenStorage'

export type ChatConnectionState = 'connecting' | 'live' | 'unstable' | 'error'
export type ChatState = { typing: Record<string, number[]>; rooms: ChatRoom[]; messages: Record<string, ChatMessage[]>; older: Record<string, boolean>; presence: ChatPresence[]; active: string | null; status: string; connectionState: ChatConnectionState; error: string; loading: boolean }
export class ChatStore {
  readonly composers = new Map<string, { draft: string; files?: ChatImage[]; pending: { id: string; content: string; attachmentIds?: number[] } | null }>()
  private state: ChatState = { typing: {}, rooms: [], messages: {}, older: {}, presence: [], active: null, status: '연결 중', connectionState: 'connecting', error: '', loading: true }
  private listeners = new Set<() => void>()
  private cursors = new Map<string, number>()
  private queue: Promise<unknown> = Promise.resolve()
  private stopped = false
  private socket?: WebSocket
  private socketReady = false
  private lastHeartbeat = 0
  private syncFailed = false
  private retry?: ReturnType<typeof setTimeout>
  private attempts = 0
  private token: string | null = null
  private selfId?: number
  private typingRoom: string | null = null
  private lastTypingSent = 0
  private typingIdle?: ReturnType<typeof setTimeout>
  private typingSessions = new Map<string, { roomId: string; userId: number; sequence: number; expires: number; forget: number }>()
  setTyping = (roomId: string, active: boolean) => {
    if (!active) { this.stopTyping(roomId); return }
    if (this.stopped || !this.socketReady || this.socket?.readyState !== WebSocket.OPEN || this.state.active !== roomId) return
    if (this.typingRoom && this.typingRoom !== roomId) this.stopTyping(this.typingRoom)
    clearTimeout(this.typingIdle)
    this.typingIdle = setTimeout(() => this.stopTyping(roomId), 2500)
    if (this.typingRoom === roomId && Date.now() - this.lastTypingSent < 2000) return
    try {
      this.socket.send(JSON.stringify({ type: 'typing', roomId, typing: true }))
      this.typingRoom = roomId
      this.lastTypingSent = Date.now()
    } catch { /* Ephemeral hints must never interrupt composing. */ }
  }
  stopTyping = (roomId: string) => {
    if (this.typingRoom !== roomId) return
    clearTimeout(this.typingIdle)
    this.typingRoom = null
    try {
      if (this.socketReady && this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ type: 'typing', roomId, typing: false }))
    } catch { /* Remote TTL clears a dropped stop. */ }
  }
  private receiveTyping(data: Record<string, unknown>) {
    const { roomId, userId, connectionId, sequence, typing } = data
    if (typeof roomId !== 'string' || typeof userId !== 'number' || !Number.isSafeInteger(userId)
      || typeof connectionId !== 'string' || !connectionId || connectionId.length > 64
      || typeof sequence !== 'number' || !Number.isSafeInteger(sequence) || sequence < 1
      || typeof typing !== 'boolean' || userId === this.selfId) return
    const room = this.state.rooms.find(room => room.id === roomId)
    if (!room?.members.some(member => member.userId === userId)) return
    const key = `${roomId}:${connectionId}`, previous = this.typingSessions.get(key)
    if (previous && sequence <= previous.sequence) return
    this.typingSessions.set(key, { roomId, userId, sequence, expires: typing ? Date.now() + 5000 : 0, forget: Date.now() + 30_000 })
    this.updateTypingState()
  }
  private updateTypingState = () => {
    const next: Record<string, number[]> = {}
    for (const [key, entry] of this.typingSessions) {
      const room = this.state.rooms.find(room => room.id === entry.roomId)
      if (entry.forget <= Date.now() || !room?.members.some(member => member.userId === entry.userId)) {
        this.typingSessions.delete(key); continue
      }
      if (entry.expires > Date.now()) {
        const users = next[entry.roomId] ||= []
        if (!users.includes(entry.userId)) users.push(entry.userId)
      }
    }
    Object.values(next).forEach(users => users.sort((a, b) => a - b))
    if (JSON.stringify(next) !== JSON.stringify(this.state.typing)) this.patch({ typing: next })
  }
  private clearTyping = () => {
    if (this.typingRoom) this.stopTyping(this.typingRoom)
    this.typingSessions.clear()
    this.patch({ typing: {} })
  }

  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  snapshot = () => this.state
  private patch(next: Partial<ChatState>) { if (this.stopped) return; this.state = { ...this.state, ...next }; this.listeners.forEach(fn => fn()) }
  private serial(task: () => Promise<void>) {
    const result = this.queue.then(async () => { if (!this.stopped) await task() })
    this.queue = result.catch(() => {})
    return result
  }
  private handleError(error: unknown, roomId?: string) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    // A room access change does not mean that the live connection failed.
    if (!status || status >= 500 || status === 401) {
      this.syncFailed = true
      this.patch({ connectionState: status ? 'error' : 'unstable', status: status ? '서버 동기화 오류' : '서버 연결 불안정' })
    }
    if (axios.isAxiosError(error) && [403, 404].includes(error.response?.status ?? 0) && roomId) {
      const id = roomId
      this.cursors.delete(id)
      this.composers.delete(id)
      const messages = { ...this.state.messages }; delete messages[id]
      this.patch({ active: this.state.active === id ? null : this.state.active, messages, presence: [], rooms: this.state.rooms.filter(room => room.id !== id) })
    }
    this.patch({ error: '채팅을 불러오지 못했습니다. 권한 또는 네트워크를 확인하고 다시 시도해 주세요.', loading: false })
  }
  refresh = () => this.serial(async () => {
    const rooms = new Map<string, ChatRoom>()
    let page = 0
    let hasNext = true
    while (hasNext && !this.stopped) {
      const response = await chatApi.rooms(page++)
      response.items.forEach(room => { if (!rooms.has(room.id)) rooms.set(room.id, room) })
      hasNext = response.hasNext
    }
    const messages = { ...this.state.messages }
    for (const id of Object.keys(messages)) {
      if (!rooms.has(id)) { delete messages[id]; this.cursors.delete(id); this.composers.delete(id) }
    }
    this.patch({ rooms: [...rooms.values()], messages, loading: false })
    if (this.state.active) await this.syncRoom(this.state.active)
    this.syncFailed = false
    this.patch({ error: '', ...(this.socketReady && Date.now() - this.lastHeartbeat <= 35_000 ? { connectionState: 'live' as const, status: '실시간 연결됨' } : {}) })
  }).catch(error => this.handleError(error))
  select = (id: string | null) => {
    if (this.typingRoom && this.typingRoom !== id) this.stopTyping(this.typingRoom)
    this.patch({ active: id, presence: [], error: '' })
    if (id) void this.serial(() => this.syncRoom(id)).catch(error => this.handleError(error))
  }
  private async syncRoom(id: string) {
    try { await this.syncRoomData(id) }
    catch (error) { this.handleError(error, id); throw error }
  }
  private async syncRoomData(id: string) {
    const room = await chatApi.room(id)
    // Re-invitation changes visibility even when the room ID is unchanged.
    const first = this.state.messages[id]?.[0]
    if (first) {
      const boundary = await chatApi.history(id, { before: first.sequence + 1 })
      if (!boundary.items.some(message => message.sequence === first.sequence)) {
        this.cursors.delete(id)
        this.patch({ messages: { ...this.state.messages, [id]: [] } })
      }
    }
    const cursor = this.cursors.get(id)
    let after = cursor
    let more = true
    while (more && !this.stopped) {
      const result = await chatApi.history(id, after === undefined ? {} : { after })
      this.patch({ messages: { ...this.state.messages, [id]: mergeMessages(this.state.messages[id] || [], result.items) },
        ...(after === undefined ? { older: { ...this.state.older, [id]: result.hasMore } } : {}) })
      const last = result.items.at(-1)?.sequence
      if (last !== undefined) this.cursors.set(id, last)
      else if (after === undefined) this.cursors.set(id, room.lastSequence)
      more = after !== undefined && result.hasMore && last !== undefined && last > after
      after = last
    }
    this.patch({ rooms: this.state.rooms.some(item => item.id === id) ? this.state.rooms.map(item => item.id === id ? room : item) : [room, ...this.state.rooms] })
    const presence = await chatApi.presence(id)
    if (this.state.active === id) this.patch({ presence })
  }
  older = (id: string) => this.serial(async () => {
    const first = this.state.messages[id]?.[0]?.sequence
    if (first === undefined) return
    const result = await chatApi.history(id, { before: first })
    this.patch({ messages: { ...this.state.messages, [id]: mergeMessages(this.state.messages[id], result.items) }, older: { ...this.state.older, [id]: result.hasMore } })
  }).catch(error => this.handleError(error))
  read = (id: string, sequence: number) => this.serial(async () => {
    const room = this.state.rooms.find(item => item.id === id)
    if (!room || sequence <= room.lastReadSequence) return
    await chatApi.read(id, sequence)
    await this.syncRoom(id)
  }).catch(error => this.handleError(error))
  private connect = () => {
    if (this.stopped || !getAccessToken() || typeof WebSocket === 'undefined') return
    clearTimeout(this.retry)
    this.socketReady = false
    if (this.state.connectionState === 'live') this.patch({ connectionState: 'connecting', status: '연결 확인 중' })
    this.clearTyping()
    this.token = getAccessToken()
    const url = new URL(`${apiBaseUrl}/api/chat/ws`, window.location.origin)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(url)
    this.socket = socket
    let lastPong = Date.now()
    let ready = false
    const deadline = setTimeout(() => socket.close(), 10_000)
    const heartbeat = setInterval(() => {
      if (Date.now() - lastPong > 60_000) socket.close()
      else if (ready && socket.readyState === WebSocket.OPEN) {
        if (Date.now() - lastPong > 35_000 && !this.syncFailed) this.patch({ connectionState: 'unstable', status: 'Heartbeat 응답 지연' })
        socket.send(JSON.stringify({ type: 'ping' }))
      }
    }, 20_000)
    socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', accessToken: this.token }))
    socket.onmessage = event => {
      if (this.stopped || socket !== this.socket) return
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'ready') { this.selfId = data.userId; clearTimeout(deadline); ready = true; lastPong = Date.now(); this.lastHeartbeat = lastPong; this.attempts = 0; this.socketReady = true; this.patch({ connectionState: this.syncFailed ? this.state.connectionState : 'live', status: this.syncFailed ? this.state.status : '실시간 연결됨' }); void this.refresh() }
        if (data.type === 'pong') {
          lastPong = Date.now()
          this.lastHeartbeat = lastPong
          if (ready && !this.syncFailed) this.patch({ connectionState: 'live', status: '실시간 연결됨' })
        }
        if (data.type === 'typing') this.receiveTyping(data)
        if (data.type === 'room.updated') this.scheduleRefresh()
      } catch { /* Ignore malformed notification; REST remains authoritative. */ }
    }
    socket.onerror = () => {
      if (this.stopped || socket !== this.socket) return
      this.socketReady = false
      this.patch({ connectionState: this.attempts >= 2 ? 'error' : 'unstable', status: '실시간 연결 실패 · 재연결 대기' })
    }
    socket.onclose = async event => {
      clearTimeout(deadline); clearInterval(heartbeat)
      if (this.stopped || socket !== this.socket) return
      this.socketReady = false
      this.clearTyping()
      const failed = event.code === 1008 || event.code === 1011 || this.attempts >= 2
      this.patch({ connectionState: failed ? 'error' : 'unstable', status: failed ? '실시간 연결 오류 · 재시도 중' : '재연결 중 · 주기적으로 동기화' })
      if (event.code === 1008 && getRefreshToken()) {
        try { await refreshAuthToken(getRefreshToken()!) } catch { /* REST can retry authentication. */ }
      }
      if (this.stopped || socket !== this.socket) return
      this.retry = setTimeout(this.connect, Math.min(30_000, 1000 * 2 ** Math.min(this.attempts++, 5)) + Math.random() * 500)
    }
  }
  private scheduled?: ReturnType<typeof setTimeout>
  private scheduleRefresh = () => { if (!this.scheduled) this.scheduled = setTimeout(() => { this.scheduled = undefined; void this.refresh() }, 250) }
  private sessionChanged = () => {
    if (this.stopped || this.token === getAccessToken()) return
    this.clearTyping()
    const previous = this.socket; this.socket = undefined; previous?.close()
    clearTimeout(this.retry)
    if (getAccessToken()) this.connect()
  }
  start() {
    this.stopped = false
    void this.refresh(); this.connect()
    const interval = setInterval(() => { if (document.visibilityState === 'visible') this.scheduleRefresh() }, 30_000)
    const typingExpiry = setInterval(this.updateTypingState, 1000)
    const offline = () => { this.clearTyping(); this.socketReady = false; this.patch({ connectionState: 'unstable', status: '네트워크 연결 끊김' }); this.socket?.close() }
    const recover = () => { if (document.visibilityState !== 'visible' && this.typingRoom) this.stopTyping(this.typingRoom); if (document.visibilityState === 'visible') { this.scheduleRefresh(); if (!this.socket || this.socket.readyState === WebSocket.CLOSED) this.connect() } }
    window.addEventListener('offline', offline)
    window.addEventListener('online', recover); window.addEventListener('focus', recover)
    document.addEventListener('visibilitychange', recover); window.addEventListener(AUTH_SESSION_EVENT, this.sessionChanged)
    return () => {
      this.clearTyping(); clearInterval(typingExpiry); clearTimeout(this.typingIdle)
      this.stopped = true; this.socket?.close(); clearInterval(interval); clearTimeout(this.retry); clearTimeout(this.scheduled)
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', recover); window.removeEventListener('focus', recover)
      document.removeEventListener('visibilitychange', recover); window.removeEventListener(AUTH_SESSION_EVENT, this.sessionChanged)
    }
  }
}
