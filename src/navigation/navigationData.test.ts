import { describe, expect, it } from 'vitest'
import { isNavPathActive } from './navigationData'

describe('isNavPathActive', () => {
  it.each([
    ['/community/board', '/community/posts/3-1', true],
    ['/community/board', '/community/qna', false],
    ['/community/recruit', '/recruit/12', true],
    ['/users', '/users', true],
    ['/users', '/users/feedback', false],
    ['/users/feedback', '/users/feedback/5', true],
    ['/education/algorithms/problems', '/education/algorithms/problems/1001', true],
    ['/archive/labs', '/archive', true],
    ['/archive/agents', '/archive/skills/2', true],
    ['/about', '/about/management', false],
  ])('%s is active on %s → %s', (target, pathname, expected) => {
    expect(isNavPathActive(target, pathname)).toBe(expected)
  })
})
