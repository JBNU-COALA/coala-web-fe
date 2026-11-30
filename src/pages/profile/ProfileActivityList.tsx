import { LoadErrorState } from '@/components/ui/LoadErrorState'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/ui/Icon'
import { profileActivityHref, type ProfileActivityItem } from './profileOverview'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'

const applicationStatuses: Record<string, string> = {
  submitted: '검토 중', accepted: '승인', rejected: '미선정',
  pending: '대기', approved: '승인', active: '진행 중', closed: '마감',
  present: '출석', late: '지각', absent: '결석', unknown: '출석 미확인', recorded: '기록 작성',
}

export function ProfileActivityList({ items, loading, error, retry, emptyText = '등록된 활동이 없습니다.' }: {
  items: ProfileActivityItem[]
  loading: boolean
  error?: string
  retry: () => void
  emptyText?: string
}) {
  if (loading) return <LoadingSkeleton variant="list" label="활동을 불러오는 중입니다." />
  if (error) return <LoadErrorState message={error} onRetry={retry} />
  if (!items.length) return <p className="profile-empty-text">{emptyText}</p>
  return <ul className="profile-content-list">
    {items.map((item) => {
      const href = profileActivityHref(item)
      const status = item.status && ['recruit-application', 'instance', 'domain', 'study'].includes(item.kind)
        ? applicationStatuses[item.status.toLowerCase()] ?? item.status : null
      return <li key={item.id}>
        <div className="profile-content-meta"><span className={`profile-content-label profile-content-label--${item.kind}`}>{item.label}</span>
          {status && <span>{status}</span>}
          <time dateTime={item.createdAt}>{item.createdAt.slice(0, 10)}</time>
        </div>
        {href ? <Link className="profile-content-title" to={href}>{item.title}<Icon name="chevron-right" size={16} /></Link>
          : <strong className="profile-content-title">{item.title}</strong>}
        {item.excerpt && <p>{item.excerpt}</p>}
      </li>
    })}
  </ul>
}
