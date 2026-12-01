import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { LegacyAlumniRedirect } from './LegacyAlumniRedirect'
import { routes } from './paths'

function LocationProbe() {
  const location = useLocation()
  const navigationType = useNavigationType()
  return <output data-testid="location">{JSON.stringify({
    url: `${location.pathname}${location.search}${location.hash}`,
    state: location.state,
    navigationType,
  })}</output>
}

afterEach(cleanup)

describe('legacy alumni links', () => {
  it.each([
    ['', ''],
    ['/', '?outcome=REJECTED&company=Example%20Corp&page=2'],
    ['/42', '#comments'],
    ['/new', '?from=profile'],
    ['/42/editor', '?returnTo=%2Fcommunity%2Femployment#draft'],
  ])('redirects %s%s without losing route or location data', async (suffix, extras) => {
    render(<MemoryRouter initialEntries={[{
      pathname: `${routes.community.legacyEmployment}${suffix}`,
      search: extras.startsWith('?') ? extras.split('#')[0] : '',
      hash: extras.includes('#') ? `#${extras.split('#')[1]}` : '',
      state: { from: 'saved-link' },
    }]}><Routes>
      <Route path={`${routes.community.legacyEmployment}/*`} element={<LegacyAlumniRedirect />} />
      <Route path={`${routes.community.alumni}/*`} element={<LocationProbe />} />
    </Routes></MemoryRouter>)

    const location = JSON.parse((await screen.findByTestId('location')).textContent ?? '{}')
    expect(location).toEqual({
      url: `${routes.community.alumni}${suffix}${extras}`,
      state: { from: 'saved-link' },
      navigationType: 'REPLACE',
    })
  })
})
