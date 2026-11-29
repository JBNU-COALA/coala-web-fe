import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import client from '../../shared/api/client'
import { InterestSettings } from './InterestSettings'
vi.mock('../../shared/api/client', () => ({ default: { get: vi.fn(), put: vi.fn() } }))
afterEach(() => { cleanup(); vi.clearAllMocks() })
it('loads account settings and saves only selected interests', async () => {
  vi.mocked(client.get).mockResolvedValue({ data: { enabled: false, keywords: [], categories: [], includeLab: false } })
  vi.mocked(client.put).mockImplementation(async (_url, data) => ({ data }))
  render(<MemoryRouter><InterestSettings /></MemoryRouter>)
  fireEvent.click(await screen.findByLabelText('관심정보 알림 받기'))
  fireEvent.change(screen.getByLabelText('관심 키워드'), { target: { value: '인공지능, 보안, 인공지능' } })
  fireEvent.click(screen.getByLabelText('자료·교육'))
  fireEvent.click(screen.getByRole('button', { name: '알림 설정 저장' }))
  await screen.findByText(/저장했습니다/)
  expect(client.put).toHaveBeenCalledWith('/api/notifications/interests', { enabled: true, keywords: ['인공지능', '보안'], categories: ['resource'], includeLab: false })
  expect(screen.getByRole('link', { name: '내 실습 환경' }).getAttribute('href')).toBe('/education/hacking/instances')
})
it('does not enable an unrestricted broadcast without interests', async () => {
  vi.mocked(client.get).mockResolvedValue({ data: { enabled: false, keywords: [], categories: [], includeLab: false } })
  render(<MemoryRouter><InterestSettings /></MemoryRouter>)
  fireEvent.click(await screen.findByLabelText('관심정보 알림 받기'))
  fireEvent.click(screen.getByRole('button', { name: '알림 설정 저장' }))
  expect((await screen.findByRole('alert')).textContent).toContain('하나 이상')
  expect(client.put).not.toHaveBeenCalled()
})
