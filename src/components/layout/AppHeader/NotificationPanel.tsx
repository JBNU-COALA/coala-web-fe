import { formatKoreanDate } from '@/utils/dateTime'
import type { NotificationItem } from '@/api/notifications'
import { Icon, type IconName } from '@/components/ui/Icon'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'

function formatNotificationTime(value?: string | null) {
  if (!value) return ''
  try {
    return formatKoreanDate(value, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return value
  }
}

function notificationIcon(type: NotificationItem['type']): IconName {
  if (type === 'COMMENT' || type === 'REPLY') return 'message-color'
  if (type === 'LIKE') return 'heart-color'
  if (type === 'RECRUIT') return 'users-color'
  return 'file-color'
}

type NotificationPanelProps = {
  open: boolean
  notifications: NotificationItem[]
  unreadCount: number
  loading: boolean
  error: string | null
  onMarkAllRead: () => void
  onOpenNotification: (notification: NotificationItem) => void
}

/** 헤더 종 아이콘 아래 알림 팝업 (화면만 담당, 데이터는 useHeaderNotifications). */
export function NotificationPanel({ open, notifications, unreadCount, loading, error, onMarkAllRead, onOpenNotification }: NotificationPanelProps) {
  return (
    <div className={`header-notification-popover${open ? ' is-open' : ''}`} inert={!open} aria-hidden={!open}>
      <div className="header-notification-head">
        <strong>알림</strong>
        <button type="button" onClick={onMarkAllRead} disabled={unreadCount === 0}>모두 읽음</button>
      </div>
      {loading ? (
        <LoadingSkeleton variant="list" count={3} label="알림을 불러오는 중..." />
      ) : error ? (
        <p className="header-notification-empty">{error}</p>
      ) : notifications.length > 0 ? (
        <ul className="header-notification-list">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <button
                type="button"
                className={notification.read ? 'header-notification-item' : 'header-notification-item is-unread'}
                onClick={() => onOpenNotification(notification)}
              >
                <span className="header-notification-icon"><Icon name={notificationIcon(notification.type)} size={16} /></span>
                <span className="header-notification-copy">
                  <strong>{notification.title}</strong>
                  <span>{notification.message}</span>
                  <small>{formatNotificationTime(notification.createdAt)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="header-notification-empty">새 알림이 없습니다.</p>
      )}
    </div>
  )
}
