import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { Pagination } from '@/components/ui/Pagination'
import { Icon } from '@/components/ui/Icon'
import { SelectControl } from '@/components/ui/SelectControl'
import { usePagination } from '@/hooks/usePagination'
import { useScrollReveal } from '@/hooks/useScrollReveal'
import { judgeApi, type JudgeConcept, type JudgeProblemSummary } from '@/api/judge'
import { useCtfResource } from '../hacking/useCtfResource'
import { CtfResourceState } from '../hacking/CtfUi'
import { base, tiers, tierOrder, stages, getDifficulty, levelLabel } from './curriculumDifficulty'
import './judge-catalog.css'

export function JudgeProblems() {
  const { isLoggedIn } = useAuth()
  const [params, setParams] = useSearchParams()
  const [revision, setRevision] = useState(0)
  const resource = useCtfResource(judgeApi.problems, revision)
  const catalog = useMemo(() => {
    const tracks = resource.data?.tracks ?? []
    const concepts = resource.data?.concepts ?? []
    const titles = new Map(concepts.map(({ id, title }) => [id, title]))
    return {
      tracks,
      concepts,
      trackTitles: new Map(tracks.map(({ id, title }) => [id, title])),
      problems: (resource.data?.problems ?? []).map((problem) => ({
        problem,
        difficulty: getDifficulty(problem),
        searchText: [problem.id, problem.title, problem.goal, ...(problem.conceptIds ?? []).map((id) => titles.get(id))].join(' ').toLowerCase(),
      })),
    }
  }, [resource.data])
  const { tracks } = catalog
  const selected = params.get('track')
  const track = selected === 'all' ? undefined : tracks.find((item) => item.id === selected) ?? tracks[0]
  const topicRows = useMemo(() => track ? catalog.problems.filter(({ problem }) => problem.trackId === track.id) : catalog.problems, [catalog, track])
  const topicConcepts = useMemo(() => {
    const usedConcepts = new Set(topicRows.flatMap(({ problem }) => problem.conceptIds ?? []))
    return catalog.concepts.filter((concept) => usedConcepts.has(concept.id))
  }, [catalog, topicRows])
  const algorithms = useMemo(() => topicConcepts.filter((concept) => concept.kind === 'ALGORITHM'), [topicConcepts])
  const structures = useMemo(() => topicConcepts.filter((concept) => concept.kind === 'DATA_STRUCTURE'), [topicConcepts])
  const tier = tierOrder.find((item) => item === params.get('tier')) ?? ''
  const stage = stages.find((item) => String(item) === params.get('stage')) ?? ''
  const algorithm = algorithms.find((concept) => concept.id === params.get('algorithm'))?.id ?? ''
  const structure = structures.find((concept) => concept.id === params.get('structure'))?.id ?? ''
  const search = params.get('q') ?? ''
  const keyword = search.trim().toLowerCase()
  const rows = useMemo(() => topicRows.filter(({ problem, difficulty, searchText }) => {
    const conceptIds = problem.conceptIds ?? []
    return (!tier || difficulty?.tier === tier) && (!stage || difficulty?.stage === stage)
      && (!algorithm || conceptIds.includes(algorithm)) && (!structure || conceptIds.includes(structure))
      && searchText.includes(keyword)
  }), [topicRows, tier, stage, algorithm, structure, keyword])
  const pagination = usePagination(rows, JSON.stringify([selected, tier, stage, algorithm, structure, keyword]), 20)
  const revealRef = useScrollReveal(`${pagination.page}:${params.toString()}:${pagination.pageItems.map(({ problem }) => problem.id).join(',')}`, '.judge-problem-list > li')
  const solved = useMemo(() => topicRows.filter(({ problem }) => problem.solved).length, [topicRows])
  const filtered = keyword || tier || stage || algorithm || structure
  const next = !filtered && track && topicRows.find(({ problem }) => !problem.solved)?.problem
  function setFilter(name: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(name, value)
    else updated.delete(name)
    if (name === 'track') {
      updated.delete('algorithm')
      updated.delete('structure')
      updated.delete('q')
    }
    setParams(updated, { replace: true })
  }
  function resetFilters() {
    const updated = new URLSearchParams(params)
    for (const key of ['tier', 'stage', 'algorithm', 'structure', 'q']) updated.delete(key)
    updated.set('track', 'all')
    setParams(updated, { replace: true })
  }
  return <section ref={revealRef} className="judge-catalog" aria-label="알고리즘 문제 목록">
    <div className="judge-banner"><picture><source media="(max-width: 640px)" srcSet="/coala-algorithms.webp" /><img src="/coala-algorithms-wide.webp" alt="코알라 알고리즘" width={1774} height={507} /></picture></div>
    <header className="judge-catalog-heading">
      <h2>문제 목록</h2>
      {resource.data && <span>전체 {catalog.problems.length.toLocaleString('ko-KR')}문제</span>}
    </header>
    <CtfResourceState {...resource} retry={() => setRevision((n) => n + 1)} />
    {resource.data && <>
      {!resource.data.available && <p className="education-message">채점 서버를 준비 중입니다. 문제와 입출력 예제를 먼저 살펴보세요.</p>}
      <section className="judge-catalog-filters" aria-label="문제 필터">
        <div className="judge-catalog-filter-heading"><h3>문제 필터</h3><button type="button" className="judge-catalog-reset judge-catalog-reset-icon" aria-label="필터 초기화" title="필터 초기화" onClick={resetFilters} disabled={!track && !filtered && !search}><Icon name="refresh" size={18} /></button></div>
        <div className="judge-catalog-primary">
          {!!tracks.length && <div className="judge-filter-field"><span>학습 주제</span><SelectControl label="학습 주제" value={track?.id ?? 'all'} onChange={(value) => setFilter('track', value)} options={[{ value: 'all', label: '전체 문제' }, ...tracks.map((item) => ({ value: item.id, label: item.title }))]} /></div>}
          <label className="judge-catalog-search">문제 검색<input type="search" placeholder="문제 번호나 제목 또는 학습 개념 검색" value={search} onChange={(event) => setFilter('q', event.target.value)} /></label>
        </div>
        <div className="judge-catalog-facets">
          <fieldset><legend>난이도</legend><div className="judge-catalog-pair">
            <div className="judge-filter-field"><span>등급</span><SelectControl label="등급" value={tier} onChange={(value) => setFilter('tier', value)} options={[{ value: '', label: '전체 등급' }, ...tierOrder.map((item) => ({ value: item, label: tiers[item] }))]} /></div>
            <div className="judge-filter-field"><span>레벨</span><SelectControl label="레벨" value={String(stage)} onChange={(value) => setFilter('stage', value)} options={[{ value: '', label: '전체 레벨' }, ...stages.map((item) => ({ value: String(item), label: String(item) }))]} /></div>
          </div></fieldset>
          {!!catalog.concepts.length && <fieldset><legend>학습 개념</legend><div className="judge-catalog-pair">
            <ConceptSelect label="알고리즘" items={algorithms} value={algorithm} onChange={(value) => setFilter('algorithm', value)} />
            <ConceptSelect label="자료구조" items={structures} value={structure} onChange={(value) => setFilter('structure', value)} />
          </div></fieldset>}
        </div>
      </section>
      {track && <section className="judge-track-summary" aria-label={track.title}>
        <div><h3>{track.title}</h3><p>{track.description}</p></div>
        {isLoggedIn && <div className="judge-progress">
          <label htmlFor="judge-track-progress">{topicRows.length}문제 중 {solved}문제 해결</label>
          <progress id="judge-track-progress" max={Math.max(1, topicRows.length)} value={solved} />
        </div>}
        {next && isLoggedIn && solved > 0 && <Link className="education-text-link" to={`${base}/problems/${next.id}`}>이어서 풀기</Link>}
      </section>}
      <div className="judge-catalog-results" role="status"><p>문제 {rows.length.toLocaleString('ko-KR')}개</p>{rows.length > 0 && <span>{(pagination.page - 1) * 20 + 1}–{Math.min(pagination.page * 20, rows.length)}번째 문제</span>}</div>
      {rows.length > 0 && <>
        <ul className="judge-problem-list">
          {pagination.pageItems.map(({ problem }) => <ProblemRow key={problem.id} problem={problem} trackTitle={!track ? catalog.trackTitles.get(problem.trackId ?? '') : undefined} showProgress={isLoggedIn} />)}
        </ul>
        <Pagination page={pagination.page} pageCount={pagination.pageCount} onChange={pagination.setPage} />
      </>}
      {!rows.length && <div className="judge-catalog-empty"><p>{filtered ? '조건에 맞는 문제가 없습니다.' : '등록된 문제가 없습니다.'}</p>{filtered && <button type="button" className="judge-catalog-reset" onClick={resetFilters}>전체 문제 보기</button>}</div>}
    </>}
  </section>
}

function ConceptSelect({ label, items, value, onChange }: { label: string; items: JudgeConcept[]; value: string; onChange: (value: string) => void }) {
  return <div className="judge-filter-field"><span>{label}</span><SelectControl label={label} value={value} onChange={onChange} options={[{ value: '', label: `전체 ${label}` }, ...items.map((item) => ({ value: item.id, label: item.title }))]} /></div>
}

function ProblemRow({ problem, trackTitle, showProgress }: { problem: JudgeProblemSummary; trackTitle?: string; showProgress: boolean }) {
  const difficulty = getDifficulty(problem)
  const label = `judge-title-${problem.id}`
  const level = `judge-level-${problem.id}`
  const goal = `judge-goal-${problem.id}`
  const status = `judge-status-${problem.id}`
  const context = [trackTitle, problem.goal].filter(Boolean).join(' / ')
  return <li>
    <Link className="judge-problem-link" to={`${base}/problems/${problem.id}`} aria-labelledby={label}
      aria-describedby={[level, context && goal, showProgress && status].filter(Boolean).join(' ')}>
      <span id={level} className="judge-level">{difficulty ? <><span>{tiers[difficulty.tier]}</span><strong>{difficulty.stage}</strong></> : levelLabel(difficulty)}</span>
      <span className="judge-problem-label"><strong id={label}>{problem.title}</strong>
        {context && <small id={goal}>{context}</small>}
      </span>
      {showProgress && <span id={status} className={problem.solved ? 'judge-ac' : 'judge-unsolved'}><span className="judge-status-dot" aria-hidden="true" />{problem.solved ? 'Solved' : 'Unsolved'}</span>}
    </Link>
  </li>
}
