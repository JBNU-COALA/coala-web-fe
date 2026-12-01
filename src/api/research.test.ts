import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, expect, it } from 'vitest'
import client from './client'
import { researchApi, researchSourceUrl } from './research'
import { clearAuthSession, setAuthSession } from '@/auth/tokenStorage'
import type { AuthResponse } from './auth'

const adapter = client.defaults.adapter
afterEach(() => { client.defaults.adapter = adapter; clearAuthSession() })

it('uses the authenticated client and stable request key without exposing an engine or subject', async () => {
  setAuthSession({ accessToken: 'test-token', refreshToken: 'test-refresh', user: { id: 41 } } as AuthResponse)
  const requests: InternalAxiosRequestConfig[] = []
  client.defaults.adapter = async config => {
    requests.push(config)
    return { status: 202, statusText: 'Accepted', headers: new AxiosHeaders(), data: { id: 'run' }, config }
  }
  const controller = new AbortController()
  await researchApi.submit('논문을 찾아줘', 'stable-key', controller.signal)
  await researchApi.events('run', 27, controller.signal)
  await researchApi.cancel('run', controller.signal)
  expect(requests[0].headers.get('Authorization')).toBe('Bearer test-token')
  expect(requests[0].headers.get('Idempotency-Key')).toBe('stable-key')
  expect(JSON.parse(requests[0].data)).toEqual({ prompt: '논문을 찾아줘' })
  expect(requests.map(request => request.url)).toEqual([
    '/api/ai/research/runs', '/api/ai/research/runs/run/events', '/api/ai/research/runs/run/cancel',
  ])
  expect(requests[1].params).toEqual({ after: 27 })
  expect(requests.every(request => request.signal === controller.signal)).toBe(true)
})

it('allows only absolute web sources without embedded credentials', () => {
  expect(researchSourceUrl('https://arxiv.org/abs/2405.15793')).toBe('https://arxiv.org/abs/2405.15793')
  for (const value of ['javascript:alert(1)', 'data:text/html,test', '//example.org', '/api/secret', 'https://user:secret@example.org', 'not a url']) {
    expect(researchSourceUrl(value)).toBeNull()
  }
})
