import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import client from '../../shared/api/client'
import { useAuth } from '../../shared/auth/AuthContext'
import { authReturnTo } from '../../shared/auth/returnTo'
import type { UserData } from '../../shared/api/auth'
import { EducationPage } from './EducationPage'
import { headerSubNavItems } from '../../navigation/navigationData'

vi.mock('../../shared/api/client', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }, resolveApiAssetUrl: (path: string) => path }))
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: vi.fn() }))
const problem = { id: 'web-cors', title: 'CORS Misconfig', category: 'web', difficulty: 'easy', points: 100, type: 'dynamic', solved: false }
const lesson = { id: 'w01', title: '리눅스 시작', goals: ['터미널 이해'], tools: ['Linux'], challenges: ['web-cors'], done: [], homework: '기록' }
const course = { id: 'hacking-first-year', subjectId: 'hacking', slug: 'first-year', title: '1학년', description: '첫 과정', content: '# 교육 문서', level: 'beginner', kind: 'TRACK', weeks: [lesson], completedLessons: [], published: true, version: 0 }
let solved = false
function AuthDestinationProbe() {
  const location = useLocation()
  return <p>{location.pathname} → {authReturnTo(location.state, '/portal')}</p>
}
function renderAt(path: string) { return render(<MemoryRouter initialEntries={[path]}><Routes>
  <Route path="/education/*" element={<EducationPage />} />
  <Route path="/login" element={<AuthDestinationProbe />} />
  <Route path="/email-verification" element={<AuthDestinationProbe />} />
</Routes></MemoryRouter>) }
function authenticated() { vi.mocked(useAuth).mockReturnValue({ isLoggedIn: true, user: { id: 2, nickname: '학습자', role: 'USER', verified: true } as UserData } as ReturnType<typeof useAuth>) }
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  solved = false
  vi.mocked(useAuth).mockReturnValue({ isLoggedIn: false, user: null } as ReturnType<typeof useAuth>)
  vi.mocked(client.get).mockReset().mockImplementation(async (path) => {
    let data: unknown
    if (path === '/api/education/subjects') data = [{ id: 'hacking', name: '해킹', topics: '보안 학습', courseCount: 10 }, { id: 'algorithms', name: '알고리즘', topics: '문제 해결', courseCount: 0 }]
    else if (path === '/jupyter/api/status') data = { available: false }
    else if (path === '/jupyter/api/session') data = { state: 'stopped' }
    else if (path === '/api/education/jupyter/gpu/status') data = { available: false, tiers: [] }
    else if (path === '/api/education/jupyter/gpu/jobs') data = []
    else if (path === '/api/education/subjects/algorithms/courses') data = []
    else if (path === '/api/education/algorithms/problems') data = { problems: [], available: true }
    else if (path === '/api/education/subjects/hacking/courses') data = [course, { ...course, id: 'guide', title: '교육 프로그램', kind: 'GUIDE' }]
    else if (path === '/api/education/courses/hacking-first-year') data = course
    else if (path === '/api/education/hacking/challenges') data = { challenges: [{ ...problem, solved }], count: 1 }
    else if (path === '/api/education/hacking/challenges/web-cors') data = { challenge: { ...problem, solved, description: '<script>not executable</script>', author: 'Coala', hints: ['힌트'], solve_count: 0, files: [], instance: { required: true, ttl_minutes: 30 } }, instance: null }
    else if (path === '/api/education/hacking/curriculum') data = { tracks: ['first-year', 'second-year', 'third-year', 'fourth-year', 'bob-prep', 'advanced'].map((slug) => ({ id: `hacking-${slug}`, slug, title: slug, weeks: [lesson] })) }
    else if (path === '/api/education/hacking/instances') data = { instances: [] }
    else if (path === '/api/education/hacking/scoreboard') data = { scoreboard: [] }
    else throw new Error(`Unexpected URL ${path}`)
    return { data }
  })
  vi.mocked(client.post).mockReset().mockImplementation(async () => { solved = true; return { data: { correct: true, solved: true } } })
  vi.mocked(client.put).mockReset().mockResolvedValue({ data: {} })
  vi.mocked(client.delete).mockReset().mockResolvedValue({ data: { state: 'stopping' } })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
describe('database-backed education', () => {
  it.each([
    '/education/hacking/challenges',
    '/education/hacking/curriculum',
    '/education/hacking/scoreboard',
    '/education/hacking/instances',
    '/education/algorithms',
    '/education/subjects/custom',
    '/education/courses/hacking-first-year',
  ])('shows only one failure state on %s when all requests fail', async (path) => {
    authenticated()
    vi.mocked(client.get).mockRejectedValue(new Error('offline'))
    renderAt(path)
    await screen.findByRole('alert', {}, { timeout: 5000 })
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: '다시 불러오기' })).toHaveLength(1)
  })
  it('loads subjects and counts from the backend without CTF-specific requests', async () => {
    renderAt('/education')
    await screen.findByRole('heading', { name: '해킹' })
    expect(screen.getByText('10개 과정')).toBeTruthy()
    expect(client.get).toHaveBeenCalledTimes(1)
    expect(headerSubNavItems.education?.[0].children?.every((item) => item.path.startsWith('/education/hacking/'))).toBe(true)
    expect(screen.getByRole('link', { name: /Jupyter 노트북/ }).getAttribute('href')).toBe('/education/jupyter')
  })
  it('keeps the launch button visible and rechecks the connection when requested', async () => {
    authenticated()
    const get = vi.mocked(client.get).getMockImplementation()!
    renderAt('/education/jupyter')
    expect(await screen.findByRole('heading', { name: 'Jupyter 노트북', level: 1 })).toBeTruthy()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'JupyterLab 실행' }).disabled).toBe(true)
    expect(await screen.findByText('Jupyter 서버 연결이 완료되면 실행할 수 있습니다.')).toBeTruthy()
    vi.mocked(client.get).mockImplementation((path, config) => path === '/jupyter/api/status'
      ? Promise.resolve({ data: { available: true } }) : get(path, config))
    fireEvent.click(screen.getByRole('button', { name: '상태 다시 확인' }))
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'JupyterLab 실행' }).disabled).toBe(false))
  })
  it.each([
    '/education/jupyter?session=expired#workspace',
    '/education/hacking/instances?view=active#details',
    '/education/algorithms/submissions?page=2#history',
  ])('sends a guest to login with the full private destination (%s)', async (path) => {
    renderAt(path)
    await screen.findByText(`/login → ${path}`)
    expect(client.post).not.toHaveBeenCalled()
  })
  it('keeps the full Jupyter path when email verification is required', async () => {
    vi.mocked(useAuth).mockReturnValue({ isLoggedIn: true, user: { id: 2, email: 'user@example.test', verified: false } as UserData } as ReturnType<typeof useAuth>)
    renderAt('/education/jupyter?session=expired#workspace')
    await screen.findByText('/email-verification → /education/jupyter?session=expired#workspace')
  })
  it('requests a notebook from the same-origin gateway and rejects an unexpected launch URL', async () => {
    authenticated()
    const get = vi.mocked(client.get).getMockImplementation()!
    vi.mocked(client.get).mockImplementation((path, config) => path === '/jupyter/api/status'
      ? Promise.resolve({ data: { available: true } }) : get(path, config))
    vi.mocked(client.post).mockResolvedValue({ data: { state: 'ready', url: 'https://elsewhere.example/lab' } })
    renderAt('/education/jupyter')
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'JupyterLab 실행' }).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'JupyterLab 실행' }))
    await screen.findByRole('alert')
    expect(client.post).toHaveBeenCalledWith('/jupyter/api/session', null, expect.any(Object))
  })
  it('shows a stop control beside the running notebook and refreshes after shutdown', async () => {
    authenticated()
    const get = vi.mocked(client.get).getMockImplementation()!
    const url = `/jupyter/runtime/${'a'.repeat(48)}/lab`
    vi.mocked(client.get).mockImplementation((path, config) => {
      if (path === '/jupyter/api/status') return Promise.resolve({ data: { available: true } })
      if (path === '/jupyter/api/session') return Promise.resolve({ data: vi.mocked(client.delete).mock.calls.length
        ? { state: 'stopped' } : { state: 'ready', url } })
      return get(path, config)
    })
    renderAt('/education/jupyter')
    const open = await screen.findByRole('link', { name: 'JupyterLab 열기' })
    expect(open.getAttribute('href')).toBe(url)
    fireEvent.click(within(open.parentElement!).getByRole('button', { name: '노트북 종료' }))
    const dialog = await screen.findByRole('dialog', { name: '노트북을 종료할까요?' })
    fireEvent.click(within(dialog).getByRole('button', { name: '노트북 종료' }))
    await screen.findByRole('button', { name: 'JupyterLab 실행' })
    expect(client.delete).toHaveBeenCalledWith('/jupyter/api/session')
  })
  it('keeps algorithms separate and displays the database empty state', async () => {
    const view = renderAt('/education/algorithms')
    await screen.findByText('등록된 문제가 없습니다.')
    view.unmount()
    renderAt('/education/algorithms/courses')
    await screen.findByText('등록된 과정이 없습니다.')
    expect(screen.getByRole('heading', { name: '알고리즘', level: 1 })).toBeTruthy()
    expect(vi.mocked(client.get).mock.calls.some(([path]) => path?.includes('/hacking/'))).toBe(false)
  })
  it('loads challenges publicly and offers the existing Coala login only', async () => {
    renderAt('/education/hacking/challenges')
    await screen.findByRole('link', { name: 'CORS Misconfig' })
    expect(screen.queryByRole('link', { name: '로그인' })).toBeNull()
    expect(screen.queryByText('별도 CTF 실습 계정')).toBeNull()
  })
  it('uses Coala authentication for submissions and refreshes solved state', async () => {
    authenticated(); renderAt('/education/hacking/challenges/web-cors')
    await screen.findByRole('heading', { name: 'CORS Misconfig' })
    fireEvent.change(screen.getByLabelText('플래그'), { target: { value: 'school{test-only}' } })
    fireEvent.click(screen.getByRole('button', { name: '제출' }))
    await screen.findByText('정답입니다. 문제를 해결했습니다.')
    expect(client.post).toHaveBeenCalledWith('/api/education/hacking/submit', { challenge_id: 'web-cors', flag: 'school{test-only}' }, expect.any(Object))
    expect(document.querySelector('script')).toBeNull()
  })
  it('uses all six backend tracks and related guide documents', async () => {
    renderAt('/education/hacking/curriculum')
    await screen.findByRole('tab', { name: 'bob-prep' })
    expect(screen.getAllByRole('tab')).toHaveLength(6)
    expect(await screen.findByRole('link', { name: /교육 프로그램/ })).toBeTruthy()
  })
  it('persists lesson completion through the course progress API', async () => {
    authenticated(); renderAt('/education/courses/hacking-first-year')
    await screen.findByRole('checkbox', { name: '학습 완료' })
    fireEvent.click(screen.getByRole('checkbox', { name: '학습 완료' }))
    await waitFor(() => expect(client.put).toHaveBeenCalledWith('/api/education/courses/hacking-first-year/progress/w01', { completed: true }))
    await waitFor(() => expect((screen.getByRole('checkbox', { name: '학습 완료' }) as HTMLInputElement).checked).toBe(true))
  })
  it('does not fabricate subjects when the backend is unavailable', async () => {
    authenticated()
    vi.mocked(client.get).mockRejectedValue(new Error('offline'))
    renderAt('/education')
    await screen.findByRole('alert')
    expect(screen.queryByRole('heading', { name: '해킹' })).toBeNull()
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeTruthy()
  })
})
