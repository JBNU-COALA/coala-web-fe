import './auth.css'
import { POLICY_VERSION } from '../../shared/legal/policies'
import { SignupAgreements, type SignupConsent } from './SignupAgreements'
import { AuthForm } from './AuthForm'
import { AuthInlineError } from './AuthInlineError'
import { LoginEmailInput } from './LoginEmailInput'
import { normalizeLoginEmail } from './loginEmail'
import { Icon } from '../../shared/ui/Icon'
import { useCallback, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../shared/auth/AuthContext'
import { authDestination, authReturnTo } from '../../shared/auth/returnTo'
import { routes } from '../../shared/routes'

type AuthMode = 'login' | 'signup'

type AuthPageProps = {
  mode: AuthMode
  onSwitchMode: () => void
}

type SignupGender = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY'
type AcademicStatus = 'PROFESSOR' | 'ASSISTANT' | 'ENROLLED' | 'ON_LEAVE' | 'GRADUATED' | 'GENERAL'

const githubUsernamePattern = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/
const linkedinProfilePattern = /^https:\/\/(www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+\/?$/
const jbnuEmailPattern = /^[A-Za-z0-9._%+-]+@jbnu\.ac\.kr$/i
const DEFAULT_DEPARTMENT = '컴퓨터인공지능학부'

export function AuthPage({ mode, onSwitchMode }: AuthPageProps) {
  const isLogin = mode === 'login'
  const { login, signup } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = authDestination(location.state)
  const redirectTo = authReturnTo(location.state, '/portal')

  const [email, setEmail] = useState(() => {
    try { return localStorage.getItem('coala.savedEmail') || '' } catch { return '' }
  })
  const [rememberEmail, setRememberEmail] = useState(() => {
    try { return Boolean(localStorage.getItem('coala.savedEmail')) } catch { return false }
  })
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [name, setName] = useState('')
  const [gender, setGender] = useState<SignupGender>('MALE')
  const [studentId, setStudentId] = useState('')
  const [academicStatus, setAcademicStatus] = useState<AcademicStatus>('ENROLLED')
  const [grade, setGrade] = useState(1)
  const [customLab, setCustomLab] = useState('')
  const [githubId, setGithubId] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [policyOutdated, setPolicyOutdated] = useState(false)
  const [consent, setConsent] = useState<SignupConsent>({ terms: false, required: false, optional: false })
  const [error, setError] = useState<string | null>(null)
  const dismissError = useCallback(() => setError(null), [])
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!isLogin && policyOutdated) return

    const normalizedEmail = isLogin ? normalizeLoginEmail(email) : email.trim().toLowerCase()

    if (!isLogin && !jbnuEmailPattern.test(normalizedEmail)) {
      setError('전북대학교 이메일(@jbnu.ac.kr)만 사용할 수 있습니다.')
      return
    }

    if (!isLogin && password !== confirmPassword) {
      setError('비밀번호가 일치하지 않습니다.')
      return
    }

    const trimmedGithubId = githubId.trim()
    const trimmedLinkedinUrl = linkedinUrl.trim()
    const resolvedLab = customLab.trim()

    if (!isLogin && !githubUsernamePattern.test(trimmedGithubId)) {
      setError('GitHub 아이디를 확인해주세요.')
      return
    }

    if (!isLogin && consent.optional && trimmedLinkedinUrl && !linkedinProfilePattern.test(trimmedLinkedinUrl)) {
      setError('LinkedIn URL은 https://www.linkedin.com/in/아이디 형식으로 입력해주세요.')
      return
    }

    if (!isLogin && (!consent.terms || !consent.required)) {
      setError('서비스 이용약관과 필수 개인정보 수집·이용에 동의해주세요.')
      return
    }

    setIsLoading(true)
    try {
      if (isLogin) {
        await login(normalizedEmail, password)
        try {
          if (rememberEmail) localStorage.setItem('coala.savedEmail', normalizedEmail)
          else localStorage.removeItem('coala.savedEmail')
        } catch { /* Login remains available when browser storage is disabled. */ }
      } else {
        const response = await signup({
          consents: {
            termsAccepted: consent.terms,
            requiredPrivacyAccepted: consent.required,
            optionalPrivacyAccepted: consent.optional,
            documentVersion: POLICY_VERSION,
          },
          email: normalizedEmail,
          password,
          name: name.trim(),
          gender,
          studentId: studentId.trim(),
          department: academicStatus === 'GENERAL' ? '일반' : DEFAULT_DEPARTMENT,
          lab: consent.optional ? resolvedLab || undefined : undefined,
          academicStatus,
          grade,
          githubId: trimmedGithubId,
          linkedinUrl: consent.optional ? trimmedLinkedinUrl || undefined : undefined,
        })
        navigate(routes.auth.verifyEmail, {
          replace: true,
          state: { email: response.email, from },
        })
        return
      }
      navigate(redirectTo, { replace: true })
    } catch (err: unknown) {
      const axiosError = err as { response?: { status?: number; data?: { message?: string; errorCode?: string } } }
      if (!isLogin && axiosError.response?.status === 409) {
        setConsent({ terms: false, required: false, optional: false })
        setPolicyOutdated(true)
        return
      }
      if (isLogin && axiosError.response?.data?.errorCode === 'EMAIL_NOT_VERIFIED') {
        navigate(`${routes.auth.verifyEmail}?email=${encodeURIComponent(normalizedEmail)}`, {
          replace: true,
          state: { email: normalizedEmail, from },
        })
        return
      }
      setError(axiosError.response?.data?.message ?? '요청에 실패했습니다. 다시 시도해주세요.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className={`coala-content coala-content--auth${isLogin ? ' coala-content--login' : ''}`}>
      <article className="surface-card auth-shell">
        <div className="auth-intro">
          <h2 className="auth-title">{isLogin ? '로그인' : '회원가입'}</h2>
        </div>

        <AuthForm className="auth-form" onSubmit={handleSubmit}>
          {!isLogin && (
            <label className="auth-label">
              <span>이름 {!isLogin && <span aria-hidden="true">*</span>}</span>
              <input
                className="auth-input"
                type="text"
                placeholder="이름을 입력하세요"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
          )}

          <label className="auth-label">
            <span>이메일 {!isLogin && <span aria-hidden="true">*</span>}</span>
            {isLogin ? <LoginEmailInput value={email} onChange={setEmail} /> : <input
              className="auth-input"
              type="email"
              autoComplete="email"
              placeholder="name@jbnu.ac.kr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />}
          </label>

          <div className="auth-label">
            <label htmlFor="auth-password">비밀번호 {!isLogin && <span aria-hidden="true">*</span>}</label>
            <div className={isLogin ? 'auth-password-field' : undefined}>
              <input
                id="auth-password"
                className="auth-input"
                type={isLogin && passwordVisible ? 'text' : 'password'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                placeholder="비밀번호를 입력하세요"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {isLogin && <button type="button" className="auth-password-toggle"
                aria-label={passwordVisible ? '비밀번호 숨기기' : '비밀번호 보기'}
                aria-pressed={passwordVisible} aria-controls="auth-password"
                onClick={() => setPasswordVisible((visible) => !visible)}>
                <span key={passwordVisible ? 'shown' : 'hidden'} className="auth-password-icon" aria-hidden="true"><Icon name={passwordVisible ? 'eye' : 'eye-off'} size={20} /></span>
              </button>}
            </div>
          </div>

          {!isLogin && (
            <>
              <label className="auth-label">
                <span>비밀번호 확인 {!isLogin && <span aria-hidden="true">*</span>}</span>
                <input
                  className="auth-input"
                  type="password"
                  autoComplete="new-password"
                  placeholder="비밀번호를 다시 입력하세요"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </label>

              <div className="auth-form-grid">
                <label className="auth-label">
                  <span>성별 {!isLogin && <span aria-hidden="true">*</span>}</span>
                  <select
                    className="auth-input"
                    value={gender}
                    onChange={(e) => setGender(e.target.value as SignupGender)}
                    required
                  >
                    <option value="MALE">남성</option>
                    <option value="FEMALE">여성</option>
                    <option value="OTHER">기타</option>
                    <option value="PREFER_NOT_TO_SAY">응답하지 않음</option>
                  </select>
                </label>

                <label className="auth-label">
                  <span>학년 {!isLogin && <span aria-hidden="true">*</span>}</span>
                  <select
                    className="auth-input"
                    value={grade}
                    onChange={(e) => setGrade(Number(e.target.value))}
                    required
                  >
                    {[1, 2, 3, 4, 5, 6].map((value) => (
                      <option key={value} value={value}>
                        {value}학년
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="auth-label">
                <span>학번 {!isLogin && <span aria-hidden="true">*</span>}</span>
                <input
                  className="auth-input"
                  type="text"
                  placeholder="예: 202012345"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  required
                />
              </label>

              <label className="auth-label">
                <span>학적 {!isLogin && <span aria-hidden="true">*</span>}</span>
                <select
                  className="auth-input"
                  value={academicStatus}
                  onChange={(e) => setAcademicStatus(e.target.value as AcademicStatus)}
                  required
                >
                  <option value="PROFESSOR">교수</option>
                  <option value="ASSISTANT">조교</option>
                  <option value="ENROLLED">재학생</option>
                  <option value="ON_LEAVE">휴학생</option>
                  <option value="GRADUATED">졸업생</option>
                  <option value="GENERAL">일반</option>
                </select>
              </label>

              <label className="auth-label">
                연구실
                <input className="auth-input" type="text" maxLength={120}
                  placeholder="소속 연구실명" value={customLab}
                  onChange={(event) => setCustomLab(event.target.value)} />
              </label>

              <label className="auth-label">
                <span className="auth-brand-label"><Icon name="github" size={18} />GitHub 아이디 {!isLogin && <span aria-hidden="true">*</span>}</span>
                <input
                  className="auth-input"
                  type="text"
                  placeholder="예: coala-dev"
                  value={githubId}
                  onChange={(e) => setGithubId(e.target.value)}
                  required
                />
                <span className="auth-helper">
                  GitHub 계정이 없다면{' '}
                  <a href="https://github.com/signup" target="_blank" rel="noreferrer">
                    GitHub 가입하기
                  </a>
                </span>
              </label>

              <label className="auth-label">
                <span className="auth-brand-label"><Icon name="linkedin" size={18} />LinkedIn 프로필 URL</span>
                <input
                  className="auth-input"
                  type="url"
                  placeholder="https://www.linkedin.com/in/coala-dev"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                />
              </label>
            </>
          )}

          {!isLogin && <SignupAgreements value={consent} onChange={setConsent} disabled={policyOutdated || isLoading} />}

          {!isLogin && policyOutdated && <div className="auth-policy-update" role="alert">
            <p>동의 문서가 변경되었습니다. 페이지를 새로 불러와 최신 문서를 확인하고 다시 동의해주세요.</p>
            <p>새로고침하면 입력한 가입 정보가 초기화됩니다.</p>
            <button type="button" onClick={() => window.location.reload()}>최신 문서 불러오기</button>
          </div>}
          {error && <AuthInlineError key={error} message={error} onDismiss={dismissError} />}

          {isLogin && <div className="auth-login-options">
            <label className="auth-remember"><input type="checkbox" checked={rememberEmail} onChange={(event) => {
              setRememberEmail(event.target.checked)
              if (!event.target.checked) {
                try { localStorage.removeItem('coala.savedEmail') } catch { /* Storage is optional. */ }
              }
            }} />이메일 저장</label>
            <button type="button" className="auth-recovery" onClick={() => navigate(routes.auth.passwordReset, { state: { email: normalizeLoginEmail(email) } })}>비밀번호 찾기</button>
          </div>}

          <button type="submit" className="auth-submit" disabled={isLoading || (!isLogin && (policyOutdated || !consent.terms || !consent.required))}>
            {isLoading ? '처리 중...' : isLogin ? '로그인' : '회원가입'}
          </button>

          <button type="button" className={isLogin ? 'auth-signup-outline' : 'auth-switch'} onClick={onSwitchMode}>
            {isLogin ? '회원가입' : '이미 계정이 있나요? 로그인'}
          </button>
        </AuthForm>
      </article>
    </section>
  )
}
