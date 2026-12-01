import client from './client'

export type ResearchRunStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'
export type ResearchRun = {
  id: string
  status: ResearchRunStatus
  createdAt: string
  updatedAt: string
  result: null | {
    answer: string
    citations: string[]
    evidenceChecked: boolean
    model: string
    steps: number
    tokens: number
  }
  error: string | null
}
export type ResearchEvent = { seq: number; at: string; kind: string; data: Record<string, unknown> }
export type ResearchEvents = { events: ResearchEvent[]; nextAfter: number }

const base = '/api/ai/research/runs'
const runPath = (id: string) => `${base}/${encodeURIComponent(id)}`
const options = (signal?: AbortSignal) => ({ signal, timeout: 15000 })

export const researchApi = {
  submit: (prompt: string, key: string, signal?: AbortSignal) =>
    client.post<ResearchRun>(base, { prompt }, {
      ...options(signal), headers: { 'Idempotency-Key': key },
    }).then(({ data }) => data),
  get: (id: string, signal?: AbortSignal) =>
    client.get<ResearchRun>(runPath(id), options(signal)).then(({ data }) => data),
  events: (id: string, after: number, signal?: AbortSignal) =>
    client.get<ResearchEvents>(`${runPath(id)}/events`, {
      ...options(signal), params: { after },
    }).then(({ data }) => data),
  cancel: (id: string, signal?: AbortSignal) =>
    client.post<ResearchRun>(`${runPath(id)}/cancel`, undefined, options(signal)).then(({ data }) => data),
}

export function researchSourceUrl(value: string): string | null {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null
  } catch { return null }
}

export const isResearchRunFinished = (run: ResearchRun | null) =>
  !!run && ['succeeded', 'failed', 'cancelled'].includes(run.status)
