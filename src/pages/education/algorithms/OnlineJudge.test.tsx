import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../../../shared/auth/AuthContext'
import type { UserData } from '../../../shared/api/auth'
import { AlgorithmsPage } from './OnlineJudge'
import { judgeApi } from './api'

vi.mock('./api', async (original) => ({ ...await original<typeof import('./api')>(), judgeApi: { problems: vi.fn(), problem: vi.fn(), submit: vi.fn(), submission: vi.fn(), submissions: vi.fn() } }))
vi.mock('../../../shared/auth/AuthContext', () => ({ useAuth: vi.fn() }))
const problem = { id: '1001', title: '두 수의 합', statement: '두 정수를 더하세요.', samples: [{ input: '2 3', output: '5' }], timeLimitMs: 2000, memoryLimitMb: 128, languages: ['python', 'cpp17'] }
beforeAll(() => { Element.prototype.scrollIntoView = vi.fn() })
function chooseLanguage(label: string) {
  fireEvent.click(screen.getByRole('button', { name: /^제출 언어:/ }))
  fireEvent.click(screen.getByRole('option', { name: label }))
}
function open(path: string) { return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/education/algorithms/*" element={<AlgorithmsPage />} /></Routes></MemoryRouter>) }
beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({ isLoggedIn: true, user: { id: 1, verified: true } as UserData } as ReturnType<typeof useAuth>)
  vi.mocked(judgeApi.problem).mockResolvedValue(problem)
  vi.mocked(judgeApi.problems).mockResolvedValue({ problems: [problem], available: true })
  vi.mocked(judgeApi.submissions).mockResolvedValue([])
  vi.mocked(judgeApi.submit).mockResolvedValue({ id: 'fixture', problemId: '1001', title: problem.title, language: 'python', verdict: 'ACCEPTED', diagnostic: '', createdAt: '2026-11-29T00:00:00', finishedAt: '2026-11-29T00:00:01' })
})
afterEach(() => { cleanup(); vi.clearAllMocks() })
describe('algorithm practice', () => {
  it('loads database problems and submits source with the selected language', async () => {
    open('/education/algorithms')
    fireEvent.click(await screen.findByRole('link', { name: '두 수의 합' }))
    const source = await screen.findByLabelText('소스 코드')
    fireEvent.change(source, { target: { value: 'print(sum(map(int,input().split())))' } })
    fireEvent.click(screen.getByRole('button', { name: '제출' }))
    await screen.findByText('맞았습니다')
    expect(judgeApi.submit).toHaveBeenCalledWith('1001', 'python', 'print(sum(map(int,input().split())))')
  })
  it('updates real progress from the shared SSE signal and preserves an early failure percentage', async () => {
    const queued = { id: 'progress', problemId: '1001', title: problem.title, language: 'python', verdict: 'QUEUED', stage: 'QUEUED',
      completedCases: 0, totalCases: 2, progress: 0, version: 0, diagnostic: '', createdAt: '2026-11-29T00:00:00', finishedAt: null }
    vi.mocked(judgeApi.submit).mockResolvedValue(queued)
    vi.mocked(judgeApi.submission).mockResolvedValue({ ...queued, verdict: 'RUNNING', stage: 'TESTING', completedCases: 1, progress: 50, version: 2 })
    open('/education/algorithms/problems/1001')
    fireEvent.change(await screen.findByLabelText('소스 코드'), { target: { value: 'print(5)' } })
    fireEvent.click(screen.getByRole('button', { name: '제출' }))
    const progress = await screen.findByRole('progressbar', { name: '채점 진행률' })
    expect(progress.getAttribute('value')).toBe('1')
    expect(progress.getAttribute('max')).toBe('2')
    expect((screen.getByRole('button', { name: '채점 중…' }) as HTMLButtonElement).disabled).toBe(true)
    vi.mocked(judgeApi.submission).mockResolvedValue({ ...queued, verdict: 'WRONG_ANSWER', stage: 'FINISHED', completedCases: 1, progress: 50, version: 3 })
    fireEvent(window, new Event('coala:judge-progress'))
    await screen.findByText('틀렸습니다')
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect((screen.getByRole('button', { name: '제출' }) as HTMLButtonElement).disabled).toBe(false)
  })
  it('highlights JavaScript and preserves each language draft when switching', async () => {
    vi.mocked(judgeApi.problem).mockResolvedValue({ ...problem, languages: ['python', 'cpp17', 'javascript'] })
    const { container } = open('/education/algorithms/problems/1001')
    fireEvent.change(await screen.findByLabelText('소스 코드'), { target: { value: 'print(5)' } })
    chooseLanguage('JavaScript')
    fireEvent.change(screen.getByLabelText('소스 코드'), { target: { value: 'const answer = 5; console.log(answer);' } })
    expect(container.querySelector('.hljs-keyword')?.textContent).toBe('const')
    chooseLanguage('Python 3')
    expect((screen.getByLabelText('소스 코드') as HTMLTextAreaElement).value).toBe('print(5)')
    chooseLanguage('JavaScript')
    fireEvent.click(screen.getByRole('button', { name: '제출' }))
    await waitFor(() => expect(judgeApi.submit).toHaveBeenCalledWith('1001', 'javascript', 'const answer = 5; console.log(answer);'))
  })
  it('allows editing but blocks submission of a language unsupported by the judge', async () => {
    open('/education/algorithms/problems/1001')
    await screen.findByLabelText('소스 코드')
    chooseLanguage('JavaScript')
    expect((screen.getByRole('button', { name: '제출' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/채점 서버는 선택한 언어를 아직 지원하지 않습니다/)).toBeTruthy()
    expect(judgeApi.submit).not.toHaveBeenCalled()
  })
  it('prevents unverified accounts from submitting', async () => {
    vi.mocked(useAuth).mockReturnValue({ isLoggedIn: true, user: { id: 1, verified: false } as UserData } as ReturnType<typeof useAuth>)
    open('/education/algorithms/problems/1001')
    await screen.findByLabelText('소스 코드')
    expect(screen.getByRole('link', { name: '이메일 인증 후 제출하기' }).getAttribute('href')).toBe('/email-verification')
    expect(judgeApi.submit).not.toHaveBeenCalled()
  })
  it('retains source and shows an honest request failure', async () => {
    vi.mocked(judgeApi.submit).mockRejectedValue(new Error('offline'))
    open('/education/algorithms/problems/1001')
    fireEvent.change(await screen.findByLabelText('소스 코드'), { target: { value: 'print(5)' } })
    fireEvent.click(screen.getByRole('button', { name: '제출' }))
    await screen.findByRole('alert')
    expect((screen.getByLabelText('소스 코드') as HTMLTextAreaElement).value).toBe('print(5)')
    expect(screen.queryByText('맞았습니다')).toBeNull()
    await waitFor(() => expect((screen.getByRole('button', { name: '제출' }) as HTMLButtonElement).disabled).toBe(false))
  })
})
