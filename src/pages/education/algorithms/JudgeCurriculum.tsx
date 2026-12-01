import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { Pagination } from '@/components/ui/Pagination'
import { usePagination } from '@/hooks/usePagination'
import { judgeApi, type JudgeConcept, type JudgeProblemSummary } from '@/api/judge'
import { useCtfResource } from '../hacking/useCtfResource'
import { CtfResourceState } from '../hacking/CtfUi'
import { base, tiers, tierOrder, stages, getDifficulty, levelLabel } from './curriculumDifficulty'

export function JudgeProblems() {
  const { isLoggedIn } = useAuth()
  const [params, setParams] = useSearchParams()
  const [revision, setRevision] = useState(0)
  const [search, setSearch] = useState('')
  const resource = useCtfResource(judgeApi.problems, revision)
  const problems = resource.data?.problems ?? []
  const tracks = resource.data?.tracks ?? []
  const concepts = resource.data?.concepts ?? []
  const titles = new Map(concepts.map(({ id, title }) => [id, title]))
  const selected = params.get('track')
  const track = selected === 'all' ? undefined : tracks.find((item) => item.id === selected) ?? tracks[0]
  const topicRows = track ? problems.filter((p) => p.trackId === track.id) : problems
  const usedConcepts = new Set(topicRows.flatMap((problem) => problem.conceptIds ?? []))
  const topicConcepts = concepts.filter((concept) => usedConcepts.has(concept.id))
  const tier = tierOrder.find((item) => item === params.get('tier')) ?? ''
  const stage = stages.find((item) => String(item) === params.get('stage')) ?? ''
  const algorithm = topicConcepts.find((c) => c.kind === 'ALGORITHM' && c.id === params.get('algorithm'))?.id ?? ''
  const structure = topicConcepts.find((c) => c.kind === 'DATA_STRUCTURE' && c.id === params.get('structure'))?.id ?? ''
  const keyword = search.trim().toLowerCase()
  const rows = topicRows.filter((p) => {
    const difficulty = getDifficulty(p)
    const conceptIds = p.conceptIds ?? []
    return (!tier || difficulty?.tier === tier) && (!stage || difficulty?.stage === stage)
      && (!algorithm || conceptIds.includes(algorithm)) && (!structure || conceptIds.includes(structure))
      && [p.id, p.title, p.goal, ...conceptIds.map((id) => titles.get(id))].join(' ').toLowerCase().includes(keyword)
  })
  const pagination = usePagination(rows, JSON.stringify([selected, tier, stage, algorithm, structure, keyword]), 20)
  const solved = topicRows.filter((p) => p.solved).length
  const filtered = keyword || tier || stage || algorithm || structure
  const next = !filtered && track && topicRows.find((p) => !p.solved)
  function setFilter(name: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(name, value)
    else updated.delete(name)
    setParams(updated, { replace: true })
  }
  return <>
    <div className="education-list-heading"><h2>{tracks.length ? '주제별 문제' : '문제 목록'}</h2></div>
    <div className="judge-banner"><picture>
      <source media="(max-width: 640px)" srcSet="/coala-algorithms.webp" width={1774} height={887} />
      <img src="/coala-algorithms-wide.webp" alt="Coala Algorithm — 코알라 알고리즘" width={1774} height={507} />
    </picture></div>
    <CtfResourceState {...resource} retry={() => setRevision((n) => n + 1)} />
    {resource.data && <>
      {!resource.data.available && <p className="education-message">채점 서버를 준비 중입니다. 문제와 입출력 예제를 먼저 살펴보세요.</p>}
      <details className="judge-filter-panel" open><summary>문제 필터</summary>
      {track && <section className="judge-track-summary" aria-label={track.title}>
        <div><h3>{track.title}</h3><p>{track.description}</p></div>
        {isLoggedIn && <div className="judge-progress">
          <label htmlFor="judge-track-progress">{topicRows.length}문제 중 {solved}문제 해결</label>
          <progress id="judge-track-progress" max={topicRows.length} value={solved} />
        </div>}
        {next && <Link className="education-text-link" to={`${base}/problems/${next.id}`}>{isLoggedIn && solved > 0 ? '이어서 풀기' : '학습 시작'}</Link>}
      </section>}
      <div className="judge-controls">
        {!!tracks.length && <label className="judge-topic-filter">학습 주제<select value={track?.id ?? 'all'} onChange={(event) => {
          const updated = new URLSearchParams(params)
          updated.set('track', event.target.value)
          updated.delete('algorithm'); updated.delete('structure')
          setSearch('')
          setParams(updated, { replace: true })
        }}><option value="all">전체 문제</option>{tracks.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}

        <label className="judge-search">문제 검색<input type="search" placeholder="제목, 학습 목표 또는 개념" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        {!!tracks.length &&
          <fieldset className="judge-filters"><legend>난이도</legend>
            <label>등급<select value={tier} onChange={(e) => setFilter('tier', e.target.value)}><option value="">전체 등급</option>
              {tierOrder.map((item) => <option key={item} value={item}>{tiers[item]}</option>)}
            </select></label>
            <label>레벨<select value={stage} onChange={(e) => setFilter('stage', e.target.value)}><option value="">전체 레벨</option>
              {stages.map((item) => <option key={item} value={item}>{item}</option>)}
            </select></label>
          </fieldset>}
        {!!topicConcepts.length && <fieldset className="judge-filters"><legend>학습 개념</legend>
          <ConceptSelect label="알고리즘" items={topicConcepts.filter((c) => c.kind === 'ALGORITHM')} value={algorithm} onChange={(value) => setFilter('algorithm', value)} />
          <ConceptSelect label="자료구조" items={topicConcepts.filter((c) => c.kind === 'DATA_STRUCTURE')} value={structure} onChange={(value) => setFilter('structure', value)} />
        </fieldset>}
      </div>
      </details>
      {rows.length > 0 && <>
        <p className="education-muted">문제 {rows.length.toLocaleString('ko-KR')}개</p>
        <ul className="judge-problem-list">
          {pagination.pageItems.map((p) => <ProblemRow key={p.id} problem={p} trackTitle={!track ? tracks.find((item) => item.id === p.trackId)?.title : undefined} showProgress={isLoggedIn} />)}
        </ul>
        <Pagination page={pagination.page} pageCount={pagination.pageCount} onChange={pagination.setPage} />
      </>}
      {!rows.length && <p className="education-muted">{filtered ? '조건에 맞는 문제가 없습니다.' : '등록된 문제가 없습니다.'}</p>}
    </>}
  </>
}

function ConceptSelect({ label, items, value, onChange }: { label: string; items: JudgeConcept[]; value: string; onChange: (value: string) => void }) {
  return <label>{label}<select value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">전체 {label}</option>
    {items.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
  </select></label>
}

function ProblemRow({ problem, trackTitle, showProgress }: { problem: JudgeProblemSummary; trackTitle?: string; showProgress: boolean }) {
  const label = `judge-title-${problem.id}`
  const level = `judge-level-${problem.id}`
  const goal = `judge-goal-${problem.id}`
  const status = `judge-status-${problem.id}`
  const context = [trackTitle, problem.goal].filter(Boolean).join(' / ')
  return <li>
    <Link className="judge-problem-link" to={`${base}/problems/${problem.id}`} aria-labelledby={label}
      aria-describedby={[level, context && goal, showProgress && status].filter(Boolean).join(' ')}>
      <span id={level} className="judge-level">{levelLabel(getDifficulty(problem))}</span>
      <span className="judge-problem-label"><strong id={label}>{problem.title}</strong>
        {context && <small id={goal}>{context}</small>}
      </span>
      {showProgress && <span id={status} className={problem.solved ? 'judge-ac' : 'judge-unsolved'}>{problem.solved ? '해결 완료' : '미해결'}</span>}
    </Link>
  </li>
}
