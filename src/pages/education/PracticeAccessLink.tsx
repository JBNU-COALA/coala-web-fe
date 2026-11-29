import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../shared/auth/AuthContext'
import { routes } from '../../shared/routes'

export function PracticeAccessLink({ action, className }: { action: string; className: string }) {
  const from = useLocation()
  const { isLoggedIn, user } = useAuth()
  const verify = isLoggedIn && user?.verified === false
  return <Link className={className} to={verify ? routes.auth.verifyEmail : '/login'}
    state={{ from, email: verify ? user.email : undefined }}>
    {verify ? '이메일 인증 후' : '로그인하고'} {action}
  </Link>
}
