import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { judgeApi } from '@/api/judge'
import { useAuth } from '@/auth/AuthContext'
import { JudgeProblems } from './JudgeCurriculum'

vi.mock('@/api/judge', () => ({ judgeApi: { problems: vi.fn() } }))
vi.mock('@/auth/AuthContext', () => ({ useAuth: vi.fn() }))

const catalog: Awaited<ReturnType<typeof judgeApi.problems>> = {
  available: true,
  tracks: [
    { id: 'arrays', title: '배열', description: '배열의 구간을 다룹니다.' },
    { id: 'graphs', title: '그래프', description: '정점 사이의 경로를 탐색합니다.' },
  ],
  concepts: [
    { id: 'prefix', title: '누적합', kind: 'ALGORITHM' },
    { id: 'bfs', title: '너비 우선 탐색', kind: 'ALGORITHM' },
    { id: 'array', title: '배열', kind: 'DATA_STRUCTURE' },
    { id: 'queue', title: '큐', kind: 'DATA_STRUCTURE' },
  ],
  problems: [
    { id: 'sum', title: '구간의 합', trackId: 'arrays', difficulty: { tier: 'BASIC', stage: 1 }, conceptIds: ['prefix', 'array'], solved: true },
    { id: 'window', title: '이동 구간', trackId: 'arrays', difficulty: { tier: 'BASIC', stage: 1 }, conceptIds: ['prefix', 'array'] },
    { id: 'walk', title: '정점 걷기', trackId: 'graphs', difficulty: { tier: 'BASIC', stage: 1 }, conceptIds: ['bfs', 'queue'] },
    { id: 'depth', title: '먼 길 찾기', trackId: 'graphs', difficulty: { tier: 'ADVANCED', stage: 5 }, conceptIds: ['bfs', 'queue'] },
  ],
}

function LocationControls() {
  const location = useLocation()
  const navigate = useNavigate()
  return <><output data-testid="search">{location.search}</output><button onClick={() => navigate('?track=all&q=큐')}>저장된 검색 열기</button></>
}

function open(search = '?track=arrays') {
  return render(<MemoryRouter initialEntries={[`/education/algorithms/problems${search}`]}><JudgeProblems /><LocationControls /></MemoryRouter>)
}

function searchParams() {
  return new URLSearchParams(screen.getByTestId('search').textContent ?? '')
}

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({ isLoggedIn: true } as ReturnType<typeof useAuth>)
  vi.mocked(judgeApi.problems).mockReset().mockResolvedValue(catalog)
})
afterEach(cleanup)

describe('problem catalog filters', () => {
  it('restores a saved search with independent difficulty and concept filters', async () => {
    open('?track=arrays&tier=BASIC&stage=1&algorithm=prefix&structure=array&q=이동')
    await screen.findByRole('link', { name: '이동 구간' })
    expect(screen.queryByRole('link', { name: '구간의 합' })).toBeNull()
    expect((screen.getByRole('searchbox', { name: '문제 검색' }) as HTMLInputElement).value).toBe('이동')
    expect((screen.getByRole('combobox', { name: '등급' }) as HTMLSelectElement).value).toBe('BASIC')
    expect((screen.getByRole('combobox', { name: '레벨' }) as HTMLSelectElement).value).toBe('1')
    expect((screen.getByRole('combobox', { name: '알고리즘' }) as HTMLSelectElement).value).toBe('prefix')
    expect((screen.getByRole('combobox', { name: '자료구조' }) as HTMLSelectElement).value).toBe('array')
    fireEvent.change(screen.getByRole('searchbox', { name: '문제 검색' }), { target: { value: '구간' } })
    expect(screen.getByRole('link', { name: '구간의 합' })).toBeTruthy()
    expect(searchParams().get('q')).toBe('구간')
    expect(judgeApi.problems).toHaveBeenCalledTimes(1)
  })

  it('updates search and concept results when opening another saved URL', async () => {
    open('?track=arrays&q=이동')
    await screen.findByRole('link', { name: '이동 구간' })
    fireEvent.click(screen.getByRole('button', { name: '저장된 검색 열기' }))
    expect((screen.getByRole('searchbox', { name: '문제 검색' }) as HTMLInputElement).value).toBe('큐')
    expect(screen.getByRole('link', { name: '정점 걷기' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '먼 길 찾기' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: '이동 구간' })).toBeNull()
  })

  it('resets every catalog filter while preserving unrelated URL state', async () => {
    open('?track=graphs&tier=ADVANCED&stage=5&algorithm=bfs&structure=queue&q=먼&from=dashboard')
    await screen.findByRole('link', { name: '먼 길 찾기' })
    fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }))
    expect(Object.fromEntries(searchParams())).toEqual({ track: 'all', from: 'dashboard' })
    expect(screen.getByText('문제 4개')).toBeTruthy()
    for (const problem of catalog.problems) expect(screen.getByRole('link', { name: problem.title })).toBeTruthy()
    expect((screen.getByRole('button', { name: '필터 초기화' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('clears topic-specific concepts and search while retaining difficulty when switching topics', async () => {
    open('?track=arrays&tier=BASIC&stage=1&algorithm=prefix&structure=array&q=이동')
    await screen.findByRole('link', { name: '이동 구간' })
    fireEvent.change(screen.getByRole('combobox', { name: '학습 주제' }), { target: { value: 'graphs' } })
    expect(Object.fromEntries(searchParams())).toEqual({ track: 'graphs', tier: 'BASIC', stage: '1' })
    expect(screen.getByRole('link', { name: '정점 걷기' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: '먼 길 찾기' })).toBeNull()
    expect(screen.queryByRole('option', { name: '누적합' })).toBeNull()
    expect(within(screen.getByRole('combobox', { name: '자료구조' })).queryByRole('option', { name: '배열' })).toBeNull()
    expect((screen.getByRole('combobox', { name: '자료구조' }) as HTMLSelectElement).options).toHaveLength(2)
  })

  it('offers a way back to all problems after an empty search and preserves topic progress', async () => {
    open()
    await screen.findByRole('progressbar', { name: '2문제 중 1문제 해결' })
    expect(screen.getByRole('link', { name: '이어서 풀기' }).getAttribute('href')).toBe('/education/algorithms/problems/window')
    fireEvent.change(screen.getByRole('searchbox', { name: '문제 검색' }), { target: { value: 'no-such-problem' } })
    expect(screen.getByText('조건에 맞는 문제가 없습니다.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: '이어서 풀기' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '전체 문제 보기' }))
    expect(screen.getByText('문제 4개')).toBeTruthy()
    expect((screen.getByRole('searchbox', { name: '문제 검색' }) as HTMLInputElement).value).toBe('')
  })
})
