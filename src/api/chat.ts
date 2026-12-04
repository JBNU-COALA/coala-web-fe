import client from './client'
import type { AttachmentUploadResponse } from './attachments'
export type ChatImage = AttachmentUploadResponse

export type ChatMessage = { attachments?: ChatImage[]; id: number; roomId: string; sequence: number; senderId: number; clientMessageId: string; content: string; sentAt: string }
export type ChatMember = { userId: number; name: string; nickname: string | null; lastReadSequence: number }
export type ChatRoom = { image?: ChatImage | null; id: string; kind: 'DIRECT' | 'GROUP'; name: string | null; ownerId: number | null; members: ChatMember[]; lastSequence: number; lastReadSequence: number; unreadCount: number; lastMessage: ChatMessage | null }
export type ChatHistory = { items: ChatMessage[]; hasMore: boolean }
export type ChatPresence = { userId: number; online: boolean }
const roomPath = (id: string) => `/api/chat/rooms/${encodeURIComponent(id)}`
export const chatApi = {
  rooms: (page = 0) => client.get<{ items: ChatRoom[]; hasNext: boolean }>('/api/chat/rooms', { params: { page, size: 100 } }).then(r => r.data),
  room: (id: string) => client.get<ChatRoom>(roomPath(id)).then(r => r.data),
  direct: (userId: number) => client.post<ChatRoom>('/api/chat/rooms/direct', { userId }).then(r => r.data),
  group: (name: string, userIds: number[], imageAttachmentId?: number) => client.post<ChatRoom>('/api/chat/rooms/group', { name, userIds, imageAttachmentId }).then(r => r.data),
  uploadImage: (file: File, signal?: AbortSignal) => { const body = new FormData(); body.append('file', file); return client.post<ChatImage>('/api/attachments/images?purpose=CHAT', body, { signal }).then(r => r.data) },
  imageBlob: (id: number, signal?: AbortSignal) => client.get<Blob>(`/api/attachments/${id}/download`, { responseType: 'blob', signal }).then(r => r.data),
  roomImage: (id: string, imageAttachmentId: number | null) => client.put<ChatRoom>(`${roomPath(id)}/image`, { imageAttachmentId }).then(r => r.data),
  invite: (id: string, userIds: number[]) => client.post<ChatRoom>(`${roomPath(id)}/members`, { userIds }).then(r => r.data),
  leave: (id: string) => client.delete(`${roomPath(id)}/members/me`),
  history: (id: string, cursor: { before?: number; after?: number } = {}) => client.get<ChatHistory>(`${roomPath(id)}/messages`, { params: { ...cursor, limit: 50 } }).then(r => r.data),
  send: (id: string, clientMessageId: string, content: string, attachmentIds: number[] = []) => client.post<ChatMessage>(`${roomPath(id)}/messages`, { clientMessageId, content, attachmentIds }).then(r => r.data),
  read: (id: string, sequence: number) => client.put(`${roomPath(id)}/read`, { sequence }),
  presence: (id: string) => client.get<ChatPresence[]>(`${roomPath(id)}/presence`).then(r => r.data),
}

export function mergeMessages(previous: ChatMessage[], incoming: ChatMessage[]) {
  return [...new Map([...previous, ...incoming].map(message => [`${message.roomId}:${message.sequence}`, message])).values()].sort((a, b) => a.sequence - b.sequence)
}
export function roomTitle(room: ChatRoom, userId: number) {
  return room.name || room.members.filter(member => member.userId !== userId).map(member => member.nickname || member.name).join(', ') || '나와의 대화'
}
