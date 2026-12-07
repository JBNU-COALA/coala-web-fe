import { useCallback } from 'react'
import { isAxiosError } from 'axios'
import { useLocation, useNavigate } from 'react-router-dom'
import { clearAuthSession } from '@/auth/tokenStorage'
import { clearDevUser } from '@/auth/devAuth'

export function useClubroomLogin() {
  const location = useLocation()
  const navigate = useNavigate()
  return useCallback((error: unknown) => {
    if (!isAxiosError(error) || error.response?.status !== 401) return false
    // The shared client has already attempted token refresh before rejecting.
    clearDevUser()
    clearAuthSession()
    navigate('/login', { replace: true, state: { from: location } })
    return true
  }, [location, navigate])
}
