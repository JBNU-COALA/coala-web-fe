import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { getRouteFromPath, headerNavItems, headerSubNavItems, type AppRoute } from '@/routes/navigation'
import { usePageTransition } from '@/hooks/usePageTransition'
import { useAuth } from '@/auth/AuthContext'
import { routes } from '@/routes/paths'
import '@/styles/global.css'
import '@/styles/coala-system.css'
import '@/styles/page-frame.css'
import '@/styles/neutral-forms.css'
import '@/styles/content-refinements.css'
import '@/styles/portal-badge-colors.css'
import '@/styles/compact-actions.css'
import '@/styles/mobile-layout.css'
import '@/styles/mobile-density.css'
import '@/styles/compact-inputs.css'
import { AppRoutes } from '@/routes/AppRoutes'
import { AppHeader } from '@/components/layout/AppHeader/AppHeader'
import { SectionSidebar } from '@/components/layout/SectionSidebar/SectionSidebar'
import { LandingPage } from '@/pages/landing/LandingPage'
import { RecruitingPage } from '@/pages/recruiting/RecruitingPage'
import { PublicFooter } from '@/components/layout/PublicFooter/PublicFooter'
import '@/styles/forest-theme.css'
import { ChatProvider } from '@/chat/ChatContext'
import { PracticeWidget } from '@/components/widgets/PracticeWidget/PracticeWidget'
import { NotebookPracticeWidget } from '@/components/widgets/NotebookPracticeWidget/NotebookPracticeWidget'




function App() {
  const { isLoggedIn, user } = useAuth()
  const location = useLocation()
  useLayoutEffect(() => {
    if (!location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [location.pathname, location.hash])
  const publicPath = location.pathname === '/' ? '/' : (/^\/recruiting(?:\/[^/]+)?\/?$/.test(location.pathname) ? location.pathname : null)
  if (publicPath) return <PublicPageTransition pathname={publicPath} />
  return <ChatProvider key={isLoggedIn ? `user:${user?.id}` : 'guest'}><AppSession /></ChatProvider>
}

function PublicPageTransition({ pathname }: { pathname: string }) {
  const ref = usePageTransition<HTMLDivElement>(pathname, 'fade')
  return <div ref={ref}>{pathname === '/' ? <LandingPage /> : <RecruitingPage key={pathname} />}</div>
}

function AppSession() {
  const location = useLocation()
  const { isLoggedIn, user } = useAuth()
  const activeRoute: AppRoute = getRouteFromPath(location.pathname)
  const isAuthRoute =
    activeRoute === 'login' ||
    activeRoute === 'signup' ||
    activeRoute === 'verifyEmail' ||
    activeRoute === 'passwordReset'
  const isChatRoute = location.pathname === '/chat'
  const isAdminRoute = location.pathname.startsWith(routes.admin)
  const sidebarSection = headerNavItems.find((item) => item.id === activeRoute)
  // 마이페이지(/users/:id)는 자체 사이드바가 있어 섹션 사이드바를 겹쳐 그리지 않는다.
  const isProfileRoute = /^\/users\/(?!feedback(?:\/|$))[^/]+/.test(location.pathname)
  const sidebarItems = !isAuthRoute && !isAdminRoute && !isProfileRoute && sidebarSection ? headerSubNavItems[sidebarSection.id] ?? [] : []
  // 같은 섹션 안에서 사이드바로 이동할 때는 사이드바·전체 화면을 다시 올리지 않고 오른쪽 본문만 짧게 페이드한다.
  // 다른 섹션으로 넘어갈 때만 본문 전체 진입 애니메이션을 재생한다.
  const inSectionLayout = sidebarItems.length > 0
  const mainRef = usePageTransition<HTMLElement>(inSectionLayout && sidebarSection ? `section:${sidebarSection.id}` : location.pathname)
  const sectionMainRef = usePageTransition<HTMLDivElement>(location.pathname, 'fade')

  return (
    <div className={isAdminRoute ? 'coala-app coala-app--admin' : isChatRoute ? 'coala-app coala-app--chat' : 'coala-app'}>
      <a className="coala-skip-link" href="#main-content">본문 바로가기</a>
      <AppHeader />

      <main
        id="main-content"
        tabIndex={-1}
        ref={mainRef}
        className={isAdminRoute ? 'coala-shell coala-shell--admin' : isAuthRoute ? 'coala-shell coala-shell--auth' : isChatRoute ? 'coala-shell coala-shell--chat' : 'coala-shell'}
      >
        {inSectionLayout && sidebarSection ? (
          <div className="coala-section-layout">
            <SectionSidebar section={sidebarSection} items={sidebarItems} />
            <div ref={sectionMainRef} className="coala-section-main"><AppRoutes /></div>
          </div>
        ) : <AppRoutes />}
      </main>
      {!isChatRoute && isLoggedIn && user && <div className="practice-widgets" key={user.id}>
        <PracticeWidget />
        {user.verified && <NotebookPracticeWidget userId={user.id} />}
      </div>}

      {!isChatRoute && <PublicFooter />}
    </div>
  )
}

export default App
