import type { IconName } from '@/components/ui/Icon'
import { routes } from './paths'

export type AppRoute =
  | 'home'
  | 'about'
  | 'community'
  | 'education'
  | 'recruit'
  | 'game'
  | 'service'
  | 'services'
  | 'archive'
  | 'settings'
  | 'admin'
  | 'login'
  | 'signup'
  | 'verifyEmail'
  | 'passwordReset'

export type HeaderRoute = 'about' | 'community' | 'education' | 'services' | 'archive' | 'game'

export type HeaderNavItem = {
  id: HeaderRoute
  label: string
  icon: IconName
}

export type HeaderSubNavItem = {
  id: string
  label: string
  icon: IconName
  path: string
  children?: HeaderSubNavItem[]
}

export type ServicesTab = 'coas' | 'official' | 'user'

export type ContextItemKind = 'action'

export type ContextPanelItem = {
  id: string
  label: string
  icon: IconName
  description?: string
  badge?: string
  kind: ContextItemKind
  value: string
  isActive: boolean
}

export type ContextPanelData = {
  title: string
  description: string
  items: ContextPanelItem[]
}

type ContextActionDefinition = {
  id: string
  label: string
  icon: IconName
  description: string
}

export const routePathById: Record<AppRoute, string> = {
  home: routes.home,
  about: routes.about,
  community: routes.community.root,
  education: routes.education.root,
  recruit: routes.community.recruit,
  game: routes.users.root,
  service: routes.services.root,
  services: routes.services.root,
  archive: routes.archive.root,
  settings: '/settings',
  admin: '/admin',
  login: '/login',
  signup: '/signup',
  verifyEmail: routes.auth.verifyEmail,
  passwordReset: routes.auth.passwordReset,
}

export function getRouteFromPath(pathname: string): AppRoute {
  if (pathname.startsWith('/about')) return 'about'
  if (pathname.startsWith('/community')) return 'community'
  if (pathname === '/education' || pathname.startsWith('/education/')) return 'education'
  if (pathname.startsWith('/recruit')) return 'community'
  if (pathname.startsWith('/users')) return 'game'
  if (pathname.startsWith('/members')) return 'game'
  if (pathname.startsWith('/activity')) return 'game'
  if (pathname.startsWith('/services')) return 'services'
  if (pathname.startsWith('/service')) return 'services'
  if (pathname.startsWith('/archive')) return 'archive'
  if (pathname.startsWith('/settings')) return 'settings'
  if (pathname.startsWith('/admin')) return 'admin'
  if (pathname.startsWith('/login')) return 'login'
  if (pathname.startsWith('/signup')) return 'signup'
  if (pathname.startsWith('/email-verification')) return 'verifyEmail'
  if (pathname.startsWith('/password-reset')) return 'passwordReset'
  return 'home'
}

export const headerNavItems: HeaderNavItem[] = [
  { id: 'about', label: '소개', icon: 'layout' },
  { id: 'community', label: '커뮤니티', icon: 'message' },
  { id: 'education', label: '교육', icon: 'book' },
  { id: 'services', label: '서비스', icon: 'settings' },
  { id: 'archive', label: '자료실', icon: 'book' },
  { id: 'game', label: '유저', icon: 'users' },
]

export const headerSubNavItems: Partial<Record<HeaderRoute, HeaderSubNavItem[]>> = {
  education: [
    {
      id: 'education-hacking', label: '해킹', icon: 'network', path: routes.education.hacking.root,
      children: [
        { id: 'hacking-challenges', label: 'CTF 문제', icon: 'file', path: routes.education.hacking.challenges },
        { id: 'hacking-curriculum', label: '커리큘럼', icon: 'book', path: routes.education.hacking.curriculum },
        { id: 'hacking-scoreboard', label: '스코어보드', icon: 'chart', path: routes.education.hacking.scoreboard },
        { id: 'hacking-instances', label: '내 실습 환경', icon: 'server', path: routes.education.hacking.instances },
      ],
    },
    {
      id: 'education-algorithms', label: '알고리즘', icon: 'list', path: routes.education.algorithms.root,
      children: [
        { id: 'algorithms-problems', label: '문제', icon: 'file', path: routes.education.algorithms.problems },
        { id: 'algorithms-submissions', label: '내 제출', icon: 'list', path: routes.education.algorithms.submissions },
        { id: 'algorithms-courses', label: '학습 자료', icon: 'book', path: routes.education.algorithms.courses },
      ],
    },
    { id: 'education-jupyter', label: 'Jupyter 노트북', icon: 'file', path: routes.education.jupyter.root },
  ],
  game: [
    { id: 'game-users', label: '유저 목록', icon: 'users', path: routes.users.root },
    { id: 'game-feedback', label: '불편·개선 접수', icon: 'message', path: routes.users.feedback },
  ],
  about: [
    { id: 'about-root', label: '동아리 소개', icon: 'layout', path: routes.about },
    { id: 'about-management', label: '임원진', icon: 'users', path: routes.management },
    { id: 'about-recruiting', label: '리크루팅', icon: 'users', path: '/recruiting' },
  ],
  community: [
    { id: 'community-alumni', label: '합격 후기 게시판', icon: 'file', path: routes.community.alumni },
    { id: 'community-board', label: '게시판', icon: 'message', path: routes.community.board },
    { id: 'community-qna', label: '질문게시판', icon: 'help-circle', path: routes.community.qna },
    { id: 'community-info', label: '정보공유', icon: 'book', path: routes.community.info },
    { id: 'community-recruit', label: '모집', icon: 'users', path: routes.community.recruit },
    { id: 'community-activity', label: '활동', icon: 'calendar', path: routes.community.activity },
  ],
  services: [
    { id: 'services-clubroom', label: '동아리실 예약', icon: 'calendar', path: routes.services.clubroom },
    { id: 'services-coas', label: 'COAS', icon: 'layout', path: routes.services.root },
    {
      id: 'services-instance',
      label: '인스턴스 신청',
      icon: 'server',
      path: routes.services.officialInstance,
    },
    { id: 'services-domain', label: '도메인 신청', icon: 'globe', path: routes.services.officialDomain },
    { id: 'services-user', label: '유저 서비스', icon: 'link', path: routes.services.user },
  ],
  archive: [
    { id: 'archive-labs', label: '연구실 자료', icon: 'network', path: routes.archive.labs },
    { id: 'archive-agents', label: '에이전트 / 스킬', icon: 'file', path: routes.archive.agents },
  ],
}

export const routeLabelById: Record<AppRoute, string> = {
  home: '홈',
  about: '소개',
  community: '커뮤니티',
  education: '교육',
  recruit: '모집',
  game: '유저',
  service: '인스턴스',
  services: '서비스',
  archive: '자료실',
  settings: '프로필 설정',
  admin: '관리자',
  login: '로그인',
  signup: '회원가입',
  verifyEmail: '이메일 인증',
  passwordReset: '비밀번호 변경',
}

export function resolveServicesTab(pathname: string, search = ''): ServicesTab {
  const normalizedSearch = search.startsWith('?') ? search : search ? `?${search}` : ''
  const query = new URLSearchParams(normalizedSearch)
  const legacyTab = query.get('tab')
  const isLegacyOfficialRoute = pathname === '/service' || pathname.startsWith('/service/')
  const isDomainRoute =
    pathname === routes.services.domain ||
    pathname === routes.services.officialDomain ||
    pathname.startsWith('/services/official/domain')

  if (
    pathname.startsWith('/services/user') ||
    pathname.startsWith('/services/unofficial') ||
    legacyTab === 'user' ||
    legacyTab === 'unofficial'
  ) {
    return 'user'
  }

  if (pathname.startsWith('/services/official') || isLegacyOfficialRoute || isDomainRoute || legacyTab === 'official') {
    return 'official'
  }

  return 'coas'
}

function contextActions(section: HeaderRoute): ContextActionDefinition[] {
  return (headerSubNavItems[section] ?? []).map(({ id, label, icon }) => ({ id, label, icon, description: '' }))
}

const communityActions = contextActions('community')

const activityActions: ContextActionDefinition[] = [
  {
    id: 'game-ranking',
    label: '유저 목록',
    icon: 'users',
    description: '',
  },
]

const servicesActions = contextActions('services')
const archiveActions = contextActions('archive')

const settingsActions: ContextActionDefinition[] = [
  {
    id: 'settings-profile',
    label: '프로필 설정',
    icon: 'user',
    description: '',
  },
  {
    id: 'settings-theme',
    label: '알림 및 테마',
    icon: 'palette',
    description: '',
  },
]

const toActionPanelItems = (
  actions: ContextActionDefinition[],
  activeIndex = 0,
): ContextPanelItem[] => {
  return actions.map((item, index) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    description: item.description,
    kind: 'action',
    value: item.id,
    isActive: index === activeIndex,
  }))
}

const toCommunityItems = (pathname: string): ContextPanelItem[] => {
  const isQna = pathname.startsWith('/community/qna')
  const isBoard = pathname.startsWith('/community/board')
  const isInfo = pathname.startsWith('/community/info')
  const isRecruit = pathname.startsWith('/community/recruit') || pathname.startsWith('/recruit')

  return communityActions.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    description: item.description,
    kind: 'action',
    value: item.id,
    isActive:
      item.id === 'community-alumni'
        ? isNavPathActive(routes.community.alumni, pathname)
        : item.id === 'community-board'
          ? isBoard
          : item.id === 'community-qna'
            ? isQna
            : item.id === 'community-info'
              ? isInfo
              : item.id === 'community-recruit'
                ? isRecruit
                : item.id === 'community-activity'
                  ? pathname.startsWith(routes.community.activity)
                  : false,
  }))
}

const toServicesItems = (pathname: string, search = ''): ContextPanelItem[] => {
  const activeTab = resolveServicesTab(pathname, search)

  return servicesActions.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    description: item.description,
    kind: 'action',
    value: item.id,
    isActive:
      pathname === routes.services.clubroom ? item.id === 'services-clubroom' : item.id === 'services-user'
        ? activeTab === 'user'
        : item.id === 'services-official'
          ? activeTab === 'official'
          : item.id === 'services-coas'
            ? activeTab === 'coas'
            : false,
  }))
}

const toActivityItems = (): ContextPanelItem[] => {
  return activityActions.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    description: item.description,
    kind: 'action',
    value: item.id,
    isActive: true,
  }))
}

const toArchiveItems = (pathname: string): ContextPanelItem[] => {
  const isAgents = pathname.startsWith('/archive/agents') || pathname.startsWith('/archive/skills')

  return archiveActions.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    description: item.description,
    kind: 'action',
    value: item.id,
    isActive: item.id === 'archive-agents' ? isAgents : !isAgents,
  }))
}

export function buildContextPanel(route: AppRoute, pathname = '', search = ''): ContextPanelData | null {
  switch (route) {
    case 'home':
    case 'about':
      return null
    case 'community':
      return {
        title: '커뮤니티',
        description: '',
        items: toCommunityItems(pathname),
      }
    case 'education':
      return {
        title: '교육', description: '',
        items: (headerSubNavItems.education ?? []).map((item) => ({
          id: item.id, label: item.label, icon: item.icon, kind: 'action', value: item.id,
          isActive: pathname === item.path || pathname.startsWith(`${item.path}/`),
        })),
      }
    case 'game':
      return {
        title: '유저',
        description: '',
        items: toActivityItems(),
      }
    case 'service':
      return null
    case 'services':
      return {
        title: '서비스',
        description: '',
        items: toServicesItems(pathname, search),
      }
    case 'archive':
      return {
        title: '자료실',
        description: '',
        items: toArchiveItems(pathname),
      }
    case 'settings':
      return {
        title: '프로필 설정',
        description: '',
        items: toActionPanelItems(settingsActions),
      }
    case 'admin':
      return null
    case 'login':
    case 'signup':
      return null
    default:
      return null
  }
}

/** 헤더 드롭다운과 섹션 사이드바가 함께 쓰는 "이 메뉴가 현재 페이지인가" 판정. */
export function isNavPathActive(path: string, pathname: string, search = ''): boolean {
  const [targetPath, targetQuery = ''] = path.split('?')

  if (targetPath === routes.community.alumni) {
    return [routes.community.alumni, routes.community.legacyEmployment].some(
      (base) => pathname === base || pathname.startsWith(`${base}/`),
    )
  }

  if (targetPath === '/community/board') {
    return pathname.startsWith('/community/board') || pathname.startsWith('/community/posts')
  }

  if (targetPath === '/community/qna') {
    return pathname.startsWith('/community/qna')
  }

  if (targetPath === '/community/info') {
    return pathname.startsWith('/community/info')
  }

  if (targetPath === '/community/recruit') {
    return pathname.startsWith('/community/recruit') || pathname.startsWith('/recruit')
  }

  if (targetPath === '/members') {
    return (
      (pathname === '/members' || pathname === '/activity') &&
      search === (targetQuery ? `?${targetQuery}` : '')
    )
  }

  if (targetPath === '/users') {
    return pathname === '/users'
  }

  if (targetPath.startsWith('/services') || targetPath === '/service' || targetPath === routes.services.officialDomain) {
    if (pathname === routes.services.clubroom || targetPath === routes.services.clubroom) return pathname === targetPath
    const activeServicesTab = resolveServicesTab(pathname, search)

    if (targetPath === routes.services.official) return activeServicesTab === 'official'
    if (targetPath === routes.services.officialInstance) {
      return activeServicesTab === 'official'
        && pathname !== routes.services.officialDomain
        && !pathname.startsWith('/services/official/domain')
    }
    if (targetPath === routes.services.officialDomain) {
      return pathname === routes.services.officialDomain ||
        pathname.startsWith('/services/official/domain')
    }
    if (targetPath === routes.services.user) return activeServicesTab === 'user'
    if (targetPath === routes.services.root) {
      const isServicesPage = pathname === routes.services.root || pathname.startsWith(`${routes.services.root}/`)
      return isServicesPage && activeServicesTab === 'coas' && !targetQuery
    }
  }

  // 문제 상세(/problems/:id)에서도 '문제' 메뉴를 활성으로 둔다.
  if (targetPath === routes.education.algorithms.problems) return pathname.startsWith(targetPath)

  if (targetPath === routes.users.feedback) return pathname.startsWith(targetPath)

  if (targetPath.startsWith('/archive')) {
    if (targetPath === routes.archive.labs) return pathname === routes.archive.root || pathname.startsWith(routes.archive.labs)
    if (targetPath === routes.archive.agents) return pathname.startsWith(routes.archive.agents) || pathname.startsWith('/archive/skills')
  }

  return pathname === targetPath
}

/** 섹션 제목 옆 이모지 아이콘 (헤더 모바일 메뉴·섹션 사이드바 공용) */
export const sectionIcons: Partial<Record<AppRoute, string>> = { about: '👋', community: '💬', education: '🎓', services: '🧩', archive: '📚', game: '👥' }
