import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { isAdminUser } from '@/auth/adminAccess'
import { Icon } from '@/components/ui/Icon'
import { isNavPathActive, sectionIcons, type HeaderNavItem, type HeaderSubNavItem } from '@/routes/navigation'
import { routes } from '@/routes/paths'
import './sidebar-motion.css'

type SectionSidebarProps = {
  section: HeaderNavItem
  items: HeaderSubNavItem[]
}

/** 섹션(커뮤니티·교육·자료실 등) 왼쪽 메뉴. 하위 메뉴와 모집 보기 전환을 포함한다. */
export function SectionSidebar({ section, items }: SectionSidebarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isAdmin = isAdminUser(user)
  const isHeaderSubNavActive = (path: string) => isNavPathActive(path, location.pathname, location.search)
  const sidebarSection = section
  const sidebarTitle = section.label
  const sidebarItems = items
  return (
      <aside className="coala-sidebar" aria-label={`${sidebarTitle} 메뉴`}>
        <p className="coala-sidebar-title"><span className="coala-sidebar-art" aria-hidden="true">{sidebarSection && (sectionIcons[sidebarSection.id] ?? <Icon name={sidebarSection.icon} size={24} />)}</span>{sidebarTitle}</p>
        <nav className="coala-sidebar-nav">
          {sidebarItems.map((item) => (
            <div key={item.id}>
            <button
              key={item.id}
              type="button"
              className={isHeaderSubNavActive(item.path) ? 'coala-sidebar-link is-active' : 'coala-sidebar-link'}
              aria-current={isHeaderSubNavActive(item.path) ? 'page' : undefined}
              onClick={() => navigate(item.path)}
            >
              {item.label}
            </button>
            {item.children?.length && location.pathname.startsWith(item.path) && <nav className="coala-sidebar-submenu" aria-label={`${item.label} 세부 메뉴`}>
              {item.children.map((child) => <button key={child.id} type="button" className={`coala-sidebar-sublink${isHeaderSubNavActive(child.path) ? ' is-active' : ''}`} aria-current={isHeaderSubNavActive(child.path) ? 'page' : undefined} onClick={() => navigate(child.path)}>{child.label}</button>)}
            </nav>}
            {item.path === routes.community.recruit && location.pathname.startsWith(routes.community.recruit) && <nav className="coala-sidebar-submenu" aria-label="모집 메뉴">
              {[['list', '모집 공고'], ['applied', '지원 내역'], ['saved', '관심 공고'], ['manage', isAdmin ? '모집 관리' : '내 공고']].map(([view, label]) => {
                const active = (new URLSearchParams(location.search).get('view') || 'list') === view
                return <button key={view} type="button" className={`coala-sidebar-sublink${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigate(`${routes.community.recruit}${view === 'list' ? '' : `?view=${view}`}`)}>{label}</button>
              })}
            </nav>}
            </div>
          ))}
        </nav>
      </aside>
  )
}
