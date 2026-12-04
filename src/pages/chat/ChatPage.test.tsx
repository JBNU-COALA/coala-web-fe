import { cleanup, within, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ChatPage } from './ChatPage'
import { usersApi } from '@/api/users'
import { chatApi, type ChatRoom } from '@/api/chat'
const mocks = vi.hoisted(() => ({ chat: {} as Record<string, unknown> }))
vi.mock('@/api/users', () => ({ usersApi: { getUsers: vi.fn() } }))
vi.mock('@/chat/ChatContext', () => ({ useChat: () => mocks.chat }))
vi.mock('@/auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 } }) }))
vi.mock('@/api/chat', async original => ({ ...await original<typeof import('@/api/chat')>(), chatApi: { send: vi.fn(), leave: vi.fn(), uploadImage: vi.fn(), imageBlob: vi.fn() } }))
const room: ChatRoom = { id: 'r', kind: 'DIRECT', name: '테스트 대화', ownerId: null, members: [{ userId: 1, name: '나', nickname: null, lastReadSequence: 0 }, { userId: 2, name: '친구', nickname: null, lastReadSequence: 0 }], lastSequence: 1, lastReadSequence: 0, unreadCount: 1, lastMessage: null }
beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
  mocks.chat = { rooms: [room], active: 'r', loading: false, error: '', status: '실시간 연결됨', connectionState: 'live', messages: { r: [{ id: 1, roomId: 'r', sequence: 1, senderId: 2, clientMessageId: 'old', content: '<img src=x onerror=alert(1)>', sentAt: '2026-11-29T01:00:00Z' }] }, older: {}, presence: [], typing: {}, store: { setTyping: vi.fn(), stopTyping: vi.fn(), read: vi.fn(), select: vi.fn(), refresh: vi.fn().mockResolvedValue(undefined), composers: new Map() } }
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.resetAllMocks() })
it('renders message bodies as plain text', () => {
  const view = render(<ChatPage />)
  expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy()
  expect(view.container.querySelector('.chat-bubble img')).toBeNull()
})

it('opens a group sidebar with its leave action from the menu', async () => {
  mocks.chat.rooms = [{ ...room, kind: 'GROUP' }]
  render(<ChatPage />)
  fireEvent.click(screen.getByRole('button', { name: '채팅방 메뉴' }))
  const menu = await screen.findByRole('dialog', { name: '채팅방 메뉴' })
  expect(within(menu).getByRole('button', { name: '그룹 나가기' })).toBeTruthy()
  expect(within(menu).getByText('참여자 2명')).toBeTruthy()
})

it('opens image settings and member invitations from the group profile', async () => {
  mocks.chat.rooms = [{ ...room, kind: 'GROUP', ownerId: 1 }]
  render(<ChatPage />)
  fireEvent.click(screen.getByRole('button', { name: '채팅방 프로필 관리' }))
  const menu = within(await screen.findByRole('dialog', { name: '채팅방 메뉴' }))
  expect(menu.getByRole('button', { name: '그룹 이미지 선택 버튼' })).toBeTruthy()
  expect(menu.getByRole('button', { name: '멤버 초대' })).toBeTruthy()
})

it('leaves checked rooms and retains failed rooms for retry', async () => {
  mocks.chat.rooms = [room, { ...room, id: 'group', name: '스터디', kind: 'GROUP' }]
  vi.mocked(chatApi.leave).mockResolvedValueOnce({} as Awaited<ReturnType<typeof chatApi.leave>>).mockRejectedValueOnce(new Error('network'))
  render(<ChatPage />)
  fireEvent.click(screen.getByRole('button', { name: '삭제' }))
  fireEvent.click(screen.getByRole('checkbox', { name: /테스트 대화/ }))
  fireEvent.click(screen.getByRole('checkbox', { name: /스터디/ }))
  fireEvent.click(screen.getByRole('button', { name: '선택한 방 나가기 (2)' }))
  await screen.findByText('일부 채팅방에서 나가지 못했습니다. 다시 시도해 주세요.')
  expect(chatApi.leave).toHaveBeenCalledWith('r')
  expect(chatApi.leave).toHaveBeenCalledWith('group')
  expect(screen.getByRole('checkbox', { name: /스터디/ }).getAttribute('aria-checked')).toBe('true')
  expect(screen.getByRole('checkbox', { name: /테스트 대화/ }).getAttribute('aria-checked')).toBe('false')
})
it('retries uncertain sends with the same UUID and body', async () => {
  vi.mocked(chatApi.send).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({} as Awaited<ReturnType<typeof chatApi.send>>)
  render(<ChatPage />)
  fireEvent.change(screen.getByLabelText('메시지'), { target: { value: '안녕하세요' } })
  fireEvent.click(screen.getByRole('button', { name: '보내기' }))
  fireEvent.click(await screen.findByRole('button', { name: '다시 전송' }))
  await waitFor(() => expect(chatApi.send).toHaveBeenCalledTimes(2))
  expect(vi.mocked(chatApi.send).mock.calls[0]).toEqual(vi.mocked(chatApi.send).mock.calls[1])
  expect(vi.mocked(chatApi.send).mock.calls[0][2]).toBe('안녕하세요')
})

it('filters conversations by kind, unread count and search without selecting a room', () => {
  mocks.chat.rooms = [room, { ...room, id: 'group', name: '스터디', kind: 'GROUP', unreadCount: 0 }]
  render(<ChatPage />)
  const sidebar = within(screen.getByRole('complementary', { name: '채팅방 목록' }))
  fireEvent.click(sidebar.getByRole('button', { name: '그룹' }))
  expect(sidebar.queryByRole('button', { name: /테스트 대화/ })).toBeNull()
  expect(sidebar.getByRole('button', { name: /스터디/ })).toBeTruthy()
  fireEvent.click(sidebar.getByRole('checkbox', { name: '안 읽은 메시지만 보기' }))
  expect(sidebar.queryByRole('button', { name: /스터디/ })).toBeNull()
  fireEvent.click(sidebar.getByRole('button', { name: '전체' }))
  expect(sidebar.getByRole('button', { name: /테스트 대화/ })).toBeTruthy()
  fireEvent.change(sidebar.getByRole('textbox', { name: '대화 검색' }), { target: { value: '없는 이름' } })
  expect(sidebar.getByText('검색 결과가 없습니다.')).toBeTruthy()
})
it('shows the Koala Talk mascot when no conversation is selected', () => {
  mocks.chat.active = null
  render(<ChatPage />)
  expect(screen.getByRole('heading', { name: 'Coala Talk', level: 1 })).toBeTruthy()
  expect(screen.getByAltText('주황색 말풍선을 안고 있는 코알라')).toBeTruthy()
  expect(screen.queryByText('COALA COMMUNITY')).toBeNull()
})

it('displays live, unstable and error connection states with a status dot', () => {
  const view = render(<ChatPage />)
  expect(screen.getByRole('status').textContent).toBe('Live')
  expect(screen.getByRole('status').className).toContain('is-live')
  mocks.chat.connectionState = 'unstable'
  view.rerender(<ChatPage />)
  expect(screen.getByRole('status').textContent).toBe('연결 불안정')
  expect(screen.getByRole('status').className).toContain('is-unstable')
  mocks.chat.connectionState = 'error'
  view.rerender(<ChatPage />)
  expect(screen.getByRole('status').textContent).toBe('연결 오류')
  expect(screen.getByRole('status').className).toContain('is-error')
})
it('shows member profile images in the new conversation picker', async () => {
  vi.mocked(usersApi.getUsers).mockResolvedValue([{ id: '2', name: '친구', lab: '연구실', customization: { profileImageUrl: '/friend.png' } }] as Awaited<ReturnType<typeof usersApi.getUsers>>)
  render(<ChatPage />)
  fireEvent.click(screen.getByRole('button', { name: '새 대화' }))
  const picker = within(await screen.findByRole('dialog', { name: '새 대화' }))
  const avatar = await picker.findByRole('img', { name: '친구 프로필' })
  expect(avatar.querySelector('img')?.getAttribute('src')).toBe('/friend.png')
})

it('shows the conversation start only once the beginning of visible history is loaded', () => {
  mocks.chat.older = { r: true }
  const view = render(<ChatPage />)
  expect(screen.queryByText('채팅방이 시작되었습니다.')).toBeNull()
  mocks.chat.older = { r: false }
  view.rerender(<ChatPage />)
  expect(screen.getAllByText('채팅방이 시작되었습니다.')).toHaveLength(1)
  mocks.chat.messages = { r: [] }
  view.rerender(<ChatPage />)
  expect(screen.getByText('채팅방이 시작되었습니다.')).toBeTruthy()
  mocks.chat.messages = {}
  view.rerender(<ChatPage />)
  expect(screen.queryByText('채팅방이 시작되었습니다.')).toBeNull()
})

it('keeps only the latest fully read outgoing receipt and preserves unread counts', () => {
  mocks.chat.rooms = [{ ...room, members: room.members.map(member => ({ ...member, lastReadSequence: 2 })) }]
  mocks.chat.messages = { r: [1, 2, 3].map(sequence => ({ id: sequence, roomId: 'r', sequence, senderId: 1, clientMessageId: String(sequence), content: `메시지 ${sequence}`, sentAt: '2026-11-29T01:00:00Z' })) }
  render(<ChatPage />)
  expect(screen.getAllByLabelText('모두 읽음')).toHaveLength(1)
  expect(screen.getByLabelText('모두 읽음').closest('.chat-message')?.textContent).toContain('메시지 2')
  expect(screen.getByLabelText('1명 안 읽음').closest('.chat-message')?.textContent).toContain('메시지 3')
})

it('preserves composer focus during sending and after completion', async () => {
  let finish!: (value: Awaited<ReturnType<typeof chatApi.send>>) => void
  vi.mocked(chatApi.send).mockImplementation(() => new Promise(resolve => { finish = resolve }))
  const view = render(<ChatPage />)
  const input = screen.getByLabelText('메시지') as HTMLTextAreaElement
  input.focus()
  fireEvent.change(input, { target: { value: '안녕' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(input.disabled).toBe(false)
  expect(input.readOnly).toBe(true)
  expect(document.activeElement).toBe(input)
  view.rerender(<ChatPage />)
  expect(document.activeElement).toBe(input)
  finish({} as Awaited<ReturnType<typeof chatApi.send>>)
  await waitFor(() => expect(input.readOnly).toBe(false))
  expect(document.activeElement).toBe(input)
  expect(input.value).toBe('')
})

it('jumps to the latest message and follows viewport resizing while composing', () => {
  let resize = () => {}
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback }
    observe() {}
    disconnect() {}
  })
  const view = render(<ChatPage />)
  const viewport = view.container.querySelector('.chat-messages') as HTMLDivElement
  Object.defineProperties(viewport, { scrollHeight: { value: 1000, configurable: true }, clientHeight: { value: 400, configurable: true } })
  viewport.scrollTop = 200
  fireEvent.scroll(viewport)
  fireEvent.click(screen.getByRole('button', { name: '맨 아래로' }))
  expect(viewport.scrollTop).toBe(1000)
  expect(screen.queryByRole('button', { name: '맨 아래로' })).toBeNull()
  viewport.scrollTop = 200
  fireEvent.scroll(viewport)
  fireEvent.focus(screen.getByLabelText('메시지'))
  expect(viewport.scrollTop).toBe(1000)
  viewport.scrollTop = 600
  resize()
  expect(viewport.scrollTop).toBe(1000)
  viewport.scrollTop = 200
  fireEvent.scroll(viewport)
  resize()
  expect(viewport.scrollTop).toBe(200)
})

it('counts new incoming messages while scrolled up without replacing the draft', () => {
  const view = render(<ChatPage />)
  fireEvent.change(screen.getByLabelText('메시지'), { target: { value: '작성 중' } })
  const viewport = view.container.querySelector('.chat-messages') as HTMLDivElement
  Object.defineProperties(viewport, { scrollHeight: { value: 1000 }, clientHeight: { value: 400 } })
  viewport.scrollTop = 200
  fireEvent.scroll(viewport)
  const existing = (mocks.chat.messages as Record<string, object[]>).r
  mocks.chat.messages = { r: [...existing, { id: 2, roomId: 'r', sequence: 2, senderId: 2, content: '새 대화', sentAt: '2026-11-29T01:01:00Z' }] }
  view.rerender(<ChatPage />)
  expect(screen.getByRole('button', { name: '새 메시지 1개' })).toBeTruthy()
  view.rerender(<ChatPage />)
  expect(screen.getByRole('button', { name: '새 메시지 1개' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '새 메시지 1개' }))
  expect(viewport.scrollTop).toBe(1000)
  expect((screen.getByLabelText('메시지') as HTMLTextAreaElement).value).toBe('작성 중')
})

it('uses smooth scrolling for the latest-message button', () => {
  const view = render(<ChatPage />)
  const viewport = view.container.querySelector('.chat-messages') as HTMLDivElement
  Object.defineProperties(viewport, { scrollHeight: { value: 1000 }, clientHeight: { value: 400 } })
  viewport.scrollTo = vi.fn()
  viewport.scrollTop = 200
  fireEvent.scroll(viewport)
  fireEvent.click(screen.getByRole('button', { name: '맨 아래로' }))
  expect(viewport.scrollTo).toHaveBeenCalledWith({ top: 1000, behavior: 'smooth' })
  viewport.scrollTop = 350
  fireEvent.scroll(viewport)
  expect(screen.queryByRole('button', { name: '맨 아래로' })).toBeNull()
  fireEvent.wheel(viewport)
  fireEvent.scroll(viewport)
  expect(screen.getByRole('button', { name: '맨 아래로' })).toBeTruthy()
})

it('shows typing dots only for other current room members', () => {
  mocks.chat.typing = { r: [1, 2, 999] }
  const view = render(<ChatPage />)
  expect(screen.getByRole('status', { name: '친구 입력 중' })).toBeTruthy()
  expect(view.container.querySelectorAll('.chat-typing-dots span')).toHaveLength(3)
  mocks.chat.typing = { r: [1], other: [2] }
  view.rerender(<ChatPage />)
  expect(view.container.querySelector('.chat-typing')).toBeNull()
})
it('sends typing changes and stops on blur, send and unmount', async () => {
  vi.mocked(chatApi.send).mockResolvedValue({} as Awaited<ReturnType<typeof chatApi.send>>)
  const view = render(<ChatPage />)
  const input = screen.getByLabelText('메시지')
  fireEvent.change(input, { target: { value: '입력 중' } })
  const store = mocks.chat.store as { setTyping: ReturnType<typeof vi.fn>; stopTyping: ReturnType<typeof vi.fn> }
  expect(store.setTyping).toHaveBeenCalledWith('r', true)
  fireEvent.blur(input)
  expect(store.stopTyping).toHaveBeenCalledWith('r')
  fireEvent.click(screen.getByRole('button', { name: '보내기' }))
  await waitFor(() => expect(chatApi.send).toHaveBeenCalledOnce())
  expect(store.stopTyping).toHaveBeenCalledTimes(2)
  view.unmount()
  expect(store.stopTyping).toHaveBeenCalledTimes(3)
})


it('uploads an image and retries an image-only message with the same attachment and UUID', async () => {
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = vi.fn(() => 'blob:private-image')
    static revokeObjectURL = vi.fn()
  })
  vi.mocked(chatApi.uploadImage).mockResolvedValue({ attachmentId: 42, originalName: 'photo.png' } as Awaited<ReturnType<typeof chatApi.uploadImage>>)
  vi.mocked(chatApi.imageBlob).mockResolvedValue(new Blob(['image']))
  vi.mocked(chatApi.send).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({} as Awaited<ReturnType<typeof chatApi.send>>)
  const view = render(<ChatPage />)
  fireEvent.change(screen.getByLabelText('이미지 첨부'), { target: { files: [new File(['image'], 'photo.png', { type: 'image/png' })] } })
  await screen.findByAltText('photo.png')
  fireEvent.click(screen.getByRole('button', { name: '보내기' }))
  fireEvent.click(await screen.findByRole('button', { name: '다시 전송' }))
  await waitFor(() => expect(chatApi.send).toHaveBeenCalledTimes(2))
  expect(vi.mocked(chatApi.send).mock.calls[0]).toEqual(['r', expect.any(String), '', [42]])
  expect(vi.mocked(chatApi.send).mock.calls[1]).toEqual(vi.mocked(chatApi.send).mock.calls[0])
  await waitFor(() => expect(screen.queryByAltText('photo.png')).toBeNull())
  view.unmount()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-image')
})

it('rejects unsupported image types without uploading them', () => {
  render(<ChatPage />)
  fireEvent.change(screen.getByLabelText('이미지 첨부'), { target: { files: [new File(['svg'], 'unsafe.svg', { type: 'image/svg+xml' })] } })
  expect(screen.getByRole('alert').textContent).toContain('PNG, JPEG')
  expect(chatApi.uploadImage).not.toHaveBeenCalled()
})

it('shows the server rejection reason and preserves the message draft', async () => {
  vi.mocked(chatApi.send).mockRejectedValue({ isAxiosError: true, response: { status: 400, data: { message: '유효하지 않은 첨부파일입니다.', errorCode: 'INVALID_ATTACHMENT' } } })
  render(<ChatPage />)
  fireEvent.change(screen.getByLabelText('메시지'), { target: { value: '사진 확인' } })
  fireEvent.click(screen.getByRole('button', { name: '보내기' }))
  expect(await screen.findByText('유효하지 않은 첨부파일입니다. (HTTP 400 · INVALID_ATTACHMENT)')).toBeTruthy()
  expect((screen.getByLabelText('메시지') as HTMLTextAreaElement).value).toBe('사진 확인')
})
