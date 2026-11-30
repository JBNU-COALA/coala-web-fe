import { useCallback, useEffect, useRef, useState } from 'react'
import { subscribeNotifications } from '@/api/notificationStream'
import { notificationsApi, type NotificationItem } from '@/api/notifications'
import { useRequestScope } from '@/hooks/useRequestScope'

export type OpenNotificationResult = 'busy' | 'failed' | 'opened'

/**
 * 헤더 알림 데이터: 목록·안 읽은 수 불러오기, 실시간(SSE) 갱신 구독, 읽음 처리.
 * 오래된 응답이 새 결과를 덮지 않도록 요청 번호로 순서를 지키고, 읽음 처리 중에는 새로고침을 미룬다.
 */
export function useHeaderNotifications(isLoggedIn: boolean) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const captureScope = useRequestScope()
  const notificationRequest = useRef(0)
  const unreadRequest = useRef(0)
  const markingRead = useRef(false)

  const load = useCallback(async () => {
    if (!isLoggedIn) return

    const isCurrent = captureScope()
    const request = ++notificationRequest.current
    const countRequest = ++unreadRequest.current
    setLoading(true)
    setError(null)
    try {
      const [items, unread] = await Promise.all([
        notificationsApi.getNotifications(),
        notificationsApi.getUnreadCount(),
      ])
      if (!isCurrent() || request !== notificationRequest.current) return
      setNotifications(items)
      if (countRequest === unreadRequest.current) setUnreadCount(unread.count)
    } catch {
      if (!isCurrent() || request !== notificationRequest.current) return
      setError('알림을 불러오지 못했습니다.')
    } finally {
      if (isCurrent() && request === notificationRequest.current) setLoading(false)
    }
  }, [captureScope, isLoggedIn])

  useEffect(() => {
    if (!isLoggedIn) return undefined
    const isCurrent = captureScope()
    let refreshTimer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      clearTimeout(refreshTimer)
      refreshTimer = setTimeout(() => {
        if (!isCurrent()) return
        if (markingRead.current) { refresh(); return }
        void load()
      }, 150)
    }
    const request = ++unreadRequest.current
    notificationsApi.getUnreadCount().then(result => {
      if (isCurrent() && request === unreadRequest.current) setUnreadCount(result.count)
    }).catch(() => {})
    const stop = subscribeNotifications(refresh)
    return () => { stop(); clearTimeout(refreshTimer) }
  }, [captureScope, isLoggedIn, load])

  /** 메뉴를 펼칠 때 부른다. 읽음 처리 중이면 결과가 엇갈리지 않도록 새로 불러오지 않는다. */
  const refreshOnOpen = useCallback(() => {
    if (!markingRead.current) void load()
  }, [load])

  /** 안 읽은 알림이면 읽음 처리한다. 'opened'일 때만 호출한 쪽이 메뉴를 닫고 링크로 이동한다. */
  const openNotification = useCallback(async (notification: NotificationItem): Promise<OpenNotificationResult> => {
    if (markingRead.current) return 'busy'
    const isCurrent = captureScope()
    if (!notification.read) {
      markingRead.current = true
      ++notificationRequest.current
      ++unreadRequest.current
      setLoading(false)
      setError(null)
      try {
        await notificationsApi.markRead(notification.id)
        if (!isCurrent()) return 'busy'
      } catch {
        if (isCurrent()) setError('알림 읽음 처리에 실패했습니다.')
        return 'failed'
      } finally {
        markingRead.current = false
      }
      setNotifications((current) =>
        current.map((item) => (item.id === notification.id ? { ...item, read: true } : item)),
      )
      setUnreadCount((current) => Math.max(0, current - 1))
    }
    return 'opened'
  }, [captureScope])

  const markAllRead = useCallback(async () => {
    if (markingRead.current) return
    markingRead.current = true
    const isCurrent = captureScope()
    ++notificationRequest.current
    ++unreadRequest.current
    setLoading(false)
    setError(null)
    try {
      await notificationsApi.markAllRead()
      if (!isCurrent()) return
      setNotifications((current) => current.map((item) => ({ ...item, read: true })))
      setUnreadCount(0)
    } catch {
      if (isCurrent()) setError('알림 읽음 처리에 실패했습니다.')
    } finally {
      markingRead.current = false
    }
  }, [captureScope])

  return { notifications, unreadCount, loading, error, refreshOnOpen, openNotification, markAllRead }
}
