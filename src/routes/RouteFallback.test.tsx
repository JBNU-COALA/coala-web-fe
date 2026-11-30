import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { RouteFallback } from './RouteFallback'

const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><RouteFallback /></MemoryRouter>)

afterEach(cleanup)

describe('RouteFallback', () => {
  it.each(['/users/feedback', '/community/board'])('keeps the banner and right filter panel shape while %s loads', (path) => {
    const { container } = at(path)
    expect(container.querySelector('.community-banner')).not.toBeNull()
    expect(container.querySelector('.community-board-layout .community-board-filters')).not.toBeNull()
    expect(container.querySelector('[role="status"]')).not.toBeNull()
  })

  it('uses the generic page skeleton elsewhere', () => {
    const { container } = at('/users/feedback/12')
    expect(container.querySelector('.community-board-filters')).toBeNull()
    expect(container.querySelector('.loading-skeleton--page')).not.toBeNull()
  })
})
