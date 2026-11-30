import type { JudgeDifficulty, JudgeTier } from '@/api/judge'
export const base = '/education/algorithms'
export const tiers = { BASIC: 'Basic', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' } satisfies Record<JudgeTier, string>
export const tierOrder: JudgeTier[] = ['BASIC', 'INTERMEDIATE', 'ADVANCED']
export const stages = [1, 2, 3, 4, 5]
export function getDifficulty(problem: { difficulty?: JudgeDifficulty | null; level?: number | null }) {
  if (problem.difficulty) return problem.difficulty
  if (!problem.level || problem.level < 1 || problem.level > 15) return null
  const index = problem.level - 1
  return { tier: tierOrder[Math.floor(index / stages.length)], stage: index % stages.length + 1 }
}
export function levelLabel(difficulty: JudgeDifficulty | null) {
  return difficulty ? `${tiers[difficulty.tier]} ${difficulty.stage}` : '자유 연습'
}
export const trackLink = (id: string) => `${base}/problems?track=${encodeURIComponent(id)}`
