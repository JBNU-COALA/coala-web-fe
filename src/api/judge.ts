import client from './client'

export type JudgeTrack = { id: string; title: string; description: string }
export type JudgeTier = 'BASIC' | 'INTERMEDIATE' | 'ADVANCED'
export type JudgeDifficulty = { tier: JudgeTier; stage: number }
export type JudgeConcept = { id: string; title: string; kind: 'ALGORITHM' | 'DATA_STRUCTURE' }
export type JudgeProblemSummary = { id: string; title: string; trackId?: string | null; level?: number | null; difficulty?: JudgeDifficulty | null; conceptIds?: string[]; goal?: string | null; solved?: boolean }
export type JudgeProblem = { id: string; title: string; statement: string; samples: { input: string; output: string }[]; timeLimitMs: number; memoryLimitMb: number; languages: string[];
  concepts?: JudgeConcept[];
  learning?: { trackId: string; trackTitle: string; level: number; difficulty?: JudgeDifficulty; goal: string | null; hint: string | null; explanation: string | null } | null }
export const isJudgeActive = (verdict: string) => verdict === 'QUEUED' || verdict === 'RUNNING'
export type JudgeSubmission = { executionMode?: 'RUN'; stdout?: string; stage?: string; completedCases?: number; totalCases?: number; progress?: number; version?: number; id: string; problemId: string; title: string; language: string; verdict: string; diagnostic: string; source?: string; createdAt: string; finishedAt: string | null }
const base = '/api/education/algorithms'
export const judgeApi = {
  problems: async (signal?: AbortSignal) => (await client.get<{ problems: JudgeProblemSummary[]; tracks?: JudgeTrack[]; concepts?: JudgeConcept[]; available: boolean }>(`${base}/problems`, { signal, timeout: 30000 })).data,
  problem: async (id: string, signal?: AbortSignal) => (await client.get<JudgeProblem>(`${base}/problems/${encodeURIComponent(id)}`, { signal, timeout: 30000 })).data,
  submit: async (problemId: string, language: string, source: string) => (await client.post<JudgeSubmission>(`${base}/submit`, { problemId, language, source }, { timeout: 125000 })).data,
  run: async (problemId: string, language: string, source: string, input: string) => (await client.post<JudgeSubmission>(`${base}/run`, { problemId, language, source, input }, { timeout: 30000 })).data,
  submission: async (id: string, signal?: AbortSignal) => (await client.get<JudgeSubmission>(`${base}/submissions/${encodeURIComponent(id)}`, { signal, timeout: 30000 })).data,
  submissions: async (signal?: AbortSignal) => (await client.get<JudgeSubmission[]>(`${base}/submissions`, { signal, timeout: 30000 })).data,
}
export const verdictText: Record<string, string> = {
  QUEUED: '채점 대기', RUNNING: '채점 중', ACCEPTED: '맞았습니다', WRONG_ANSWER: '틀렸습니다', COMPILE_ERROR: '컴파일 오류',
  TIME_LIMIT_EXCEEDED: '시간 초과', MEMORY_LIMIT_EXCEEDED: '메모리 초과', OUTPUT_LIMIT_EXCEEDED: '출력 초과',
  RUNTIME_ERROR: '런타임 오류', SYSTEM_ERROR: '채점 서버 오류. 다시 제출해 주세요',
}
