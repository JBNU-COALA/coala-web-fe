import { useLocation } from 'react-router-dom'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { routes } from './paths'
import './routeFallback.css'

/** 오른쪽 필터 패널이 있는 게시판형 화면. 로딩 중에도 같은 뼈대를 그려 다 불러왔을 때 화면이 밀리지 않게 한다. */
const BOARD_PATHS: readonly string[] = [routes.users.feedback, '/community/board']
const FILTER_CHIPS = 6

function BoardPageSkeleton() {
  return (
    <section className="coala-content coala-content--posts route-skeleton" aria-busy="true">
      <header className="community-banner route-skeleton-banner" aria-hidden="true">
        <span className="skeleton-block route-skeleton-banner-title" />
        <span className="skeleton-block route-skeleton-banner-copy" />
        <span className="skeleton-block route-skeleton-banner-copy route-skeleton-banner-copy--wrap" />
      </header>
      <div className="community-board page-container">
        <div className="community-board-layout">
          <div className="community-board-main">
            <div className="route-skeleton-toolbar" aria-hidden="true">
              <span className="skeleton-block route-skeleton-icon" />
              <span className="skeleton-block route-skeleton-action" />
            </div>
            <LoadingSkeleton variant="list" label="로딩 중..." />
          </div>
          <aside className="community-board-filters route-skeleton-filters" aria-hidden="true">
            <span className="skeleton-block skeleton-line skeleton-line--short" />
            <div>{Array.from({ length: FILTER_CHIPS }, (_, index) => <span key={index} className="skeleton-block route-skeleton-chip" />)}</div>
          </aside>
        </div>
      </div>
    </section>
  )
}

/** 페이지 코드를 불러오는 동안 보여 줄 화면. 게시판형 화면은 실제 배치와 같은 뼈대를 쓴다. */
export function RouteFallback() {
  const { pathname } = useLocation()
  const path = pathname.replace(/\/+$/, '') || '/'
  if (BOARD_PATHS.includes(path)) return <BoardPageSkeleton />
  return <LoadingSkeleton variant="page" label="로딩 중..." />
}
