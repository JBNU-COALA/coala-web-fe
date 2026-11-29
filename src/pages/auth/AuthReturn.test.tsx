import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthPage } from './AuthPage'
import { EmailVerificationPage } from './EmailVerificationPage'

const { login, confirm } = vi.hoisted(() => ({ login: vi.fn(), confirm: vi.fn() }))
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => ({ login, isLoggedIn: false, user: null }) }))
vi.mock('../../shared/api/auth', () => ({ authApi: { confirmEmailVerification: confirm } }))

function Destination() {
  const { pathname, search, hash } = useLocation()
  return <p>{pathname}{search}{hash}</p>
}

function enterCredentials() {
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: 'test@jbnu.ac.kr' } })
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'fixture-password' } })
  fireEvent.click(screen.getByRole('button', { name: '로그인' }))
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

it('returns to the full service address after verifying email and logging in', async () => {
  login.mockRejectedValueOnce({ response: { data: { errorCode: 'EMAIL_NOT_VERIFIED' } } }).mockResolvedValue(undefined)
  confirm.mockResolvedValue({ verified: true, message: '인증되었습니다.' })
  const from = { pathname: '/education/jupyter', search: '?session=expired', hash: '#workspace' }
  render(<MemoryRouter initialEntries={[{ pathname: '/login', state: { from } }]}><Routes>
    <Route path="/login" element={<AuthPage mode="login" onSwitchMode={() => {}} />} />
    <Route path="/email-verification" element={<EmailVerificationPage />} />
    <Route path="/education/jupyter" element={<Destination />} />
  </Routes></MemoryRouter>)
  enterCredentials()
  fireEvent.change(await screen.findByLabelText('인증번호'), { target: { value: '123456' } })
  fireEvent.click(screen.getByRole('button', { name: '인증하기' }))
  fireEvent.click(await screen.findByRole('button', { name: '로그인으로 이동' }))
  enterCredentials()
  await screen.findByText('/education/jupyter?session=expired#workspace')
  expect(confirm).toHaveBeenCalledWith('test@jbnu.ac.kr', '123456')
})
