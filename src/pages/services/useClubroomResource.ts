import { useEffect, useState } from 'react'
import { clubRoomError } from '@/api/clubRooms'
import { useClubroomLogin } from './useClubroomLogin'

export function useClubroomResource<T>(key: string, loader: (signal: AbortSignal) => Promise<T>) {
  const redirectToLogin = useClubroomLogin()
  const [result, setResult] = useState<{ key: string; data?: T; error?: string } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    loader(controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ key, data })
    }).catch(error => {
      if (!controller.signal.aborted && !redirectToLogin(error)) setResult({ key, error: clubRoomError(error) })
    })
    return () => controller.abort()
  }, [key, loader, redirectToLogin])
  return result?.key === key ? { ...result, loading: false } : { loading: true, data: undefined, error: undefined }
}
