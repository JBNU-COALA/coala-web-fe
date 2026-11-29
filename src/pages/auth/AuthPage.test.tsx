import { POLICY_VERSION } from '../../shared/legal/policies'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthPage } from './AuthPage'

const { login, signup } = vi.hoisted(() => ({ login: vi.fn(), signup: vi.fn() }))
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => ({ login, signup }) }))

function LocationState() {
  const location = useLocation()
  return <output data-testid="location">{JSON.stringify({ pathname: location.pathname, state: location.state })}</output>
}

function renderLogin() {
  return render(<MemoryRouter initialEntries={['/login']}><AuthPage mode="login" onSwitchMode={vi.fn()} /><LocationState /></MemoryRouter>)
}

function enterCredentials(email: string) {
  fireEvent.change(screen.getByRole('textbox', { name: '이메일' }), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'test-password' } })
}

describe('login email entry', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    login.mockResolvedValue(undefined)
  })

  it('toggles password visibility without submitting or changing the value', () => {
    renderLogin()
    enterCredentials('member')
    const input = screen.getByLabelText('비밀번호') as HTMLInputElement
    expect(input.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 보기' }))
    expect(input.type).toBe('text')
    expect(input.value).toBe('test-password')
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 숨기기' }))
    expect(input.type).toBe('password')
    expect(login).not.toHaveBeenCalled()
  })

  it('shows a muted default domain until an explicit address is entered', () => {
    const { container } = renderLogin()
    const input = screen.getByRole('textbox', { name: '이메일' })
    expect(container.querySelector('.auth-email-domain')?.textContent).toBe('@jbnu.ac.kr')
    fireEvent.change(input, { target: { value: 'member' } })
    expect(container.querySelector('.auth-email-domain')).not.toBeNull()
    fireEvent.change(input, { target: { value: 'member@jbnu.ac.kr' } })
    expect(container.querySelector('.auth-email-domain')).toBeNull()
    expect((input as HTMLInputElement).value).toBe('member@jbnu.ac.kr')
    fireEvent.change(input, { target: { value: 'member' } })
    expect(container.querySelector('.auth-email-domain')).not.toBeNull()
  })

  it.each([
    ['Member', 'member@jbnu.ac.kr'],
    ['Member@JBNU.AC.KR', 'member@jbnu.ac.kr'],
    ['member@example.com', 'member@example.com'],
  ])('submits %s as %s', async (input, expected) => {
    renderLogin()
    enterCredentials(input)
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))
    await waitFor(() => expect(login).toHaveBeenCalledWith(expected, 'test-password'))
  })

  it.each(['', '   ', 'member@', '@jbnu.ac.kr', 'member@@jbnu.ac.kr', 'member name'])('blocks invalid input %j', (value) => {
    renderLogin()
    enterCredentials(value)
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))
    expect(login).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).not.toBeNull()
  })

  it('remembers the normalized full email', async () => {
    renderLogin()
    enterCredentials('member')
    fireEvent.click(screen.getByRole('checkbox', { name: '이메일 저장' }))
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))
    await waitFor(() => expect(localStorage.getItem('coala.savedEmail')).toBe('member@jbnu.ac.kr'))
  })

  it('restores remembered full emails without a duplicate suffix', () => {
    localStorage.setItem('coala.savedEmail', 'member@example.com')
    const { container } = renderLogin()
    expect((screen.getByRole('textbox', { name: '이메일' }) as HTMLInputElement).value).toBe('member@example.com')
    expect(container.querySelector('.auth-email-domain')).toBeNull()
  })

  it('passes the full school email to password recovery', () => {
    renderLogin()
    enterCredentials('member')
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 찾기' }))
    expect(screen.getByTestId('location').textContent).toContain('member@jbnu.ac.kr')
  })

  it('keeps signup requiring an explicitly entered email', () => {
    const { container } = render(<MemoryRouter><AuthPage mode="signup" onSwitchMode={vi.fn()} /></MemoryRouter>)
    const input = screen.getByRole('textbox', { name: /이메일/ }) as HTMLInputElement
    expect(input.type).toBe('email')
    expect(container.querySelector('.auth-email-domain')).toBeNull()
    fireEvent.change(input, { target: { value: 'member' } })
    expect(input.validity.typeMismatch).toBe(true)
    expect(signup).not.toHaveBeenCalled()
  })
})

describe('signup consent', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    signup.mockResolvedValue({ email: 'member@jbnu.ac.kr' })
  })
  function prepareSignup() {
    const result = render(<MemoryRouter><AuthPage mode="signup" onSwitchMode={vi.fn()} /></MemoryRouter>)
    fireEvent.change(screen.getByPlaceholderText('이름을 입력하세요'), { target: { value: '회원' } })
    fireEvent.change(screen.getByPlaceholderText('name@jbnu.ac.kr'), { target: { value: 'member@jbnu.ac.kr' } })
    fireEvent.change(screen.getByPlaceholderText('비밀번호를 입력하세요'), { target: { value: 'password123!' } })
    fireEvent.change(screen.getByPlaceholderText('비밀번호를 다시 입력하세요'), { target: { value: 'password123!' } })
    fireEvent.change(screen.getByPlaceholderText('예: 202012345'), { target: { value: '202012345' } })
    fireEvent.change(screen.getByPlaceholderText('예: coala-dev'), { target: { value: 'coala-dev' } })
    return result.container.querySelector('form')!
  }
  function agreeRequired() {
    fireEvent.click(screen.getByRole('checkbox', { name: '[필수] 서비스 이용약관 동의' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '[필수] 개인정보 수집·이용 동의' }))
  }
  it('requires both explicit consents even if native form validation is bypassed', async () => {
    const form = prepareSignup()
    expect(screen.getAllByRole('checkbox').every(input => !(input as HTMLInputElement).checked)).toBe(true)
    fireEvent.submit(form)
    expect(signup).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('checkbox', { name: '[필수] 서비스 이용약관 동의' }))
    fireEvent.submit(form)
    expect(signup).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('checkbox', { name: '[필수] 개인정보 수집·이용 동의' }))
    fireEvent.submit(form)
    await waitFor(() => expect(signup).toHaveBeenCalledTimes(1))
  })
  it('omits optional information without consent and sends it with consent', async () => {
    const form = prepareSignup()
    agreeRequired()
    fireEvent.change(screen.getByPlaceholderText('소속 연구실명'), { target: { value: '연구실' } })
    fireEvent.change(screen.getByPlaceholderText('https://www.linkedin.com/in/coala-dev'), { target: { value: 'https://www.linkedin.com/in/member' } })
    signup.mockRejectedValueOnce(new Error('retry'))
    fireEvent.submit(form)
    await screen.findByRole('alert')
    expect(signup.mock.calls[0][0].consents).toEqual({ termsAccepted: true, requiredPrivacyAccepted: true, optionalPrivacyAccepted: false, documentVersion: POLICY_VERSION })
    expect(signup.mock.calls[0][0].lab).toBeUndefined()
    expect(signup.mock.calls[0][0].linkedinUrl).toBeUndefined()
    fireEvent.click(screen.getByRole('checkbox', { name: '[선택] 연구실·LinkedIn 정보 수집·이용 동의' }))
    fireEvent.submit(form)
    await waitFor(() => expect(signup).toHaveBeenCalledTimes(2))
    expect(signup.mock.calls[1][0].consents).toEqual({ termsAccepted: true, requiredPrivacyAccepted: true, optionalPrivacyAccepted: true, documentVersion: POLICY_VERSION })
    expect(signup.mock.calls[1][0]).toMatchObject({ lab: '연구실', linkedinUrl: 'https://www.linkedin.com/in/member' })
  })
  it('invalidates all consent and blocks stale submissions after a version conflict', async () => {
    const form = prepareSignup()
    fireEvent.click(screen.getByRole('checkbox', { name: '전체 동의' }))
    signup.mockRejectedValueOnce({ response: { status: 409 } })
    fireEvent.submit(form)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('동의 문서가 변경되었습니다')
    expect(screen.getByRole('button', { name: '최신 문서 불러오기' })).toBeTruthy()
    expect(screen.getAllByRole('checkbox').every(input => !(input as HTMLInputElement).checked)).toBe(true)
    expect((screen.getByRole('button', { name: '회원가입' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', { name: '전체 동의' }))
    fireEvent.submit(form)
    expect(signup).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: '최신 문서 불러오기' })).not.toBeNull()
  })
  it('shows a rejected consent request without claiming registration succeeded', async () => {
    const form = prepareSignup()
    agreeRequired()
    signup.mockRejectedValueOnce({ response: { status: 400, data: { message: '필수 동의가 필요합니다.' } } })
    fireEvent.submit(form)
    expect((await screen.findByRole('alert')).textContent).toContain('필수 동의가 필요합니다.')
    expect(signup).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: '최신 문서 불러오기' })).toBeNull()
  })
  it('toggles all agreements and tracks partial selection without requiring optional consent', () => {
    prepareSignup()
    const all = screen.getByRole<HTMLInputElement>('checkbox', { name: '전체 동의' })
    const submit = screen.getByRole<HTMLButtonElement>('button', { name: '회원가입' })
    expect(submit.disabled).toBe(true)
    fireEvent.click(all)
    expect(screen.getAllByRole('checkbox').every(input => (input as HTMLInputElement).checked)).toBe(true)
    expect(submit.disabled).toBe(false)
    fireEvent.click(screen.getByRole('checkbox', { name: '[선택] 연구실·LinkedIn 정보 수집·이용 동의' }))
    expect(all.checked).toBe(false)
    expect(all.indeterminate).toBe(true)
    expect(submit.disabled).toBe(false)
    fireEvent.click(all)
    fireEvent.click(all)
    expect(screen.getAllByRole('checkbox').every(input => !(input as HTMLInputElement).checked)).toBe(true)
    expect(all.indeterminate).toBe(false)
    expect(submit.disabled).toBe(true)
  })
  it('opens the policy without submitting or checking consent', () => {
    prepareSignup()
    fireEvent.click(screen.getByRole('button', { name: '[필수] 서비스 이용약관 동의 전문 보기' }))
    expect(screen.getByRole('dialog', { name: 'COALA 서비스 이용약관' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'COALA 서비스 이용약관 전문' }).textContent).toContain('스터디 및 출석')
    expect(signup).not.toHaveBeenCalled()
    expect((screen.getByRole('checkbox', { name: '[필수] 서비스 이용약관 동의', hidden: true }) as HTMLInputElement).checked).toBe(false)
  })
})
