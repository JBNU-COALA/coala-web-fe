import { type FocusEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  getRouteFromPath,
  headerNavItems,
  headerSubNavItems,
  isNavPathActive,
  routePathById,
  type AppRoute,
  sectionIcons,
} from '@/routes/navigation'
import { Icon } from '@/components/ui/Icon'
import { CharacterAvatar } from '@/components/ui/CharacterAvatar'
import { useAuth } from '@/auth/AuthContext'
import { isAdminUser } from '@/auth/adminAccess'
import { type NotificationItem } from '@/api/notifications'
import { routes } from '@/routes/paths'
import { useChat } from '@/chat/ChatContext'
import { NotificationPanel } from './NotificationPanel'
import { useHeaderNotifications } from './useHeaderNotifications'



/** 앱 상단 헤더: 로고, 메인 메뉴(드롭다운·모바일), 채팅·알림·프로필 메뉴. */
export function AppHeader() {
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
  const [menuPathname, setMenuPathname] = useState(location.pathname)
  const mainNavRef = useRef<HTMLElement | null>(null)
  const mainNavIndicatorRef = useRef<HTMLSpanElement>(null)
  const closeSubNavTimerRef = useRef<number | null>(null)
  const releaseSubNavTimerRef = useRef<number | null>(null)
  const { isLoggedIn, user, logout } = useAuth()
  const headerNotifications = useHeaderNotifications(isLoggedIn)
  const isAdmin = isAdminUser(user)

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
  const isAdminRoute = location.pathname.startsWith(routes.admin)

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

  const isHeaderSubNavActive = (path: string) => isNavPathActive(path, location.pathname, location.search)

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
    if (!notificationMenuOpen) headerNotifications.refreshOnOpen()
  }

  const handleOpenNotification = async (notification: NotificationItem) => {
    if (await headerNotifications.openNotification(notification) !== 'opened') return
    setNotificationMenuOpen(false)
    if (notification.linkUrl) {
      navigate(notification.linkUrl)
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



  return (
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
                  aria-label={`알림 ${headerNotifications.unreadCount}개`}
                  aria-expanded={notificationMenuOpen}
                  onClick={handleToggleNotifications}
                >
                  <Icon name="notification" size={28} strokeWidth={1.8} />
                  {headerNotifications.unreadCount > 0 ? (
                    <span className="header-notification-badge">
                      {headerNotifications.unreadCount > 9 ? '9+' : headerNotifications.unreadCount}
                    </span>
                  ) : null}
                </button>
                <NotificationPanel
                  open={notificationMenuOpen}
                  notifications={headerNotifications.notifications}
                  unreadCount={headerNotifications.unreadCount}
                  loading={headerNotifications.loading}
                  error={headerNotifications.error}
                  onMarkAllRead={() => void headerNotifications.markAllRead()}
                  onOpenNotification={(notification) => void handleOpenNotification(notification)}
                />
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
  )
}
