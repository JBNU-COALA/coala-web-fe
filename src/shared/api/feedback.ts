import { isAxiosError } from 'axios'
import client from './client'
import type { AttachmentUploadResponse } from './attachments'

/** 백엔드 /api/feedback 계약(FeedbackController, FeedbackDtos)과 같은 모양. */
export type FeedbackCategory = 'BUG' | 'INCONVENIENCE' | 'SUGGESTION'
export type FeedbackStatus = 'RECEIVED' | 'REVIEWING' | 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD'

export type FeedbackSummary = {
  id: number
  authorId: number
  authorName: string
  category: FeedbackCategory
  title: string
  status: FeedbackStatus
  createdAt: string
  updatedAt: string
}

export type FeedbackDetail = {
  feedback: FeedbackSummary
  content: string
  reply: string | null
  respondedBy: number | null
  respondedAt: string | null
  version: number
  attachments: AttachmentUploadResponse[]
}

export type FeedbackPage = { items: FeedbackSummary[]; hasNext: boolean }

export type FeedbackCreate = {
  category: FeedbackCategory
  title: string
  content: string
  attachmentIds: number[]
}

export const FEEDBACK_LIMITS = { title: 100, content: 10000, reply: 10000, attachments: 5 } as const

export type FeedbackRespond = { status: FeedbackStatus; reply: string; version: number }

export const feedbackApi = {
  list: async (page = 0, signal?: AbortSignal): Promise<FeedbackPage> =>
    (await client.get<FeedbackPage>('/api/feedback', { params: { page }, signal })).data,
  get: async (id: number, signal?: AbortSignal): Promise<FeedbackDetail> =>
    (await client.get<FeedbackDetail>(`/api/feedback/${id}`, { signal })).data,
  /** 최고관리자 전체 목록(manage=true). status를 빼면 전체. */
  listAll: async (page = 0, status?: FeedbackStatus, signal?: AbortSignal): Promise<FeedbackPage> =>
    (await client.get<FeedbackPage>('/api/feedback', { params: { manage: true, page, status }, signal })).data,
  /** 최고관리자 답변·상태 변경. 상세에서 받은 version을 그대로 보낸다(409면 최신 상세를 다시 불러온다). */
  respond: async (id: number, body: FeedbackRespond): Promise<FeedbackDetail> =>
    (await client.patch<FeedbackDetail>(`/api/feedback/${id}`, body)).data,
  create: async (body: FeedbackCreate): Promise<FeedbackDetail> =>
    (await client.post<FeedbackDetail>('/api/feedback', body)).data,
  upload: async (file: File): Promise<AttachmentUploadResponse> => {
    const form = new FormData()
    form.append('file', file)
    try {
      return (await client.post<AttachmentUploadResponse>('/api/feedback/attachments', form)).data
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 413) throw new Error('파일 용량이 너무 큽니다. 줄인 뒤 다시 첨부해 주세요.')
      throw error
    }
  },
}
