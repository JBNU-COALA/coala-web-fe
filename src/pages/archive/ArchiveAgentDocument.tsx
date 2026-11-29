import { Link } from 'react-router-dom'
import MDEditor from '@uiw/react-md-editor/nohighlight'
import type { ArchiveItem } from '../../shared/api/archive'
import { prepareMarkdownForDisplay } from '../../shared/markdown'
import { routes } from '../../shared/routes'
import { CharacterAvatar } from '../../shared/ui/CharacterAvatar'
import { Icon } from '../../shared/ui/Icon'
import { getArchiveSourceHref, getMaterialLabel } from './archiveModel'

type ArchiveAgentDocumentProps = {
  item: ArchiveItem
  canManage: boolean
  deleting: boolean
  onRemove: () => void
}

const isHttpUrl = (value: string) => /^https?:\/\//i.test(value)

/** 에이전트/스킬 상세: 게시글처럼 배지·제목·작성자 줄 다음에 본문, 태그는 본문 아래에 둔다. */
export function ArchiveAgentDocument({ item, canManage, deleting, onRemove }: ArchiveAgentDocumentProps) {
  const sourceHref = getArchiveSourceHref(item.sourceUrl)
  const repositoryHref = isHttpUrl(item.repositoryUrl) ? item.repositoryUrl : ''
  const date = item.createdAt?.slice(0, 10)

  return (
    <article className="archive-post">
      <header className="archive-post-header">
        <span className="archive-document-type">{getMaterialLabel(item.materialType)}</span>
        <h2 className="archive-post-title">{item.title}</h2>
        <div className="archive-post-byline">
          <span className="archive-post-author">
            <CharacterAvatar name={item.ownerName} seed={item.ownerId ?? item.ownerName} size="xs" />
            {item.ownerName}
          </span>
          {date && <time dateTime={date}>{date}</time>}
          {(sourceHref || repositoryHref) && <span className="archive-post-links">
            {sourceHref && <a href={sourceHref} target="_blank" rel="noreferrer"><Icon name="file-color" size={14} />문서</a>}
            {repositoryHref && <a href={repositoryHref} target="_blank" rel="noreferrer"><Icon name="link-color" size={14} />저장소</a>}
          </span>}
        </div>
      </header>
      <div className="archive-post-body" data-color-mode="light">
        <MDEditor.Markdown source={prepareMarkdownForDisplay(item.content)} skipHtml />
      </div>
      {item.tags.length > 0 && <div className="archive-post-tags">
        {item.tags.map((tag) => <span key={tag}>#{tag.replace(/^#+/, '')}</span>)}
      </div>}
      {canManage && <footer className="archive-document-actions" aria-label="자료 관리">
        <button disabled={deleting} type="button" onClick={onRemove}>{deleting ? '삭제 중' : '삭제하기'}</button>
        <Link to={routes.archive.editor(item.category, item.id)}>편집하기</Link>
      </footer>}
    </article>
  )
}
