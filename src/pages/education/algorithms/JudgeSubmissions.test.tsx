import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '@/auth/AuthContext'
import type { UserData } from '@/api/auth'
import { judgeApi, type JudgeSubmission } from '@/api/judge'
import { JudgeVerdict, SubmissionDetail, SubmissionHistory } from './JudgeSubmissions'

vi.mock('@/auth/AuthContext', () => ({ useAuth: vi.fn() }))
vi.mock('@/api/judge', async (original) => ({ ...await original<typeof import('@/api/judge')>(), judgeApi: { problems: vi.fn(), problem: vi.fn(), submit: vi.fn(), submission: vi.fn(), submissions: vi.fn() } }))

const row = (id: string, verdict: string, values: Partial<JudgeSubmission> = {}): JudgeSubmission => ({
  id, problemId: '1001', title: '동아리 간식 나누기', language: 'python', verdict, diagnostic: '', createdAt: '2026-11-29T06:01:41', finishedAt: '2026-11-29T06:01:42', ...values,
})
const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><Routes>
  <Route path="/education/algorithms/submissions" element={<SubmissionHistory />} />
  <Route path="/education/algorithms/submissions/:submissionId" element={<SubmissionDetail />} />
</Routes></MemoryRouter>)

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({ isLoggedIn: true, user: { id: 1, verified: true } as UserData } as ReturnType<typeof useAuth>)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.resetAllMocks() })

describe('JudgeVerdict', () => {
  it.each([
    ['ACCEPTED', 'is-accepted', '맞았습니다'],
    ['WRONG_ANSWER', 'is-wrong', '틀렸습니다'],
    ['RUNTIME_ERROR', 'is-runtime', '런타임 오류'],
    ['TIME_LIMIT_EXCEEDED', 'is-limit', '시간 초과'],
    ['COMPILE_ERROR', 'is-compile', '컴파일 오류'],
    ['RUNNING', 'is-running', '채점 중'],
  ])('colours %s distinctly', (verdict, className, label) => {
    render(<JudgeVerdict verdict={verdict} />)
    const badge = screen.getByText(label)
    expect(badge.closest('.judge-verdict')?.classList.contains(className)).toBe(true)
  })
})

describe('SubmissionHistory', () => {
  it('makes the compile error verdict itself the link to its message page', async () => {
    vi.mocked(judgeApi.submissions).mockResolvedValue([row('7', 'COMPILE_ERROR', { diagnostic: 'SyntaxError: invalid syntax' })])
    at('/education/algorithms/submissions')
    const link = await screen.findByRole('link', { name: /컴파일 오류/ })
    expect(link.getAttribute('href')).toBe('/education/algorithms/submissions/7')
    expect(screen.queryByText('컴파일 메시지')).toBeNull()
    expect(screen.queryByText('SyntaxError: invalid syntax')).toBeNull()
  })

  it('links every finished verdict to its detail page so the submitted code can be reviewed', async () => {
    vi.mocked(judgeApi.submissions).mockResolvedValue([row('5', 'ACCEPTED'), row('6', 'WRONG_ANSWER')])
    at('/education/algorithms/submissions')
    expect((await screen.findByRole('link', { name: /맞았습니다/ })).getAttribute('href')).toBe('/education/algorithms/submissions/5')
    expect(screen.getByRole('link', { name: /틀렸습니다/ }).getAttribute('href')).toBe('/education/algorithms/submissions/6')
  })

  it('keeps refreshing while a submission is still being judged and stops once it finishes', async () => {
    vi.useFakeTimers()
    vi.mocked(judgeApi.submissions)
      .mockResolvedValueOnce([row('8', 'RUNNING')])
      .mockResolvedValueOnce([row('8', 'ACCEPTED')])
    at('/education/algorithms/submissions')
    await act(async () => { await vi.runOnlyPendingTimersAsync() })
    expect(screen.getByText('채점 중')).toBeTruthy()
    await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
    expect(screen.getByText('맞았습니다')).toBeTruthy()
    const calls = vi.mocked(judgeApi.submissions).mock.calls.length
    await act(async () => { await vi.advanceTimersByTimeAsync(9000) })
    expect(vi.mocked(judgeApi.submissions).mock.calls.length).toBe(calls)
  })
})

describe('SubmissionDetail', () => {
  it('shows the compile message in a terminal and the submitted code', async () => {
    vi.mocked(judgeApi.submission).mockResolvedValue(row('7', 'COMPILE_ERROR', { diagnostic: 'SyntaxError: invalid syntax', source: 'print(1' }))
    at('/education/algorithms/submissions/7')
    const message = await screen.findByText('SyntaxError: invalid syntax')
    expect(message.closest('.judge-terminal')).not.toBeNull()
    expect(screen.getByText('컴파일 오류')).toBeTruthy()
    expect(screen.getByRole('region', { name: '제출한 코드' }).textContent).toContain('print(1')
    expect(screen.getByRole('link', { name: /동아리 간식 나누기/ }).getAttribute('href')).toBe('/education/algorithms/problems/1001')
    expect(judgeApi.submission).toHaveBeenCalledWith('7', expect.anything())
  })

  it('shows the submitted code for an accepted answer without a compile message', async () => {
    vi.mocked(judgeApi.submission).mockResolvedValue(row('5', 'ACCEPTED', { source: 'print(sum(map(int, input().split())))' }))
    at('/education/algorithms/submissions/5')
    expect((await screen.findByRole('region', { name: '제출한 코드' })).textContent).toContain('print(sum(map(int, input().split())))')
    expect(document.querySelector('.judge-terminal')).toBeNull()
  })

  it('explains when the submission cannot be found', async () => {
    vi.mocked(judgeApi.submission).mockRejectedValue(Object.assign(new Error('not found'), { isAxiosError: true, response: { status: 404 } }))
    at('/education/algorithms/submissions/99')
    expect(await screen.findByText('제출 기록을 찾을 수 없습니다.')).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: '내 제출로 돌아가기' }))
  })
})
