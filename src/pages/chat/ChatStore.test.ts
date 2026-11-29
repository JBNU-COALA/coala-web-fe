import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chatApi, mergeMessages, type ChatMessage, type ChatRoom } from '../../shared/api/chat'
import { ChatStore } from './ChatStore'
vi.mock('../../shared/api/chat', async importOriginal => ({ ...await importOriginal<typeof import('../../shared/api/chat')>(), chatApi: { rooms: vi.fn(), room: vi.fn(), history: vi.fn(), presence: vi.fn(), read: vi.fn() } }))
const message = (sequence: number): ChatMessage => ({ id: sequence, sequence, roomId: 'room', senderId: 2, clientMessageId: `uuid-${sequence}`, content: 'hello', sentAt: '2026-11-29T01:00:00Z' })
const room: ChatRoom = { id: 'room', kind: 'DIRECT', name: null, ownerId: null, members: [], lastSequence: 2, lastReadSequence: 0, unreadCount: 2, lastMessage: message(2) }
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(chatApi.rooms).mockResolvedValue({ items: [room], hasNext: false })
  vi.mocked(chatApi.room).mockResolvedValue(room)
  vi.mocked(chatApi.history).mockResolvedValue({ items: [message(1), message(2)], hasMore: false })
  vi.mocked(chatApi.presence).mockResolvedValue([])
  vi.mocked(chatApi.read).mockResolvedValue({} as Awaited<ReturnType<typeof chatApi.read>>)
})
afterEach(() => vi.useRealTimers())
async function open(store: ChatStore) { store.select('room'); await store.refresh() }
describe('chat synchronization', () => {
  it('deduplicates by room and sequence while preserving order', () => {
    expect(mergeMessages([message(2)], [message(1), message(2)]).map(m => m.sequence)).toEqual([1, 2])
  })
  it('drains every after page without advancing from room metadata', async () => {
    const store = new ChatStore()
    await open(store)
    vi.mocked(chatApi.room).mockResolvedValue({ ...room, lastSequence: 100 })
    vi.mocked(chatApi.history).mockImplementation(async (_id, cursor) => cursor?.before ? { items: [message(1)], hasMore: false } : cursor?.after === 2 ? { items: [message(3)], hasMore: true } : { items: [message(4)], hasMore: false })
    await store.refresh()
    expect(chatApi.history).toHaveBeenCalledWith('room', { after: 3 })
    expect(store.snapshot().messages.room.map(m => m.sequence)).toEqual([1, 2, 3, 4])
    expect(chatApi.history).not.toHaveBeenCalledWith('room', { after: 100 })
  })
  it('serializes concurrent refreshes and merges moving room pages', async () => {
    const store = new ChatStore()
    let active = 0, maximum = 0
    vi.mocked(chatApi.rooms).mockImplementation(async page => {
      active++; maximum = Math.max(maximum, active)
      await Promise.resolve(); active--
      return { items: page === 0 ? [room] : [room, { ...room, id: 'second' }], hasNext: page === 0 }
    })
    await Promise.all([store.refresh(), store.refresh()])
    expect(maximum).toBe(1)
    expect(store.snapshot().rooms.map(r => r.id)).toEqual(['room', 'second'])
  })
  it('discards history that is no longer visible after re-invitation', async () => {
    const store = new ChatStore(); await open(store)
    vi.mocked(chatApi.history).mockImplementation(async (_id, cursor) => ({ items: cursor?.before ? [] : [message(10)], hasMore: false }))
    await store.refresh()
    expect(store.snapshot().messages.room.map(m => m.sequence)).toEqual([10])
  })
  it('removes cached data when membership is lost', async () => {
    const store = new ChatStore(); await open(store)
    vi.mocked(chatApi.rooms).mockResolvedValue({ items: [], hasNext: false })
    vi.mocked(chatApi.room).mockRejectedValue({ isAxiosError: true, response: { status: 403 } })
    await store.refresh()
    expect(store.snapshot().messages.room).toBeUndefined()
    expect(store.snapshot().active).toBeNull()
  })
  it('never sends a lower read sequence', async () => {
    const store = new ChatStore(); await open(store)
    vi.mocked(chatApi.room).mockResolvedValue({ ...room, lastReadSequence: 2 })
    await store.read('room', 2)
    await store.read('room', 1)
    expect(chatApi.read).toHaveBeenCalledTimes(1)
    expect(chatApi.read).toHaveBeenCalledWith('room', 2)
  })
})

class TestSocket {
  static OPEN = 1
  static CLOSED = 3
  static instances: TestSocket[] = []
  readyState = 0
  onopen?: () => void
  onmessage?: (event: { data: string }) => void
  onclose?: (event: { code: number }) => void
  sent: string[] = []
  readonly url: string | URL
  constructor(url: string | URL) { this.url = url; TestSocket.instances.push(this) }
  send(data: string) { this.sent.push(data) }
  close(code = 1000) { this.readyState = 3; this.onclose?.({ code }) }
  open() { this.readyState = 1; this.onopen?.() }
  receive(type: string) { this.onmessage?.({ data: JSON.stringify({ type }) }) }
}
describe('chat realtime lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers(); TestSocket.instances = []
    vi.stubGlobal('WebSocket', TestSocket)
    localStorage.setItem('accessToken', 'test-token')
  })
  afterEach(() => { localStorage.clear(); vi.unstubAllGlobals() })
  it('authenticates in a frame and sends heartbeat only after ready', async () => {
    const store = new ChatStore(), stop = store.start()
    const socket = TestSocket.instances[0]
    expect(String(socket.url)).not.toContain('test-token')
    expect(String(socket.url)).toMatch(/\/api\/chat\/ws$/)
    socket.open()
    expect(JSON.parse(socket.sent[0])).toEqual({ type: 'auth', accessToken: 'test-token' })
    socket.receive('ready')
    await vi.advanceTimersByTimeAsync(20_000)
    expect(socket.sent.map(frame => JSON.parse(frame).type)).toEqual(['auth', 'ping'])
    stop()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(TestSocket.instances).toHaveLength(1)
  })
  it('reconnects with backoff and authenticates again', async () => {
    const store = new ChatStore(), stop = store.start()
    const first = TestSocket.instances[0]; first.open(); first.receive('ready'); first.close()
    await vi.advanceTimersByTimeAsync(500)
    expect(TestSocket.instances).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(TestSocket.instances).toHaveLength(2)
    TestSocket.instances[1].open()
    expect(JSON.parse(TestSocket.instances[1].sent[0]).type).toBe('auth')
    stop()
  })
  it('coalesces duplicate room notifications into REST synchronization', async () => {
    const store = new ChatStore(), stop = store.start()
    await vi.advanceTimersByTimeAsync(0)
    vi.mocked(chatApi.rooms).mockClear()
    const socket = TestSocket.instances[0]; socket.open()
    socket.receive('room.updated'); socket.receive('room.updated'); socket.receive('room.updated')
    await vi.advanceTimersByTimeAsync(250)
    expect(chatApi.rooms).toHaveBeenCalledTimes(1)
    stop()
  })
  it('shows unstable on disconnect, error on server failure, and live after recovery', async () => {
    const store = new ChatStore(), stop = store.start()
    expect(store.snapshot().connectionState).toBe('connecting')
    const first = TestSocket.instances[0]; first.open(); first.receive('ready')
    await vi.advanceTimersByTimeAsync(0)
    expect(store.snapshot().connectionState).toBe('live')
    first.close()
    expect(store.snapshot().connectionState).toBe('unstable')
    await vi.advanceTimersByTimeAsync(1500)
    TestSocket.instances[1].close(1011)
    expect(store.snapshot().connectionState).toBe('error')
    await vi.advanceTimersByTimeAsync(2500)
    TestSocket.instances[2].open(); TestSocket.instances[2].receive('ready')
    await vi.advanceTimersByTimeAsync(0)
    expect(store.snapshot().connectionState).toBe('live')
    stop()
  })
  it('keeps delayed heartbeat orange until a pong arrives, even if REST succeeds', async () => {
    const store = new ChatStore(), stop = store.start()
    const socket = TestSocket.instances[0]; socket.open(); socket.receive('ready')
    await vi.advanceTimersByTimeAsync(40_000)
    expect(store.snapshot().connectionState).toBe('unstable')
    await store.refresh()
    expect(store.snapshot().connectionState).toBe('unstable')
    socket.receive('pong')
    expect(store.snapshot().connectionState).toBe('live')
    stop()
  })
  it('marks server sync errors red and restores live after successful sync', async () => {
    const store = new ChatStore(), stop = store.start()
    const socket = TestSocket.instances[0]; socket.open(); socket.receive('ready')
    await vi.advanceTimersByTimeAsync(0)
    vi.mocked(chatApi.rooms).mockRejectedValueOnce({ isAxiosError: true, response: { status: 500 } })
    await store.refresh()
    expect(store.snapshot().connectionState).toBe('error')
    socket.receive('pong')
    expect(store.snapshot().connectionState).toBe('error')
    await store.refresh()
    expect(store.snapshot().connectionState).toBe('live')
    stop()
  })

})

describe('typing hints', () => {
  const members = [1, 2, 3].map(userId => ({ userId, name: `Member ${userId}`, nickname: null, lastReadSequence: 0 }))
  beforeEach(() => {
    vi.useFakeTimers(); TestSocket.instances = []
    vi.stubGlobal('WebSocket', TestSocket)
    localStorage.setItem('accessToken', 'typing-test-token')
    vi.mocked(chatApi.rooms).mockResolvedValue({ items: [{ ...room, members }], hasNext: false })
    vi.mocked(chatApi.room).mockResolvedValue({ ...room, members })
  })
  afterEach(() => { localStorage.clear(); vi.unstubAllGlobals() })
  function frame(socket: TestSocket, body: object) { socket.onmessage?.({ data: JSON.stringify(body) }) }
  async function connected() {
    const store = new ChatStore(), stop = store.start(), socket = TestSocket.instances[0]
    socket.open(); frame(socket, { type: 'ready', userId: 1 })
    await store.refresh(); store.select('room'); await store.refresh()
    return { store, stop, socket }
  }
  const typingFrames = (socket: TestSocket) => socket.sent.map(value => JSON.parse(value)).filter(value => value.type === 'typing')
  it('throttles activity and stops after inactivity without transmitting draft contents', async () => {
    const { store, stop, socket } = await connected()
    store.setTyping('room', true); store.setTyping('room', true)
    expect(typingFrames(socket)).toEqual([{ type: 'typing', roomId: 'room', typing: true }])
    await vi.advanceTimersByTimeAsync(2000)
    store.setTyping('room', true)
    expect(typingFrames(socket)).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(2500)
    expect(typingFrames(socket).at(-1)).toEqual({ type: 'typing', roomId: 'room', typing: false })
    store.setTyping('room', true)
    store.select(null)
    expect(typingFrames(socket).at(-1).typing).toBe(false)
    stop()
  })
  it('combines devices, ignores reordered frames and expires missing stop events', async () => {
    const { store, stop, socket } = await connected()
    const activity = { type: 'typing', roomId: 'room', userId: 2, sequence: 1, typing: true }
    frame(socket, { ...activity, connectionId: 'device-a' })
    frame(socket, { ...activity, connectionId: 'device-b' })
    expect(store.snapshot().typing.room).toEqual([2])
    frame(socket, { ...activity, connectionId: 'device-a', sequence: 2, typing: false })
    expect(store.snapshot().typing.room).toEqual([2])
    frame(socket, { ...activity, connectionId: 'device-b', sequence: 2, typing: false })
    frame(socket, { ...activity, connectionId: 'device-a' })
    expect(store.snapshot().typing.room).toBeUndefined()
    frame(socket, { ...activity, connectionId: 'device-b', sequence: 3 })
    await vi.advanceTimersByTimeAsync(5000)
    expect(store.snapshot().typing.room).toBeUndefined()
    stop()
  })
  it('ignores self, outsiders and other rooms and clears on connection loss', async () => {
    const { store, stop, socket } = await connected()
    const activity = { type: 'typing', roomId: 'room', userId: 2, connectionId: 'device-a', sequence: 1, typing: true }
    frame(socket, { ...activity, userId: 1 }); frame(socket, { ...activity, userId: 99 })
    frame(socket, { ...activity, roomId: 'unknown' })
    expect(store.snapshot().typing).toEqual({})
    frame(socket, activity)
    expect(store.snapshot().typing.room).toEqual([2])
    socket.close()
    expect(store.snapshot().typing).toEqual({})
    stop()
  })
})
