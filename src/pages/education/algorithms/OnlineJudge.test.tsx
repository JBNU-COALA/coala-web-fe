import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '@/auth/AuthContext'
import type { UserData } from '@/api/auth'
import { AlgorithmsPage } from './OnlineJudge'
import { judgeApi } from '@/api/judge'

vi.mock('@/api/judge', async (original) => ({ ...await original<typeof import('@/api/judge')>(), judgeApi: { problems: vi.fn(), problem: vi.fn(), submit: vi.fn(), run: vi.fn(), submission: vi.fn(), submissions: vi.fn() } }))
vi.mock('@/auth/AuthContext', () => ({ useAuth: vi.fn() }))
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
  it('keeps code, language and input when opening and closing the problem dialog', async () => {
    open('/education/algorithms/problems/1001')
    fireEvent.change(await screen.findByLabelText('소스 코드'), { target: { value: 'print(42)' } })
    fireEvent.change(screen.getByLabelText('입력'), { target: { value: '' } })
    const expand = screen.getByText('문제 보며 풀기', { selector: 'button' })
    fireEvent.click(expand)
    const dialog = screen.getByLabelText('문제 보며 풀기', { selector: 'dialog' }) as HTMLDialogElement
    expect(dialog.open).toBe(true)
    expect(dialog.textContent).toContain('두 정수를 더하세요.')
    expect(dialog.textContent).toContain('예제 입력 1')
    expect(screen.getAllByLabelText('소스 코드')).toHaveLength(1)
    expect((screen.getByLabelText('소스 코드') as HTMLTextAreaElement).value).toBe('print(42)')
    chooseLanguage('C++17')
    fireEvent.change(screen.getByLabelText('소스 코드'), { target: { value: 'int main() {}' } })
    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    expect(dialog.open).toBe(true)
    expect(dialog.classList.contains('is-closing')).toBe(true)
    await waitFor(() => expect(dialog.open).toBe(false))
    expect((screen.getByLabelText('입력') as HTMLTextAreaElement).value).toBe('')
    expect((screen.getByLabelText('소스 코드') as HTMLTextAreaElement).value).toBe('int main() {}')
    expect(document.activeElement).toBe(expand)
    fireEvent.click(expand)
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    await waitFor(() => expect(dialog.open).toBe(false))
    chooseLanguage('Python 3')
    expect((screen.getByLabelText('소스 코드') as HTMLTextAreaElement).value).toBe('print(42)')
  })
  it('keeps resized panels when moving the workspace into and out of the dialog', async () => {
    open('/education/algorithms/problems/1001')
    await screen.findByLabelText('소스 코드')
    const dimensions = [
      ['코드와 입출력 너비 조절', 'ArrowRight', '64'],
      ['입력과 출력 높이 조절', 'ArrowUp', '48'],
      ['편집 영역 높이 조절', 'ArrowDown', '552'],
    ]
    for (const [label, key] of dimensions) fireEvent.keyDown(screen.getByLabelText(label), { key })
    fireEvent.click(screen.getByText('문제 보며 풀기', { selector: 'button' }))
    for (const [label, , value] of dimensions) expect(screen.getByLabelText(label).getAttribute('aria-valuenow')).toBe(value)
    fireEvent.keyDown(screen.getByLabelText('문제와 풀이 너비 조절'), { key: 'ArrowRight' })
    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    await waitFor(() => expect((screen.getByLabelText('문제 보며 풀기', { selector: 'dialog' }) as HTMLDialogElement).open).toBe(false))
    for (const [label, , value] of dimensions) expect(screen.getByLabelText(label).getAttribute('aria-valuenow')).toBe(value)
    fireEvent.click(screen.getByText('문제 보며 풀기', { selector: 'button' }))
    expect(screen.getByLabelText('문제와 풀이 너비 조절').getAttribute('aria-valuenow')).toBe('34')
  })
  it('expands and collapses help and explanation independently', async () => {
    vi.mocked(judgeApi.problem).mockResolvedValue({ ...problem, learning: {
      trackId: 'basic', trackTitle: '기초', level: 1, goal: '덧셈 연습', hint: '두 수를 더하세요.', explanation: '합을 출력합니다.',
    } })
    open('/education/algorithms/problems/1001')
    for (const title of ['도움말 보기', '풀이 해설 보기']) {
      const toggle = await screen.findByRole('button', { name: title })
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
      fireEvent.click(toggle)
      expect(toggle.getAttribute('aria-expanded')).toBe('true')
      expect(document.getElementById(toggle.getAttribute('aria-controls')!)?.getAttribute('aria-hidden')).toBe('false')
      fireEvent.click(toggle)
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
    }
  })
  it('prefills sample one, executes edited input and keeps running separate from grading', async () => {
    const queued = { id: 'run', problemId: '1001', title: problem.title, language: 'python', executionMode: 'RUN' as const,
      verdict: 'QUEUED', diagnostic: '', stdout: '', createdAt: '', finishedAt: null }
    vi.mocked(judgeApi.run).mockResolvedValue(queued)
    vi.mocked(judgeApi.submission).mockResolvedValue({ ...queued, verdict: 'OK', stdout: '<b>9</b>\n', version: 1 })
    const { container } = open('/education/algorithms/problems/1001')
    const input = await screen.findByRole('textbox', { name: '입력' })
    expect((input as HTMLTextAreaElement).value).toBe('2 3')
    fireEvent.change(input, { target: { value: '4 5\n' } })
    fireEvent.change(screen.getByLabelText('소스 코드'), { target: { value: 'print(input())' } })
    fireEvent.click(screen.getByRole('button', { name: '실행' }))
    await screen.findByText('실행 완료')
    expect(judgeApi.run).toHaveBeenCalledWith('1001', 'python', 'print(input())', '4 5\n')
    expect(judgeApi.submit).not.toHaveBeenCalled()
    expect(screen.getByLabelText('실행 출력').textContent).toBe('<b>9</b>\n')
    expect(container.querySelector('.judge-output-panel b')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '예제 1 불러오기' }))
    expect((input as HTMLTextAreaElement).value).toBe('2 3')
    expect(screen.queryByLabelText('실행 출력')).toBeNull()
    fireEvent.change(input, { target: { value: '' } })
    expect((input as HTMLTextAreaElement).value).toBe('')
  })
  it('retains edited input on execution failure and enforces the UTF-8 input limit', async () => {
    vi.mocked(judgeApi.run).mockRejectedValue(new Error('offline'))
    open('/education/algorithms/problems/1001')
    const input = await screen.findByRole('textbox', { name: '입력' })
    fireEvent.change(input, { target: { value: '가'.repeat(11000) } })
    fireEvent.click(screen.getByRole('button', { name: '실행' }))
    await screen.findByText('입력은 32KB 이하로 작성해 주세요.')
    expect(judgeApi.run).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: 'custom input' } })
    fireEvent.click(screen.getByRole('button', { name: '실행' }))
    await screen.findByRole('alert')
    expect((input as HTMLTextAreaElement).value).toBe('custom input')
    expect(screen.queryByText('실행 완료')).toBeNull()
  })
  it('paginates the full catalog and restarts the page on search', async () => {
    vi.mocked(judgeApi.problems).mockResolvedValue({
      available: true,
      problems: Array.from({ length: 1020 }, (_, index) => ({
        id: `exercise-${index + 1}`,
        title: `연습 문제 ${index + 1}`,
      })),
    })
    open('/education/algorithms?track=all')
    await screen.findByText('문제 1,020개')
    expect(screen.getByRole('link', { name: '연습 문제 20' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: '연습 문제 21' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '다음 페이지' }))
    expect(screen.getByRole('link', { name: '연습 문제 21' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: '연습 문제 20' })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: '문제 검색' }), { target: { value: 'exercise-1' } })
    expect(screen.getByRole('link', { name: '연습 문제 1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '1페이지' }).getAttribute('aria-current')).toBe('page')
  })
  it('combines tier, stage, algorithm and data-structure filters independently', async () => {
    vi.mocked(judgeApi.problems).mockResolvedValue({
      available: true,
      tracks: [{ id: 'graph', title: '그래프 탐색', description: '인접 정점을 봅니다.' }],
      concepts: [
        { id: 'bfs', title: '너비 우선 탐색', kind: 'ALGORITHM' },
        { id: 'queue', title: '큐', kind: 'DATA_STRUCTURE' },
        { id: 'deque', title: '덱', kind: 'DATA_STRUCTURE' },
      ],
      problems: [
        { id: 'together', title: '교집합 문제', trackId: 'graph', difficulty: { tier: 'ADVANCED', stage: 3 }, conceptIds: ['bfs', 'queue'] },
        { id: 'other-ds', title: '다른 구조 문제', trackId: 'graph', difficulty: { tier: 'ADVANCED', stage: 3 }, conceptIds: ['bfs', 'deque'] },
        { id: 'other-stage', title: '다른 단계 문제', trackId: 'graph', difficulty: { tier: 'ADVANCED', stage: 2 }, conceptIds: ['bfs', 'queue'] },
        { id: 'other-tier', title: '다른 등급 문제', trackId: 'graph', difficulty: { tier: 'BASIC', stage: 3 }, conceptIds: ['bfs', 'queue'] },
        { id: 'only-ds', title: '구조만 있는 문제', trackId: 'graph', difficulty: { tier: 'ADVANCED', stage: 3 }, conceptIds: ['queue'] },
      ],
    })
    open('/education/algorithms?track=graph&tier=ADVANCED&stage=3')
    await screen.findByRole('link', { name: '교집합 문제' })
    expect(screen.queryByRole('link', { name: '다른 단계 문제' })).toBeNull()
    expect(screen.queryByRole('link', { name: '다른 등급 문제' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^알고리즘:/ }))
    fireEvent.click(screen.getByRole('option', { name: '너비 우선 탐색' }))
    expect(screen.queryByRole('link', { name: '구조만 있는 문제' })).toBeNull()
    expect(screen.getByRole('link', { name: '다른 구조 문제' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^자료구조:/ }))
    fireEvent.click(screen.getByRole('option', { name: '큐' }))
    expect(screen.queryByRole('link', { name: '다른 구조 문제' })).toBeNull()
    expect(screen.getByRole('link', { name: '교집합 문제' })).toBeTruthy()
  })
  it('shows five levels per tier and resumes the selected topic at the first unsolved problem', async () => {
    vi.mocked(judgeApi.problems).mockResolvedValue({
      available: true,
      tracks: [
        { id: 'arrays', title: '배열', description: '구간을 다룹니다.' },
        { id: 'graphs', title: '그래프', description: '정점을 탐색합니다.' },
      ],
      problems: [
        { ...problem, trackId: 'arrays', level: 5, solved: true },
        { id: 'next', title: '다음 문제', trackId: 'arrays', level: 10, goal: '누적합' },
        { id: 'last', title: '마지막 문제', trackId: 'arrays', level: 15 },
        { id: 'walk', title: '정점 걷기', trackId: 'graphs', level: 1 },
      ],
    })
    open('/education/algorithms?track=arrays')
    await screen.findByRole('progressbar', { name: '3문제 중 1문제 해결' })
    for (const [name, tier] of [[problem.title, 'Basic'], ['다음 문제', 'Intermediate'], ['마지막 문제', 'Advanced']]) {
      const problemLink = within(screen.getByRole('link', { name }))
      expect(problemLink.getByText(tier)).toBeTruthy()
      expect(problemLink.getByText('5')).toBeTruthy()
    }
    expect(screen.getByRole('link', { name: '이어서 풀기' }).getAttribute('href')).toBe('/education/algorithms/problems/next')
    fireEvent.change(screen.getByRole('searchbox', { name: '문제 검색' }), { target: { value: '누적합' } })
    expect(screen.getByRole('link', { name: '다음 문제' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: '마지막 문제' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^학습 주제:/ }))
    fireEvent.click(screen.getByRole('option', { name: '그래프' }))
    expect(await screen.findByRole('link', { name: '정점 걷기' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: '다음 문제' })).toBeNull()
  })

  it('loads database problems and submits source with the selected language', async () => {
    open('/education/algorithms')
    fireEvent.click(await screen.findByRole('link', { name: '두 수의 합' }))
    const source = await screen.findByLabelText('소스 코드')
    fireEvent.change(source, { target: { value: 'print(sum(map(int,input().split())))' } })
    fireEvent.click(screen.getByRole('button', { name: '제출' }))
    await screen.findByRole('heading', { name: '내 제출' })
    expect(screen.queryByLabelText('소스 코드')).toBeNull()
    expect(judgeApi.submit).toHaveBeenCalledWith('1001', 'python', 'print(sum(map(int,input().split())))')
  })
  it('moves grading to submission history and updates it from the shared SSE signal', async () => {
    const queued = { id: 'progress', problemId: '1001', title: problem.title, language: 'python', verdict: 'QUEUED', stage: 'QUEUED',
      completedCases: 0, totalCases: 2, progress: 0, version: 0, diagnostic: '', createdAt: '2026-11-29T00:00:00', finishedAt: null }
    vi.mocked(judgeApi.submit).mockResolvedValue(queued)
    vi.mocked(judgeApi.submissions).mockResolvedValue([{ ...queued, verdict: 'RUNNING', stage: 'TESTING', completedCases: 1, progress: 50, version: 2 }])
    open('/education/algorithms/problems/1001')
    fireEvent.change(await screen.findByLabelText('소스 코드'), { target: { value: 'print(5)' } })
    fireEvent.click(screen.getByRole('button', { name: '제출' }))
    const progress = await screen.findByRole('progressbar', { name: '채점 진행률' })
    expect(progress.getAttribute('value')).toBe('1')
    expect(progress.getAttribute('max')).toBe('2')
    expect(screen.queryByRole('button', { name: '제출' })).toBeNull()
    expect(screen.queryByLabelText('소스 코드')).toBeNull()
    vi.mocked(judgeApi.submissions).mockResolvedValue([{ ...queued, verdict: 'WRONG_ANSWER', stage: 'FINISHED', completedCases: 1, progress: 50, version: 3 }])
    fireEvent(window, new Event('coala:judge-progress'))
    await screen.findByText('틀렸습니다')
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.getByRole('heading', { name: '내 제출' })).toBeTruthy()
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
