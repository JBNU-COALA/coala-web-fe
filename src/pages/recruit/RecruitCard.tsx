import type { RecruitApplication, RecruitItem } from '@/api/recruits'
import { formatKoreanDate } from '@/utils/dateTime'
import { extractFirstContentImage, toPlainContentPreview } from '@/utils/contentPreview'
import { CharacterAvatar } from '@/components/ui/CharacterAvatar'
import { Icon } from '@/components/ui/Icon'
import { RecruitCapacityGauge } from './RecruitCapacityGauge'
import { applicationStatusLabel } from './useRecruitApplications'

export type RecruitCardVariant = 'public' | 'applied' | 'managed'

type RecruitCardProps = {
  item: RecruitItem
  variant: RecruitCardVariant
  categoryLabel: string
  application?: RecruitApplication
  onSelect: (id: string) => void
  onOpenApplication: (id: string) => void
}

const DEFAULT_COVER = '/recruit-card-default.webp'

function statusPill(item: RecruitItem): { label: string; tone: 'open' | 'closing' | 'closed' } {
  const remaining = Math.max(0, item.maxMembers - item.currentMembers)
  if (item.status === 'closed') return { label: '모집 마감', tone: 'closed' }
  if (remaining === 0) return { label: '정원 마감', tone: 'closed' }
  return { label: `팀원 모집 ${remaining}`, tone: item.status === 'closing-soon' ? 'closing' : 'open' }
}

/** 모집 목록 카드: 왼쪽에 배지·제목·요약·인원 게이지, 오른쪽에 대표 이미지를 둔다. */
export function RecruitCard({ item, variant, categoryLabel, application, onSelect, onOpenApplication }: RecruitCardProps) {
  const pill = statusPill(item)
  const cover = extractFirstContentImage([item.shortDesc, ...item.detailContent].join('\n')) || DEFAULT_COVER
  const summary = toPlainContentPreview(item.shortDesc) || toPlainContentPreview(item.detailContent.join(' '))
  const author = item.authorName || item.host
  const canEditApplication = item.status !== 'closed' && application?.status !== 'accepted'

  return (
    <li className="recruit-listing-card">
      <button type="button" className="recruit-listing-hitarea" aria-label={`${item.title} 상세 모집 공고 보기`} onClick={() => onSelect(item.id)} />
      <div className="recruit-listing-body">
        <div className="recruit-listing-top">
          <span className={`recruit-listing-pill recruit-listing-pill--${pill.tone}`}>{pill.label}</span>
          <span className="recruit-listing-pill recruit-listing-pill--category">{categoryLabel}</span>
        </div>
        <strong className="recruit-listing-title">{item.title}</strong>
        {summary && <p className="recruit-listing-summary">{summary}</p>}
        <RecruitCapacityGauge current={item.currentMembers} max={item.maxMembers} />
        <div className="recruit-listing-meta">
          <time className="recruit-listing-date" dateTime={item.createdAt}>{formatKoreanDate(item.createdAt, { year: 'numeric', month: '2-digit', day: '2-digit' })}</time>
          <span className="recruit-listing-stat" aria-label={`조회 ${item.views}`}><Icon name="eye" size={14} />{item.views.toLocaleString()}</span>
          <span className="recruit-listing-author">
            <CharacterAvatar name={author} seed={item.authorId ?? item.id} size="xs" />
            {author}
          </span>
          {variant === 'managed' && (
            <button type="button" className="recruit-listing-action" onClick={() => onSelect(item.id)}>관리</button>
          )}
          {variant === 'applied' && (
            <span className="recruit-listing-actions">
              <span className={`recruit-application-status recruit-application-status--${application?.status}`}>
                {application ? applicationStatusLabel(application.status) : '지원 완료'}
              </span>
              {canEditApplication && <button type="button" className="recruit-listing-action" onClick={() => onOpenApplication(item.id)}>지원서 수정</button>}
            </span>
          )}
        </div>
      </div>
      <span className="recruit-listing-cover" style={{ backgroundImage: `url(${cover})` }} aria-hidden="true" />
    </li>
  )
}
