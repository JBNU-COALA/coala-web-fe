import { describe, expect, it } from 'vitest'
import { authReturnTo } from './returnTo'

describe('authentication return target', () => {
  it('preserves the protected path, search and hash', () => {
    expect(authReturnTo({ from: { pathname: '/education/hacking/challenges/web-cors', search: '?mode=dynamic', hash: '#ctf-files' } }, '/portal'))
      .toBe('/education/hacking/challenges/web-cors?mode=dynamic#ctf-files')
  })

  it.each(['https://elsewhere.test', '//elsewhere.test/path', '/\\elsewhere.test', '/%2Felsewhere.test', '/%6Cogin', '/email-verification/'])('uses the default destination for %s', pathname => {
    expect(authReturnTo({ from: { pathname } }, '/portal')).toBe('/portal')
  })
})
