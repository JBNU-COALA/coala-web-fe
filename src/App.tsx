import { subscribeNotifications } from './shared/api/notificationStream'
import { lazy, Suspense, type FocusEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  getRouteFromPath,
  headerNavItems,
  headerSubNavItems,
  resolveServicesTab,
  routePathById,
  type AppRoute,
} from './navigation/navigationData'
import { Icon } from './shared/ui/Icon'
import { usePageTransition } from './shared/ui/usePageTransition'
import { CharacterAvatar } from './shared/ui/CharacterAvatar'
import { useAuth } from './shared/auth/AuthContext'
import { RequireAuth } from './shared/auth/RequireAuth'
import { authDestination, authReturnTo } from './shared/auth/returnTo'
import { isAdminUser } from './shared/auth/adminAccess'
import { notificationsApi, type NotificationItem } from './shared/api/notifications'
import { routes } from './shared/routes'
import { useRequestScope } from './useRequestScope'
import {
  makePostRouteKey,
  parsePostRouteKey,
  parseRouteId,
} from './shared/communityBoards'
import './pages/home/home.css'
import './styles/coala-system.css'
import './styles/page-frame.css'
import './styles/neutral-forms.css'
import './styles/content-refinements.css'
import './pages/home/portal-badge-colors.css'
import './styles/compact-actions.css'
import './styles/mobile-layout.css'
import './styles/mobile-density.css'
import './styles/compact-inputs.css'
import { LandingPage } from './pages/landing/LandingPage'
import { ManagementPage } from './pages/landing/ManagementPage'
import { RecruitingPage } from './pages/landing/RecruitingPage'
import { PublicFooter } from './pages/landing/PublicFooter'
import './pages/landing/forest-theme.css'
import { LoadingSkeleton } from './shared/ui/LoadingSkeleton'
import { ChatProvider, useChat } from './pages/chat/ChatContext'
import { PracticeWidget } from './shared/ui/PracticeWidget'
import { NotebookPracticeWidget } from './shared/ui/NotebookPracticeWidget'

const sectionIcons: Partial<Record<AppRoute, string>> = { about: '👋', community: '💬', education: '🎓', services: '🧩', archive: '📚', game: '👥' }

const ChatPage = lazy(() => import('./pages/chat/ChatPage').then(m => ({ default: m.ChatPage })))
const HomePage = lazy(() => import('./pages/home/HomePage').then((m) => ({ default: m.HomePage })))
const AllPostsPage = lazy(() => import('./pages/posts/AllPostsPage').then((m) => ({ default: m.AllPostsPage })))
const QnaBoardPage = lazy(() => import('./pages/community/QnaBoardPage').then((m) => ({ default: m.QnaBoardPage })))
const PostDetailPage = lazy(() => import('./pages/posts/PostDetailPage').then((m) => ({ default: m.PostDetailPage })))
const PostWriterPage = lazy(() => import('./pages/posts/PostWriterPage').then((m) => ({ default: m.PostWriterPage })))
const InfoSharePage = lazy(() => import('./pages/info/InfoSharePage').then((m) => ({ default: m.InfoSharePage })))
const InfoDetailPage = lazy(() => import('./pages/info/InfoDetailPage').then((m) => ({ default: m.InfoDetailPage })))
const AuthPage = lazy(() => import('./pages/auth/AuthPage').then((m) => ({ default: m.AuthPage })))
const EmailVerificationPage = lazy(() => import('./pages/auth/EmailVerificationPage').then((m) => ({ default: m.EmailVerificationPage })))
const PasswordResetPage = lazy(() => import('./pages/auth/PasswordResetPage').then((m) => ({ default: m.PasswordResetPage })))
const RecruitPage = lazy(() => import('./pages/recruit/RecruitPage').then((m) => ({ default: m.RecruitPage })))
const StudyActivityPage = lazy(() => import('./pages/activity/StudyActivityPage').then((m) => ({ default: m.StudyActivityPage })))
const RecruitDetailPage = lazy(() => import('./pages/recruit/RecruitDetailPage').then((m) => ({ default: m.RecruitDetailPage })))
const RecruitApplyPage = lazy(() => import('./pages/recruit/RecruitApplyPage').then((m) => ({ default: m.RecruitApplyPage })))
const LeaderboardPage = lazy(() => import('./pages/leaderboard/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })))
const FeedbackListPage = lazy(() => import('./pages/feedback/FeedbackListPage').then((m) => ({ default: m.FeedbackListPage })))
const FeedbackWritePage = lazy(() => import('./pages/feedback/FeedbackWritePage').then((m) => ({ default: m.FeedbackWritePage })))
const FeedbackDetailPage = lazy(() => import('./pages/feedback/FeedbackDetailPage').then((m) => ({ default: m.FeedbackDetailPage })))
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const ServicesPage = lazy(() => import('./pages/services/ServicesPage').then((m) => ({ default: m.ServicesPage })))
const ArchiveEditorPage = lazy(() => import('./pages/archive/ArchiveEditorPage').then((m) => ({ default: m.ArchiveEditorPage })))
const ArchiveDetailPage = lazy(() => import('./pages/archive/ArchiveDetailPage').then((m) => ({ default: m.ArchiveDetailPage })))
const ArchivePage = lazy(() => import('./pages/archive/ArchivePage').then((m) => ({ default: m.ArchivePage })))
const AdminPage = lazy(() => import('./pages/admin/AdminPage').then((m) => ({ default: m.AdminPage })))
const EducationPage = lazy(() => import('./pages/education/EducationPage').then((m) => ({ default: m.EducationPage })))
const EmploymentPage = lazy(() => import('./pages/employment/EmploymentPage').then((m) => ({ default: m.EmploymentPage })))

function PostDetailRoute() {
  const { boardId, postId } = useParams<{ boardId: string; postId: string }>()
  const navigate = useNavigate()
  const parsedBoardId = parseRouteId(boardId)
  const parsedPostId = parseRouteId(postId)
  if (!parsedBoardId || !parsedPostId) return <Navigate to={routes.community.board} replace />
  const postKey = makePostRouteKey(parsedBoardId, parsedPostId)
  return (
    <PostDetailPage
      postId={postKey}
      onBack={() => navigate(routes.community.board)}
      onWrite={() => navigate(routes.community.boardPostNew)}
      onEdit={() => navigate(routes.community.boardPostEditor(parsedBoardId, parsedPostId))}
    />
  )
}

function LegacyCommunityPostRoute() {
  const { postId } = useParams<{ postId: string }>()
  if (!postId) return <Navigate to={routes.community.board} replace />
  const parsed = parsePostRouteKey(postId)
  return parsed ? (
    <Navigate to={routes.community.boardPost(parsed.boardId, parsed.postId)} replace />
  ) : (
    <Navigate to={routes.community.board} replace />
  )
}

function BoardPostEditorRoute() {
  const { boardId, postId } = useParams<{ boardId: string; postId: string }>()
  const navigate = useNavigate()
  const parsedBoardId = parseRouteId(boardId)
  const parsedPostId = parseRouteId(postId)
  if (!parsedBoardId || !parsedPostId) return <Navigate to={routes.community.board} replace />
  const postKey = makePostRouteKey(parsedBoardId, parsedPostId)
  return (
    <PostWriterPage
      editPostId={postKey}
      onClose={(nextPost) => navigate(routes.community.boardPost(
        nextPost?.boardId ?? parsedBoardId,
        nextPost?.postId ?? parsedPostId,
      ))}
    />
  )
}

function LegacyBoardPostEditorRoute() {
  const { postId } = useParams<{ postId: string }>()
  if (!postId) return <Navigate to={routes.community.board} replace />
  const parsed = parsePostRouteKey(postId)
  return parsed ? (
    <Navigate to={routes.community.boardPostEditor(parsed.boardId, parsed.postId)} replace />
  ) : (
    <Navigate to={routes.community.board} replace />
  )
}

function QnaPostDetailRoute() {
  const { boardId, postId } = useParams<{ boardId: string; postId: string }>()
  const navigate = useNavigate()
  const parsedBoardId = parseRouteId(boardId)
  const parsedPostId = parseRouteId(postId)
  if (!parsedBoardId || !parsedPostId) return <Navigate to={routes.community.qna} replace />
  const postKey = makePostRouteKey(parsedBoardId, parsedPostId)
  return (
    <PostDetailPage
      postId={postKey}
      onBack={() => navigate(routes.community.qna)}
      onWrite={() => navigate(routes.community.qnaPostNew)}
      onEdit={() => navigate(routes.community.qnaPostEditor(parsedBoardId, parsedPostId))}
    />
  )
}

function QnaPostEditorRoute() {
  const { boardId, postId } = useParams<{ boardId: string; postId: string }>()
  const navigate = useNavigate()
  const parsedBoardId = parseRouteId(boardId)
  const parsedPostId = parseRouteId(postId)
  if (!parsedBoardId || !parsedPostId) return <Navigate to={routes.community.qna} replace />
  const postKey = makePostRouteKey(parsedBoardId, parsedPostId)
  return (
    <PostWriterPage
      writerType="qna"
      editPostId={postKey}
      onClose={(nextPost) => navigate(routes.community.qnaPost(
        nextPost?.boardId ?? parsedBoardId,
        nextPost?.postId ?? parsedPostId,
      ))}
    />
  )
}

function RecruitDetailRoute() {
  const { recruitId } = useParams<{ recruitId: string }>()
  const navigate = useNavigate()
  if (!recruitId) return <Navigate to={routes.community.recruit} replace />
  return (
    <RecruitDetailPage
      recruitId={recruitId}
      onBack={() => navigate(routes.community.recruit)}
      onApply={(id) => navigate(routes.community.recruitApplicationNew(id))}
    />
  )
}

function LegacyRecruitDetailRoute() {
  const { recruitId } = useParams<{ recruitId: string }>()
  if (!recruitId) return <Navigate to={routes.community.recruit} replace />
  return <Navigate to={routes.community.recruitNotice(recruitId)} replace />
}

function InfoDetailRoute() {
  const { infoId } = useParams<{ infoId: string }>()
  const navigate = useNavigate()
  const id = parseRouteId(infoId)
  if (!id) return <Navigate to={routes.community.info} replace />
  return <InfoDetailPage infoId={String(id)}
    onBack={() => navigate(routes.community.info)}
    onWrite={() => navigate(routes.community.infoPostNew)}
    onEdit={() => navigate(routes.community.infoPostEditor(id))} />
}

function LegacyInfoDetailRoute() {
  const { infoId } = useParams<{ infoId: string }>()
  const id = parseRouteId(infoId)
  return <Navigate to={id ? routes.community.infoPost(id) : routes.community.info} replace />
}

function InfoPostEditorRoute() {
  const { infoId } = useParams<{ infoId: string }>()
  const navigate = useNavigate()
  const id = parseRouteId(infoId)
  if (!id) return <Navigate to={routes.community.info} replace />
  return <PostWriterPage writerType="info" editPostId={String(id)}
    onClose={(nextPost) => navigate(routes.community.infoPost(nextPost?.postId ?? id))} />
}

function LegacyInfoPostEditorRoute() {
  const { infoId } = useParams<{ infoId: string }>()
  const id = parseRouteId(infoId)
  return <Navigate to={id ? routes.community.infoPostEditor(id) : routes.community.info} replace />
}

function UserProfileRoute() {
  const { userId } = useParams<{ userId: string }>()
  if (!userId) return <Navigate to="/users" replace />
  return <ProfilePage profileUserId={userId} />
}

function SettingsRedirect() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={routes.users.detail(user.id)} replace />
}

function formatNotificationTime(value?: string | null) {
  if (!value) return ''
  try {
    return new Date(value).toLocaleDateString('ko-KR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return value
  }
}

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
  const { rooms: chatRooms } = useChat()
  const unreadChatCount = chatRooms.reduce((sum, room) => sum + room.unreadCount, 0)
  const headerRef = useRef<HTMLElement>(null)
  const location = useLocation()
  useLayoutEffect(() => {
    const header = headerRef.current
    if (!header) return
    const update = () => header.parentElement?.style.setProperty('--coala-sticky-header-height', `${header.getBoundingClientRect().height}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(header)
    return () => observer.disconnect()
  }, [location.pathname])
  const navigate = useNavigate()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [expandedMainNav, setExpandedMainNav] = useState<string | null>(null)
  const [suppressedMainNav, setSuppressedMainNav] = useState<string | null>(null)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notificationMenuOpen, setNotificationMenuOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)
  const [isNotificationLoading, setIsNotificationLoading] = useState(false)
  const [notificationError, setNotificationError] = useState<string | null>(null)
  const [menuPathname, setMenuPathname] = useState(location.pathname)
  const mainNavRef = useRef<HTMLElement | null>(null)
  const mainNavIndicatorRef = useRef<HTMLSpanElement>(null)
  const closeSubNavTimerRef = useRef<number | null>(null)
  const releaseSubNavTimerRef = useRef<number | null>(null)
  const { isLoggedIn, user, logout } = useAuth()
  const isAdmin = isAdminUser(user)
  const captureScope = useRequestScope()
  const notificationRequest = useRef(0)
  const unreadRequest = useRef(0)
  const markingRead = useRef(false)

  const clearSubNavTimers = useCallback(() => {
    if (closeSubNavTimerRef.current) {
      window.clearTimeout(closeSubNavTimerRef.current)
      closeSubNavTimerRef.current = null
    }

    if (releaseSubNavTimerRef.current) {
      window.clearTimeout(releaseSubNavTimerRef.current)
      releaseSubNavTimerRef.current = null
    }
  }, [])

  const closeExpandedMainNav = useCallback(() => {
    clearSubNavTimers()
    setExpandedMainNav(null)
    setSuppressedMainNav(null)
  }, [clearSubNavTimers])

  const scheduleExpandedMainNavClose = useCallback(() => {
    clearSubNavTimers()
    closeSubNavTimerRef.current = window.setTimeout(() => {
      setExpandedMainNav(null)
      setSuppressedMainNav(null)
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    }, 120)
  }, [clearSubNavTimers])

  const activeRoute: AppRoute = getRouteFromPath(location.pathname)
  useLayoutEffect(() => {
    const nav = mainNavRef.current
    const header = headerRef.current
    const indicator = mainNavIndicatorRef.current
    if (!nav || !header || !indicator) return
    const update = () => {
      const selected = nav.querySelector<HTMLButtonElement>(`[data-nav-id="${expandedMainNav ?? activeRoute}"]`)
      if (!selected) { indicator.style.opacity = '0'; return }
      const bounds = selected.getBoundingClientRect()
      const navBounds = nav.getBoundingClientRect()
      const headerBounds = header.getBoundingClientRect()
      const left = Math.max(bounds.left + 8, navBounds.left)
      const right = Math.min(bounds.right - 8, navBounds.right)
      indicator.style.width = `${Math.max(0, right - left)}px`
      const top = Math.max(0, Math.min(bounds.bottom - headerBounds.top, header.clientHeight) - 7)
      indicator.style.transform = `translate(${left - headerBounds.left}px, ${top}px)`
      indicator.style.opacity = right > left ? '1' : '0'
    }
    update()
    const frame = requestAnimationFrame(() => { indicator.dataset.ready = 'true' })
    const observer = new ResizeObserver(update)
    observer.observe(header)
    observer.observe(nav)
    nav.querySelectorAll('.main-nav-button').forEach((button) => observer.observe(button))
    nav.addEventListener('scroll', update, { passive: true })
    return () => { cancelAnimationFrame(frame); observer.disconnect(); nav.removeEventListener('scroll', update) }
  }, [activeRoute, expandedMainNav])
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
  const sidebarTitle = sidebarSection?.label ?? ''
  // 같은 섹션 안에서 사이드바로 이동할 때는 사이드바·전체 화면을 다시 올리지 않고 오른쪽 본문만 짧게 페이드한다.
  // 다른 섹션으로 넘어갈 때만 본문 전체 진입 애니메이션을 재생한다.
  const inSectionLayout = sidebarItems.length > 0
  const mainRef = usePageTransition<HTMLElement>(inSectionLayout && sidebarSection ? `section:${sidebarSection.id}` : location.pathname)
  const sectionMainRef = usePageTransition<HTMLDivElement>(location.pathname, 'fade')

  if (menuPathname !== location.pathname) {
    setMenuPathname(location.pathname)
    setProfileMenuOpen(false)
    setNotificationMenuOpen(false)
    setExpandedMainNav(null)
  }

  useEffect(() => {
    if (!expandedMainNav) return undefined

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && mainNavRef.current?.contains(target)) return
      closeExpandedMainNav()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeExpandedMainNav()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [closeExpandedMainNav, expandedMainNav])

  useEffect(() => {
    return clearSubNavTimers
  }, [clearSubNavTimers])

  const loadNotifications = useCallback(async () => {
    if (!isLoggedIn) return

    const isCurrent = captureScope()
    const request = ++notificationRequest.current
    const countRequest = ++unreadRequest.current
    setIsNotificationLoading(true)
    setNotificationError(null)
    try {
      const [items, unread] = await Promise.all([
        notificationsApi.getNotifications(),
        notificationsApi.getUnreadCount(),
      ])
      if (!isCurrent() || request !== notificationRequest.current) return
      setNotifications(items)
      if (countRequest === unreadRequest.current) setUnreadNotificationCount(unread.count)
    } catch {
      if (!isCurrent() || request !== notificationRequest.current) return
      setNotificationError('알림을 불러오지 못했습니다.')
    } finally {
      if (isCurrent() && request === notificationRequest.current) setIsNotificationLoading(false)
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
        void loadNotifications()
      }, 150)
    }
    const request = ++unreadRequest.current
    notificationsApi.getUnreadCount().then(result => {
      if (isCurrent() && request === unreadRequest.current) setUnreadNotificationCount(result.count)
    }).catch(() => {})
    const stop = subscribeNotifications(refresh)
    return () => { stop(); clearTimeout(refreshTimer) }
  }, [captureScope, isLoggedIn, loadNotifications])

  const handleHeaderSubNavSelect = (path: string, parentId: string) => {
    navigate(path)
    setMobileNavOpen(false)
    clearSubNavTimers()

    closeSubNavTimerRef.current = window.setTimeout(() => {
      setExpandedMainNav(null)
      setSuppressedMainNav(parentId)
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    }, 80)

    releaseSubNavTimerRef.current = window.setTimeout(() => {
      setSuppressedMainNav((current) => (current === parentId ? null : current))
    }, 300)
  }

  const isHeaderSubNavActive = (path: string) => {
    const [targetPath, targetQuery = ''] = path.split('?')

    if (targetPath === '/community/board') {
      return location.pathname.startsWith('/community/board') || location.pathname.startsWith('/community/posts')
    }

    if (targetPath === '/community/qna') {
      return location.pathname.startsWith('/community/qna')
    }

    if (targetPath === '/community/info') {
      return location.pathname.startsWith('/community/info')
    }

    if (targetPath === '/community/recruit') {
      return location.pathname.startsWith('/community/recruit') || location.pathname.startsWith('/recruit')
    }

    if (targetPath === '/members') {
      return (
        (location.pathname === '/members' || location.pathname === '/activity') &&
        location.search === (targetQuery ? `?${targetQuery}` : '')
      )
    }

    if (targetPath === '/users') {
      return location.pathname === '/users'
    }

    if (targetPath.startsWith('/services') || targetPath === '/service' || targetPath === routes.services.officialDomain) {
      const activeServicesTab = resolveServicesTab(location.pathname, location.search)

      if (targetPath === routes.services.official) return activeServicesTab === 'official'
      if (targetPath === routes.services.officialInstance) {
        return activeServicesTab === 'official'
          && location.pathname !== routes.services.officialDomain
          && !location.pathname.startsWith('/services/official/domain')
      }
      if (targetPath === routes.services.officialDomain) {
        return location.pathname === routes.services.officialDomain ||
          location.pathname.startsWith('/services/official/domain')
      }
      if (targetPath === routes.services.user) return activeServicesTab === 'user'
      if (targetPath === routes.services.root) {
        const isServicesPage = location.pathname === routes.services.root || location.pathname.startsWith(`${routes.services.root}/`)
        return isServicesPage && activeServicesTab === 'coas' && !targetQuery
      }
    }

    // 문제 상세(/problems/:id)에서도 '문제' 메뉴를 활성으로 둔다.
    if (targetPath === routes.education.algorithms.problems) return location.pathname.startsWith(targetPath)

    if (targetPath === routes.users.feedback) return location.pathname.startsWith(targetPath)

    if (targetPath.startsWith('/archive')) {
      if (targetPath === routes.archive.labs) return location.pathname === routes.archive.root || location.pathname.startsWith(routes.archive.labs)
      if (targetPath === routes.archive.agents) return location.pathname.startsWith(routes.archive.agents) || location.pathname.startsWith('/archive/skills')
    }

    return location.pathname === targetPath
  }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  const handleOpenProfile = () => {
    setProfileMenuOpen(false)
    if (user) {
      navigate(routes.users.detail(user.id))
    }
  }

  const handleOpenAdmin = () => {
    setProfileMenuOpen(false)
    navigate(routes.admin)
  }

  const handleToggleNotifications = () => {
    setMobileNavOpen(false)
    setProfileMenuOpen(false)
    setNotificationMenuOpen(!notificationMenuOpen)
    if (!notificationMenuOpen && !markingRead.current) void loadNotifications()
  }

  const handleOpenNotification = async (notification: NotificationItem) => {
    if (markingRead.current) return
    const isCurrent = captureScope()
    if (!notification.read) {
      markingRead.current = true
      ++notificationRequest.current
      ++unreadRequest.current
      setIsNotificationLoading(false)
      setNotificationError(null)
      try {
        await notificationsApi.markRead(notification.id)
        if (!isCurrent()) return
      } catch {
        if (isCurrent()) setNotificationError('알림 읽음 처리에 실패했습니다.')
        return
      } finally {
        markingRead.current = false
      }
      setNotifications((current) =>
        current.map((item) => (item.id === notification.id ? { ...item, read: true } : item)),
      )
      setUnreadNotificationCount((current) => Math.max(0, current - 1))
    }

    setNotificationMenuOpen(false)
    if (notification.linkUrl) {
      navigate(notification.linkUrl)
    }
  }

  const handleMarkAllNotificationsRead = async () => {
    if (markingRead.current) return
    markingRead.current = true
    const isCurrent = captureScope()
    ++notificationRequest.current
    ++unreadRequest.current
    setIsNotificationLoading(false)
    setNotificationError(null)
    try {
      await notificationsApi.markAllRead()
      if (!isCurrent()) return
      setNotifications((current) => current.map((item) => ({ ...item, read: true })))
      setUnreadNotificationCount(0)
    } catch {
      if (isCurrent()) setNotificationError('알림 읽음 처리에 실패했습니다.')
    } finally {
      markingRead.current = false
    }
  }

  const handleMainNavClick = (itemId: string, hasSubItems: boolean) => {
    if (hasSubItems) {
      clearSubNavTimers()
      setExpandedMainNav((current) => {
        const next = current === itemId ? null : itemId
        if (!next && document.activeElement instanceof HTMLElement) document.activeElement.blur()
        return next
      })
      return
    }

    closeExpandedMainNav()
    setMobileNavOpen(false)
    navigate(routePathById[itemId as AppRoute])
  }

  const handleMainNavMouseEnter = () => {
    if (closeSubNavTimerRef.current) {
      window.clearTimeout(closeSubNavTimerRef.current)
      closeSubNavTimerRef.current = null
    }
  }

  const handleMainNavMouseLeave = () => {
    if (expandedMainNav) scheduleExpandedMainNavClose()
  }

  const handleMainNavBlur = (event: FocusEvent<HTMLElement>) => {
    const nextFocusedElement = event.relatedTarget
    if (nextFocusedElement instanceof Node && event.currentTarget.contains(nextFocusedElement)) return
    if (expandedMainNav) scheduleExpandedMainNavClose()
  }

  const appRoutes = (
    <Suspense fallback={<LoadingSkeleton variant="page" label="로딩 중..." />}>
      <Routes>
        <Route
          path="/portal"
          element={
            <RequireAuth>
            <HomePage
              onOpenAllPosts={() => navigate(routes.community.board)}
              onOpenInfo={() => navigate(routes.community.info)}
              onOpenPost={(boardId, postId) => navigate(routes.community.boardPost(boardId, postId))}
              onOpenInfoArticle={(infoId) => navigate(routes.community.infoPost(infoId))}
            />
            </RequireAuth>
          }
        />

        <Route path="/chat" element={<RequireAuth><ChatPage /></RequireAuth>} />
        <Route path="/about" element={<Navigate to="/" replace />} />
        <Route path="/education/*" element={<EducationPage />} />
        <Route path={routes.management} element={<ManagementPage />} />
        <Route path="/community/activity" element={<StudyActivityPage />} />
        <Route path="/community/employment/*" element={<EmploymentPage />} />
        <Route path="/community/activity/records/new" element={<StudyActivityPage mode="new" />} />
        <Route path="/community/activity/records/:recordId" element={<StudyActivityPage mode="detail" />} />
        <Route path="/community/activity/records/:recordId/editor" element={<StudyActivityPage mode="edit" />} />
        <Route path="/community" element={<Navigate to="/portal" replace />} />
        <Route
          path="/community/board"
          element={
            <AllPostsPage
              onOpenPost={(boardId, postId) => navigate(routes.community.boardPost(boardId, postId))}
              onWritePost={() => navigate(routes.community.boardPostNew)}
              title="게시판"
            />
          }
        />
        <Route
          path="/community/info"
          element={
            <InfoSharePage
              onWriteInfo={() => navigate(routes.community.infoPostNew)}
              onOpenInfo={(infoId) => navigate(routes.community.infoPost(infoId))}
            />
          }
        />
        <Route
          path="/community/info/posts/new"
          element={
            <RequireAuth>
              <PostWriterPage
                writerType="info"
                onClose={(nextPost) => navigate(nextPost
                  ? routes.community.infoPost(nextPost.postId)
                  : routes.community.info)}
              />
            </RequireAuth>
          }
        />
        <Route
          path="/community/info/:boardId/posts/:infoId/editor"
          element={
            <RequireAuth>
              <LegacyInfoPostEditorRoute />
            </RequireAuth>
          }
        />
        <Route path="/community/info/:boardId/posts/:infoId" element={<LegacyInfoDetailRoute />} />
        <Route
          path="/community/info/posts/:infoId/editor"
          element={
            <RequireAuth>
              <InfoPostEditorRoute />
            </RequireAuth>
          }
        />
        <Route path="/community/info/posts/:infoId" element={<InfoDetailRoute />} />
        <Route
          path="/community/info/write"
          element={<Navigate to={routes.community.infoPostNew} replace />}
        />
        <Route path="/community/info/:infoId" element={<LegacyInfoDetailRoute />} />
        <Route
          path="/community/board/posts/new"
          element={
            <RequireAuth>
              <PostWriterPage onClose={() => navigate(routes.community.board)} />
            </RequireAuth>
          }
        />
        <Route
          path="/community/board/:boardId/posts/:postId/editor"
          element={
            <RequireAuth>
              <BoardPostEditorRoute />
            </RequireAuth>
          }
        />
        <Route path="/community/board/:boardId/posts/:postId" element={<PostDetailRoute />} />
        <Route
          path="/community/board/posts/:postId/editor"
          element={
            <RequireAuth>
              <LegacyBoardPostEditorRoute />
            </RequireAuth>
          }
        />
        <Route path="/community/board/posts/:postId" element={<LegacyCommunityPostRoute />} />
        <Route path="/community/board/write" element={<Navigate to={routes.community.boardPostNew} replace />} />
        <Route path="/community/write" element={<Navigate to={routes.community.boardPostNew} replace />} />
        <Route path="/community/posts/:postId" element={<LegacyCommunityPostRoute />} />

        <Route
          path="/community/qna"
          element={
            <QnaBoardPage
              onOpenPost={(boardId, postId) => navigate(routes.community.qnaPost(boardId, postId))}
              onWritePost={() => navigate(routes.community.qnaPostNew)}
            />
          }
        />
        <Route
          path="/community/qna/posts/new"
          element={
            <RequireAuth>
              <PostWriterPage writerType="qna" onClose={() => navigate(routes.community.qna)} />
            </RequireAuth>
          }
        />
        <Route
          path="/community/qna/:boardId/posts/:postId/editor"
          element={
            <RequireAuth>
              <QnaPostEditorRoute />
            </RequireAuth>
          }
        />
        <Route path="/community/qna/:boardId/posts/:postId" element={<QnaPostDetailRoute />} />

        <Route
          path="/community/recruit"
          element={<RecruitPage onSelectRecruit={(id) => navigate(routes.community.recruitNotice(id))} />}
        />
        <Route
          path="/community/recruit/notices/new"
          element={
            <RequireAuth>
              <RecruitPage
                initialMode="write"
                onSelectRecruit={(id) => navigate(routes.community.recruitNotice(id))}
              />
            </RequireAuth>
          }
        />
        <Route
          path="/community/recruit/applications/new"
          element={
            <RequireAuth>
              <RecruitApplyPage />
            </RequireAuth>
          }
        />
        <Route path="/community/recruit/notices/:recruitId" element={<RecruitDetailRoute />} />
        <Route path="/community/recruit/write" element={<Navigate to={routes.community.recruitNoticeNew} replace />} />
        <Route path="/community/recruit/apply" element={<Navigate to={`/community/recruit/applications/new${location.search}`} replace />} />
        <Route path="/community/recruit/:recruitId" element={<LegacyRecruitDetailRoute />} />
        <Route path="/recruit" element={<Navigate to={routes.community.recruit} replace />} />
        <Route path="/recruit/apply" element={<Navigate to={`/community/recruit/applications/new${location.search}`} replace />} />
        <Route
          path="/recruit/:recruitId"
          element={
            <Navigate
              to={routes.community.recruitNotice(location.pathname.split('/').filter(Boolean).at(-1) ?? '')}
              replace
            />
          }
        />

        <Route
          path="/users"
          element={<RequireAuth><LeaderboardPage /></RequireAuth>}
        />
        <Route path={routes.users.feedback} element={<RequireAuth><FeedbackListPage /></RequireAuth>} />
        <Route path={routes.users.feedbackNew} element={<RequireAuth><FeedbackWritePage /></RequireAuth>} />
        <Route path="/users/feedback/:feedbackId" element={<RequireAuth><FeedbackDetailPage /></RequireAuth>} />
        <Route
          path="/users/:userId"
          element={
            <RequireAuth>
              <UserProfileRoute />
            </RequireAuth>
          }
        />
        <Route path="/members" element={<Navigate to="/users" replace />} />
        <Route path="/activity" element={<Navigate to="/users" replace />} />
        <Route
          path="/settings"
          element={
            <RequireAuth>
              <SettingsRedirect />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <AdminPage />
            </RequireAuth>
          }
        />
        <Route path="/service/*" element={<Navigate to={{ pathname: routes.services.officialInstance, search: location.search, hash: location.hash }} replace />} />
        <Route path="/services/official" element={<Navigate to={{ pathname: routes.services.officialInstance, search: location.search, hash: location.hash }} replace />} />
        <Route path="/services/official/instance" element={<RequireAuth><ServicesPage /></RequireAuth>} />
        <Route path="/services/official/domain" element={<RequireAuth><ServicesPage /></RequireAuth>} />
        <Route path="/services/unofficial" element={<Navigate to={routes.services.user} replace />} />
        <Route path="/services/user/:serviceId" element={<ServicesPage />} />
        <Route path="/services/user" element={<ServicesPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/archive/:category/new" element={<ArchiveEditorPage key={location.pathname} />} />
        <Route path="/archive/:category/:itemId/editor" element={<ArchiveEditorPage key={location.pathname} />} />
        <Route path="/archive/:category/:itemId" element={<ArchiveDetailPage key={location.pathname} />} />
        <Route path="/archive" element={<ArchivePage />} />
        <Route path="/archive/labs" element={<ArchivePage />} />
        <Route path="/archive/agents" element={<ArchivePage />} />
        <Route path="/archive/skills" element={<ArchivePage />} />
        <Route
          path="/login"
          element={
            isLoggedIn ? (
              user?.verified === false ? (
                <Navigate to={routes.auth.verifyEmail} replace state={{ email: user.email, from: authDestination(location.state) }} />
              ) : (
                <Navigate to={authReturnTo(location.state, '/portal')} replace />
              )
            ) : (
              <AuthPage mode="login" onSwitchMode={() => navigate('/signup', { state: { from: authDestination(location.state) } })} />
            )
          }
        />
        <Route
          path="/signup"
          element={
            isLoggedIn ? (
              user?.verified === false ? (
                <Navigate to={routes.auth.verifyEmail} replace state={{ email: user.email, from: authDestination(location.state) }} />
              ) : (
                <Navigate to={authReturnTo(location.state, '/')} replace />
              )
            ) : (
              <AuthPage mode="signup" onSwitchMode={() => navigate('/login', { state: { from: authDestination(location.state) } })} />
            )
          }
        />
        <Route
          path="/email-verification"
          element={
            isLoggedIn && user?.verified !== false ? (
              <Navigate to={authReturnTo(location.state, '/')} replace />
            ) : (
              <EmailVerificationPage />
            )
          }
        />
        <Route path="/password-reset" element={<PasswordResetPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )

  return (
    <div className={isAdminRoute ? 'coala-app coala-app--admin' : isChatRoute ? 'coala-app coala-app--chat' : 'coala-app'}>
      <header ref={headerRef} className="coala-header">
        <div className="coala-header-inner">
          <button type="button" className="coala-brand coala-brand--wordmark" aria-label="코알라 커뮤니티 홈" onClick={() => navigate('/portal')}>
            <span className="coala-brand-mark" aria-hidden="true">
              <img src="/coala-logo.svg" alt="" />
            </span>
            <span className="coala-brand-copy">
              <img className="coala-brand-script" src="/coala-wordmark.svg" alt="Coala" />
            </span>
          </button>

          {!isAdminRoute && <nav
            ref={mainNavRef}
            className={[
              'coala-main-nav',
              mobileNavOpen ? 'is-open' : '',
              expandedMainNav ? 'is-mega-open' : '',
              suppressedMainNav ? 'is-mega-suppressed' : '',
            ].filter(Boolean).join(' ')}
            aria-label="메인 메뉴"
            onMouseEnter={handleMainNavMouseEnter}
            onMouseLeave={handleMainNavMouseLeave}
            onBlur={handleMainNavBlur}
          >
            {headerNavItems.map((item) => {
              const subItems = headerSubNavItems[item.id] ?? []

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => {
                    if (window.matchMedia('(min-width: 901px)').matches) {
                      clearSubNavTimers()
                      setSuppressedMainNav(null)
                      setExpandedMainNav(subItems.length > 0 ? item.id : null)
                    }
                  }}
                  className={[
                    'main-nav-item',
                    expandedMainNav === item.id ? 'is-expanded' : '',
                    suppressedMainNav === item.id ? 'is-suppressed' : '',
                  ].filter(Boolean).join(' ')}
                >
                  <button
                    type="button"
                    className={activeRoute === item.id ? 'main-nav-button is-active' : 'main-nav-button'}
                    data-nav-id={item.id}
                    aria-expanded={subItems.length > 0 ? expandedMainNav === item.id : undefined}
                    onClick={() => handleMainNavClick(item.id, subItems.length > 0)}
                  >
                    {item.label}
                  </button>
                  {subItems.length > 0 ? (
                    <div className="main-nav-dropdown" role="menu" aria-label={`${item.label} 하위 메뉴`}>
                      <div className="main-nav-mobile-heading" role="presentation">
                        <span aria-hidden="true">{sectionIcons[item.id] ?? <Icon name={item.icon} size={24} />}</span>
                        <span>{item.label}</span>
                      </div>
                      {subItems.map((subItem) => (
                        subItem.children?.length && item.id !== 'education' ? (
                          <div key={subItem.id} className="main-nav-dropdown-group">
                            <button
                              type="button"
                              className={
                                isHeaderSubNavActive(subItem.path)
                                  ? 'main-nav-dropdown-item main-nav-dropdown-group-title is-active'
                                  : 'main-nav-dropdown-item main-nav-dropdown-group-title'
                              }
                              onClick={() => handleHeaderSubNavSelect(subItem.path, item.id)}
                              role="menuitem"
                            >
                              <span>{subItem.label}</span>
                            </button>
                            <div className="main-nav-dropdown-children" role="group" aria-label={`${subItem.label} 메뉴`}>
                              {subItem.children.map((childItem) => (
                                <button
                                  key={childItem.id}
                                  type="button"
                                  className={
                                    isHeaderSubNavActive(childItem.path)
                                      ? 'main-nav-dropdown-item main-nav-dropdown-child is-active'
                                      : 'main-nav-dropdown-item main-nav-dropdown-child'
                                  }
                                  onClick={() => handleHeaderSubNavSelect(childItem.path, item.id)}
                                  role="menuitem"
                                >
                                  <span>{childItem.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <button
                            key={subItem.id}
                            type="button"
                            className={
                              isHeaderSubNavActive(subItem.path)
                                ? 'main-nav-dropdown-item is-active'
                                : 'main-nav-dropdown-item'
                            }
                            onClick={() => handleHeaderSubNavSelect(subItem.path, item.id)}
                            role="menuitem"
                          >
                            <span>{subItem.label}</span>
                          </button>
                        )
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            })}
            <div className="main-nav-mega">
              <div className="main-nav-mega-inner">
                {headerNavItems.map((item) => {
                  const subItems = headerSubNavItems[item.id] ?? []
                  const links = subItems.length > 0
                    ? subItems.flatMap((subItem) => [
                        { ...subItem, depth: 0 },
                        ...(item.id === 'education' ? [] : subItem.children ?? []).map((child) => ({ ...child, depth: 1 })),
                      ])
                    : [{ id: `${item.id}-root`, label: `${item.label} 바로가기`, icon: item.icon, path: routePathById[item.id as AppRoute], depth: 0 }]
                  return (
                    <div key={item.id} className={activeRoute === item.id ? 'main-nav-mega-column is-active' : 'main-nav-mega-column'}>
                      <p className="main-nav-mega-title"><span className="main-nav-mega-art" aria-hidden="true">{sectionIcons[item.id] ?? <Icon name={item.icon} size={28} />}</span>{item.label}</p>
                      <div className="main-nav-mega-links" role="group" aria-label={`${item.label} 메뉴`}>
                        {links.map((link) => (
                          <button
                            key={link.id}
                            type="button"
                            className={[
                              'main-nav-mega-link',
                              link.depth ? 'main-nav-mega-link--child' : '',
                              isHeaderSubNavActive(link.path) ? 'is-active' : '',
                            ].filter(Boolean).join(' ')}
                            onClick={() => handleHeaderSubNavSelect(link.path, item.id)}
                          >
                            {link.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </nav>}

          <div className="coala-header-actions">
            <button
              type="button"
              className="mobile-menu-toggle"
              hidden={isAdminRoute}
              aria-label="메뉴 열기"
              aria-expanded={mobileNavOpen}
              onClick={() => { setProfileMenuOpen(false); setNotificationMenuOpen(false); setMobileNavOpen((value) => !value) }}
            >
              <Icon name={mobileNavOpen ? 'chevron-down' : 'layout'} size={16} />
            </button>
            {isLoggedIn ? (
              <>
                <button type="button" className="header-icon-button" aria-label={`코알라톡 ${unreadChatCount}개 안 읽음`} title="코알라톡" onClick={() => navigate('/chat')}>
                  <Icon name="message-color" size={28} strokeWidth={1.8} />
                  {unreadChatCount > 0 && <span className="header-notification-badge">{unreadChatCount > 99 ? '99+' : unreadChatCount}</span>}
                </button>
                <div className="header-notification-menu">
                  <button
                    type="button"
                    className={`header-icon-button${notificationMenuOpen ? ' is-open' : ''}`}
                    aria-label={`알림 ${unreadNotificationCount}개`}
                    aria-expanded={notificationMenuOpen}
                    onClick={handleToggleNotifications}
                  >
                    <Icon name="notification" size={28} strokeWidth={1.8} />
                    {unreadNotificationCount > 0 ? (
                      <span className="header-notification-badge">
                        {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                      </span>
                    ) : null}
                  </button>
                    <div className={`header-notification-popover${notificationMenuOpen ? ' is-open' : ''}`} inert={!notificationMenuOpen} aria-hidden={!notificationMenuOpen}>
                      <div className="header-notification-head">
                        <strong>알림</strong>
                        <button
                          type="button"
                          onClick={handleMarkAllNotificationsRead}
                          disabled={unreadNotificationCount === 0}
                        >
                          모두 읽음
                        </button>
                      </div>
                      {isNotificationLoading ? (
                        <LoadingSkeleton variant="list" count={3} label="알림을 불러오는 중..." />
                      ) : notificationError ? (
                        <p className="header-notification-empty">{notificationError}</p>
                      ) : notifications.length > 0 ? (
                        <ul className="header-notification-list">
                          {notifications.map((notification) => (
                            <li key={notification.id}>
                              <button
                                type="button"
                                className={
                                  notification.read
                                    ? 'header-notification-item'
                                    : 'header-notification-item is-unread'
                                }
                                onClick={() => handleOpenNotification(notification)}
                              >
                                <span className="header-notification-icon">
                                  <Icon
                                    name={
                                      notification.type === 'COMMENT'
                                      || notification.type === 'REPLY'
                                        ? 'message-color'
                                        : notification.type === 'LIKE'
                                          ? 'heart-color'
                                        : notification.type === 'RECRUIT'
                                          ? 'users-color'
                                          : 'file-color'
                                    }
                                    size={16}
                                  />
                                </span>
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
                </div>
                <div className="header-profile-menu" onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setProfileMenuOpen(false)
                    event.currentTarget.querySelector<HTMLButtonElement>('.header-user-button')?.focus()
                  }
                }}>
                  <button
                    type="button"
                    className={`header-user-button${profileMenuOpen ? ' is-open' : ''}`}
                    aria-expanded={profileMenuOpen}
                    aria-controls={profileMenuOpen ? 'header-profile-popover' : undefined}
                    onClick={() => {
                      setMobileNavOpen(false)
                      setNotificationMenuOpen(false)
                      setProfileMenuOpen((value) => !value)
                    }}
                  >
                    <CharacterAvatar
                      name={user?.name ?? user?.email ?? '사용자'}
                      seed={user?.id ?? user?.email ?? 'user'}
                      gender={user?.gender}
                      size="xs"
                      className="header-user-avatar"
                    />
                    <span className="header-user-name">{user?.name ?? user?.email}</span>
                    <Icon name="chevron-down" size={18} />
                  </button>
                  {profileMenuOpen ? (
                    <div id="header-profile-popover" className="header-profile-popover">
                      {isAdminRoute && <button type="button" className="header-profile-menu-item" onClick={() => { setProfileMenuOpen(false); navigate('/portal') }}>홈으로</button>}
                      <button type="button" className="header-profile-menu-item" onClick={handleOpenProfile}>마이 프로필</button>

                      {isAdmin ? (
                        <button type="button" className="header-profile-menu-item" onClick={handleOpenAdmin}>
                          관리자 대시보드
                        </button>
                      ) : null}
                      <button type="button" className="header-profile-menu-item header-profile-logout" onClick={handleLogout}>
                        로그아웃
                      </button>
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="header-action-button header-action-button--primary header-action-button--start"
                  onClick={() => navigate('/login', { state: { from: location } })}
                >
                  시작하기
                </button>
              </>
            )}
          </div>
        </div>
        <span ref={mainNavIndicatorRef} className="main-nav-indicator" aria-hidden="true" />
      </header>

      <main
        ref={mainRef}
        className={isAdminRoute ? 'coala-shell coala-shell--admin' : isAuthRoute ? 'coala-shell coala-shell--auth' : isChatRoute ? 'coala-shell coala-shell--chat' : 'coala-shell'}
      >
        {sidebarItems.length > 0 ? (
          <div className="coala-section-layout">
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
            <div ref={sectionMainRef} className="coala-section-main">{appRoutes}</div>
          </div>
        ) : appRoutes}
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
