import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth } from './AuthContext'
import { authApi, type AuthResponse } from '@/api/auth'
import { clearAuthSession, getStoredUser, setAuthSession } from './tokenStorage'
import { POLICY_VERSION } from '@/components/legal/policies'
vi.mock('@/pages/landing/LandingPage', () => ({ LandingPage: () => <div>COALA 홈페이지</div> }))
vi.mock('@/api/auth', () => ({ authApi: { login: vi.fn(), refresh: vi.fn(), consentStatus: vi.fn(), reconfirmConsent: vi.fn(), logout: vi.fn() } }))
const session: AuthResponse = {
  accessToken: 'restricted', refreshToken: 'refresh', tokenType: 'Bearer', consentRequired: true,
  user: { id: 1, name: '회원', email: 'user@example.test', nickname: null, birthDate: null, gender: null, department: '', lab: null, studentId: '', grade: null, githubId: null, linkedinUrl: null, academicStatus: 'GENERAL', verified: true, createdAt: '', updatedAt: '' },
}
function Content() {
  const auth = useAuth()
  return auth.isLoggedIn ? <p>일반 화면</p> : <button onClick={() => void auth.login('user@example.test', 'password')}>테스트 로그인</button>
}
beforeEach(() => {
  vi.resetAllMocks(); clearAuthSession(); sessionStorage.clear()
  vi.mocked(authApi.login).mockResolvedValue(session)
  vi.mocked(authApi.consentStatus).mockResolvedValue({ documentVersion: POLICY_VERSION, consentRequired: true })
  vi.mocked(authApi.reconfirmConsent).mockResolvedValue(undefined)
  vi.mocked(authApi.refresh).mockResolvedValue(session)
})
afterEach(() => { cleanup(); clearAuthSession() })
it('restores ordinary content as soon as the server saves consent', async () => {
  render(<AuthProvider><Content /></AuthProvider>)
  fireEvent.click(screen.getByRole('button', { name: '테스트 로그인' }))
  await screen.findByRole('heading', { name: '이용 동의 확인' })
  expect(screen.queryByText('일반 화면')).toBeNull()
  expect(screen.getByText('COALA 홈페이지').closest('[inert]')).not.toBeNull()
  expect(screen.getByRole('dialog', { name: '이용 동의 확인' })).toBeTruthy()
  // Waiting for the status response makes explicit choices available.
  await vi.waitFor(() => expect(screen.getByRole('checkbox', { name: '전체 동의' }).matches(':disabled')).toBe(false))
  fireEvent.click(screen.getByRole('checkbox', { name: '[필수] 서비스 이용약관 동의' }))
  fireEvent.click(screen.getByRole('checkbox', { name: '[필수] 개인정보 수집·이용 동의' }))
  fireEvent.click(screen.getByRole('button', { name: '동의하고 계속하기' }))
  await screen.findByText('일반 화면')
  expect(authApi.reconfirmConsent).toHaveBeenCalledWith({ termsAccepted: true, requiredPrivacyAccepted: true, optionalPrivacyAccepted: false, documentVersion: POLICY_VERSION })
  expect(authApi.refresh).not.toHaveBeenCalled()
  expect(getStoredUser()?.consentRequired).toBe(false)
})

it('opens a new tab with a stale cache without showing consent again', async () => {
  setAuthSession(session)
  vi.mocked(authApi.consentStatus).mockResolvedValue({ documentVersion: POLICY_VERSION, consentRequired: false })

  render(<AuthProvider><Content /></AuthProvider>)
  expect(screen.queryByRole('dialog')).toBeNull()
  await screen.findByText('일반 화면')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(authApi.reconfirmConsent).not.toHaveBeenCalled()
  expect(getStoredUser()?.consentRequired).toBe(false)
})
