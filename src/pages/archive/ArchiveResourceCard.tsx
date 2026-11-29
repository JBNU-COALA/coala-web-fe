import { Link } from 'react-router-dom'
import { routes } from '../../shared/routes'
import type { ArchiveItem } from '../../shared/api/archive'
import { Icon } from '../../shared/ui/Icon'
import { ArchiveSourceLink } from './ArchiveSourceLink'

function repositoryLabel(value: string) {
  try {
    const url = new URL(value)
    return url.hostname === 'github.com' ? url.pathname.replace(/^\//, '').replace(/\/$/, '') : url.hostname
  } catch { return '' }
}

export function ArchiveResourceCard({ item, sourceHref, ordinal }: {
  item: ArchiveItem
  sourceHref: string
  ordinal?: number
}) {
  const isSkill = item.category === 'agents'
  const labels: Record<string, string> = { SKILL: '스킬', AGENT: '에이전트', SEMINAR: '세미나', PAPER: '논문', OTHER: '기타' }
  const repository = repositoryLabel(item.repositoryUrl)
  const paperTags = item.tags.filter(tag => {
    const normalized = tag.trim()
    return normalized !== labels[item.materialType ?? '']
      && normalized.toUpperCase() !== item.materialType
      && (!item.publicationYear || ![String(item.publicationYear), `${item.publicationYear}년`].includes(normalized))
  })
  if (item.category === 'labs') return <article className="archive-paper">
    <span className="archive-paper-number" aria-hidden="true">{String(ordinal ?? '').padStart(2, '0')}</span>
    <div className="archive-paper-body">
      <h2><Link to={routes.archive.detail(item.category, item.id)}>{item.title}</Link></h2>
      <div className="archive-paper-meta">
        <span>{labels[item.materialType ?? ''] ?? '자료'}</span>
        {(item.labName || item.ownerName) && <span>{item.labName || item.ownerName}</span>}
        {item.publicationYear && <time dateTime={String(item.publicationYear)}>{item.publicationYear}년</time>}
        {item.eventDate && <time dateTime={item.eventDate}>{item.eventDate}</time>}
      </div>
      {item.summary && <p className="archive-paper-summary">{item.summary}</p>}
      {!!paperTags.length && <div className="archive-paper-tags">{paperTags.map(tag => <span key={tag}>{tag}</span>)}</div>}
    </div>
    <div className="archive-paper-actions">
      {sourceHref && <ArchiveSourceLink href={sourceHref} isPdf={item.sourceUrl.startsWith('/media/attachments/')} />}
      {repository && /^https?:\/\//i.test(item.repositoryUrl) && <a href={item.repositoryUrl} target="_blank" rel="noreferrer">저장소</a>}
    </div>
  </article>
  const typeLabel = labels[item.materialType ?? ''] ?? '자료'
  const source = repository && isSkill ? repository : item.labName || item.ownerName
  const date = item.publicationYear ? `${item.publicationYear}년` : item.eventDate || item.createdAt?.slice(0, 10)
  const isPdf = item.sourceUrl.startsWith('/media/attachments/')
  return <article className="archive-item">
    <span className={`archive-item-symbol archive-item-symbol--${isSkill ? 'skill' : 'agent'}`} aria-hidden="true">
      <Icon name={item.materialType === 'AGENT' ? 'profile-color' : 'file-color'} size={22} />
    </span>
    <div className="archive-item-body">
      <div className="archive-item-top">
        <span className="archive-item-type">{typeLabel}</span>
        <h2><Link to={routes.archive.detail(item.category, item.id)}>{item.title}</Link></h2>
      </div>
      {item.summary && <p className="archive-item-summary">{item.summary}</p>}
      <div className="archive-item-meta">
        {source && <span className="archive-item-source">{repository && isSkill && <Icon name="link-color" size={13} />}{source}</span>}
        {date && <time dateTime={date}>{date}</time>}
        {!!item.tags.length && <span className="archive-item-tags">{item.tags.slice(0, 4).map((tag) => <span key={tag}>#{tag.replace(/^#+/, '')}</span>)}{item.tags.length > 4 && <span>+{item.tags.length - 4}</span>}</span>}
      </div>
    </div>
    {(sourceHref || (repository && /^https?:\/\//i.test(item.repositoryUrl))) && <div className="archive-item-actions">
      {sourceHref && <a href={sourceHref} target="_blank" rel="noreferrer"><Icon name="file-color" size={14} />{isSkill ? '문서' : isPdf ? 'PDF' : '원문'}</a>}
      {repository && /^https?:\/\//i.test(item.repositoryUrl) && <a href={item.repositoryUrl} target="_blank" rel="noreferrer"><Icon name="link-color" size={14} />저장소</a>}
    </div>}
  </article>
}
