import './loadingSkeleton.css'

type SkeletonVariant = 'list' | 'cards' | 'detail' | 'form' | 'members' | 'table' | 'page' | 'image'
type LoadingSkeletonProps = {
  label?: string
  variant?: SkeletonVariant
  count?: number
  className?: string
}

function Line({ width = 'full' }: { width?: 'full' | 'title' | 'short' }) {
  return <span className={`skeleton-block skeleton-line skeleton-line--${width}`} />
}

/** Layout placeholders are decorative; announce loading only once for the whole region. */
export function LoadingSkeleton({ label = '불러오는 중입니다.', variant = 'list', count = 4, className = '' }: LoadingSkeletonProps) {
  const isDetail = variant === 'detail' || variant === 'form'
  return <div className={`loading-skeleton loading-skeleton--${variant} ${className}`.trim()} role="status" aria-busy="true">
    <span className="skeleton-sr-only">{label}</span>
    <div className="skeleton-layout" aria-hidden="true">
      {variant === 'image' ? <span className="skeleton-block skeleton-image" /> : isDetail ? <>
        <Line width="short" /><span className="skeleton-block skeleton-heading" /><Line width="short" />
        {variant === 'form' ? <><span className="skeleton-block skeleton-input" /><span className="skeleton-block skeleton-editor" /><span className="skeleton-block skeleton-button" /></>
          : <div className="skeleton-body">{Array.from({ length: 3 }, (_, i) => <div className="skeleton-copy" key={i}><Line /><Line /><Line width="title" /></div>)}</div>}
      </> : <>
        {variant === 'page' && <div className="skeleton-page-header"><span className="skeleton-block skeleton-heading" /><Line width="title" /><span className="skeleton-block skeleton-input" /></div>}
        <div className="skeleton-items">{Array.from({ length: count }, (_, i) => <div className="skeleton-item" key={i}>
          {(variant === 'cards' || variant === 'page') && <span className="skeleton-block skeleton-image" />}
          {variant === 'members' && <span className="skeleton-block skeleton-avatar" />}
          <div className="skeleton-copy"><Line width="short" /><Line width="title" /><Line />{variant === 'cards' && <Line width="short" />}</div>
          {variant === 'table' && <span className="skeleton-block skeleton-button" />}
        </div>)}</div>
      </>}
    </div>
  </div>
}
