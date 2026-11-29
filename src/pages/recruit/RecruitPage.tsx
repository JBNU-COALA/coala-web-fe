import { LoadErrorState } from '../../shared/ui/LoadErrorState'
import { Icon } from '../../shared/ui/Icon'
import { LoginRequiredState } from '../../shared/ui/LoginRequiredState'
import { usePageTransition } from '../../shared/ui/usePageTransition'
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog'
import { RecruitRoleFields } from './RecruitRoleFields'
import { buildRecruitPayload, type RecruitDraft } from './recruitDraft'
import { mutationError } from '../../shared/api/mutationError'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CommunityBanner } from '../community/CommunityBanner'
import { SearchField } from '../../shared/ui/SearchField'
import { CharacterAvatar } from '../../shared/ui/CharacterAvatar'
import { ListingControls } from '../../shared/ui/ListingControls'
import { SelectControl } from '../../shared/ui/SelectControl'
import { routes } from '../../shared/routes'
import { useAuth } from '../../shared/auth/AuthContext'
import { isSameUserId } from '../../shared/auth/userIdentity'
import { isAdminUser } from '../../shared/auth/adminAccess'
import { extractFirstContentImage, toPlainContentPreview } from '../../shared/contentPreview'
import {
  recruitsApi,
  type RecruitCategory,
  type RecruitFilterId,
  type RecruitItem,
  type RecruitStatus,
  type RecruitApplication,
} from '../../shared/api/recruits'
import { useRecruitBookmarks } from './useRecruitBookmarks'
import { applicationStatusLabel, useRecruitApplications } from './useRecruitApplications'
import './recruit-workspace.css'
import { TechStackPicker } from '../../shared/ui/TechStackPicker'
import { LoadingSkeleton } from '../../shared/ui/LoadingSkeleton'
import posthog, { isPostHogConfigured } from '../../posthog'

type RecruitPageProps = {
  onSelectRecruit: (id: string) => void
  initialMode?: RecruitMode
}

type RecruitMode = 'list' | 'applied' | 'saved' | 'manage' | 'write'
type RecruitListVariant = 'public' | 'applied' | 'managed'

const categories: { id: RecruitCategory | 'all'; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'study', label: '스터디' },
  { id: 'project', label: '프로젝트' },
  { id: 'tutoring', label: '멘토링' },
]

const writeCategories = categories.filter(
  (category): category is { id: RecruitCategory; label: string } => category.id !== 'all',
)

const recruitCategoryLabel = Object.fromEntries(
  writeCategories.map((category) => [category.id, category.label]),
) as Record<RecruitCategory, string>

const filters: { id: RecruitFilterId; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'open', label: '모집중' },
  { id: 'closing-soon', label: '마감 임박' },
]

const defaultRecruitDraft: RecruitDraft = {
  title: '', category: 'project', shortDesc: '', roles: [{ key: 'role-0', label: '', max: 1 }], techStack: '',
  meetingType: '', expectedDuration: '', tags: '', detailContent: '', processList: '',
}

const getStatusLabel = (status: RecruitStatus) => {
  if (status === 'open') return '모집중'
  if (status === 'closing-soon') return '마감 임박'
  return '마감'
}

const getStatusClass = (status: RecruitStatus) => {
  if (status === 'open') return 'recruit-status--open'
  if (status === 'closing-soon') return 'recruit-status--closing'
  return 'recruit-status--closed'
}

type RecruitListProps = {
  items: RecruitItem[]
  variant: RecruitListVariant
  emptyText: string
  emptyDescription?: string
  emptyIcon?: 'search' | 'file' | 'heart' | 'users'
  emptyActionLabel?: string
  onEmptyAction?: () => void
  appliedIds: Set<string>
  savedIds: Set<string>
  applications: RecruitApplication[]
  isBookmarkPending: (id: string) => boolean
  bookmarksUnavailable: boolean
  onSelectRecruit: (id: string) => void
  onOpenApplication: (id: string) => void
  onToggleSaved: (id: string) => void
}

function RecruitList({
  items,
  variant,
  emptyText,
  emptyDescription,
  emptyIcon = 'search',
  emptyActionLabel,
  onEmptyAction,
  appliedIds,
  savedIds,
  applications,
  isBookmarkPending,
  bookmarksUnavailable,
  onSelectRecruit,
  onOpenApplication,
  onToggleSaved,
}: RecruitListProps) {
  return (
    <ul className={`recruit-card-grid recruit-card-grid--${variant}`}>
      {items.map((item) => {
        const isOpen = item.status === 'open'
        const isClosingSoon = item.status === 'closing-soon'
        const application = applications.find((entry) => entry.recruitId === item.id)
        const canApply = (isOpen || isClosingSoon) && application?.status !== 'accepted'
        const isApplied = appliedIds.has(item.id)
        const previewSource = [item.shortDesc, ...item.detailContent].join('\n')
        const previewImageUrl = extractFirstContentImage(previewSource) || '/coala-card-placeholder.png'
        const summary = toPlainContentPreview(item.shortDesc) || toPlainContentPreview(item.detailContent.join(' '))
        const techPreview = item.techStack.slice(0, 4)
        const rolePreview = item.roles.slice(0, 3)

        return (
          <li key={item.id} className={`recruit-card recruit-card--page recruit-card--${item.category} surface-card`}>
            <button
              type="button"
              className="recruit-card-hitarea"
              aria-label={`${item.title} 상세 모집 공고 보기`}
              onClick={() => onSelectRecruit(item.id)}
            />
            <div className="recruit-card-open recruit-card-open--with-image">
              <span
                className="recruit-card-cover"
                style={{ backgroundImage: `url(${previewImageUrl})` }}
                aria-hidden="true"
              />
              <div className="recruit-card-copy">
              <span className="recruit-card-topline">
                <span className={`recruit-status-pill ${getStatusClass(item.status)}`}>
                  <span className="recruit-status-dot" />
                  {getStatusLabel(item.status)}
                </span>
                <span className={`recruit-category-chip recruit-category-chip--${item.category}`}>
                  {recruitCategoryLabel[item.category]}
                </span>
              </span>
              <strong className="recruit-card-title">{item.title}</strong>
              <span className="recruit-card-desc">{summary}</span>
              <span className="recruit-card-author">
                <CharacterAvatar
                  name={item.authorName || item.host}
                  seed={item.authorId ?? item.id}
                  size="xs"
                />
                <span>작성자 {item.authorName || item.host}</span>
              </span>

              <span className="recruit-card-meta-row" aria-label="모집 요약">
                <span>{item.currentMembers}/{item.maxMembers}명</span>
                <span>{item.createdAt}</span>
                <span>{item.meetingType}</span>
              </span>

              <span className="recruit-card-techs" aria-label="기술 스택">
                {techPreview.map((tech) => (
                  <span key={tech}>{tech}</span>
                ))}
              </span>

              <span className="recruit-card-role-preview" aria-label="모집 역할">
                {rolePreview.map((role) => (
                  <span key={role.label}>
                    {role.label} {role.current}/{role.max}
                  </span>
                ))}
              </span>

              <span className="recruit-card-members">
                {item.expectedDuration}
              </span>
            </div>

            </div>
            <div className="recruit-card-actions recruit-card-actions--footer">
              {variant === 'managed' ? (
                <button
                  type="button"
                  className="recruit-save-chip"
                  onClick={() => onSelectRecruit(item.id)}
                >
                  관리
                </button>
              ) : variant === 'applied' ? (
                <>
                  <span className={`recruit-application-status recruit-application-status--${application?.status}`}>
                    {application ? applicationStatusLabel(application.status) : '지원 완료'}
                  </span>
                  {canApply && <button type="button" className="recruit-save-chip" onClick={() => onOpenApplication(item.id)}>지원서 수정</button>}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={savedIds.has(item.id) ? 'recruit-save-chip recruit-save-chip--active' : 'recruit-save-chip'}
                    aria-pressed={savedIds.has(item.id)}
                    disabled={bookmarksUnavailable || isBookmarkPending(item.id)}
                    onClick={() => onToggleSaved(item.id)}
                  >
                    {savedIds.has(item.id) ? '관심 중' : '관심'}
                  </button>
                  <button
                    type="button"
                    className={
                      canApply
                        ? 'recruit-apply-chip'
                        : 'recruit-apply-chip recruit-apply-chip--closed'
                    }
                    disabled={!canApply}
                    onClick={() => {
                      if (canApply) onOpenApplication(item.id)
                    }}
                  >
                    {application?.status === 'accepted' ? '승인 완료' : canApply ? (isApplied ? '지원서 수정' : '지원하기') : '마감'}
                  </button>
                </>
              )}
            </div>
          </li>
        )
      })}

      {items.length === 0 ? (
        <li className="recruit-card-empty">
          <span className="recruit-empty-icon recruit-empty-icon--color" aria-hidden="true">{{ search: '🔎', file: '📨', heart: '💝', users: '👥' }[emptyIcon]}</span>
          <strong>{emptyText}</strong>
          {emptyDescription ? <p>{emptyDescription}</p> : null}
          {emptyActionLabel && onEmptyAction ? (
            <button type="button" onClick={onEmptyAction}>{emptyActionLabel}</button>
          ) : null}
        </li>
      ) : null}
    </ul>
  )
}

export function RecruitPage({ onSelectRecruit, initialMode = 'list' }: RecruitPageProps) {
  const { isLoggedIn, user } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedView = searchParams.get('view')
  const initialListMode: RecruitMode = requestedView === 'applications'
    ? 'applied'
    : requestedView === 'saved' || requestedView === 'manage'
      ? requestedView
      : 'list'
  const mode: RecruitMode = initialMode === 'write' ? 'write' : initialListMode
  const panelRef = usePageTransition<HTMLDivElement>(mode)
  const [activeCategory, setActiveCategory] = useState<RecruitCategory | 'all'>('all')
  const [activeFilter, setActiveFilter] = useState<RecruitFilterId>('all')
  const [sortMode, setSortMode] = useState<'latest' | 'popular'>('latest')
  const [query, setQuery] = useState('')
  const applications = useRecruitApplications()
  const bookmarks = useRecruitBookmarks()
  const appliedIds = new Set(applications.items.map((application) => application.recruitId))
  const savedIds = bookmarks.savedIds
  const [draft, setDraft] = useState<RecruitDraft>(defaultRecruitDraft)
  const [creating, setCreating] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [draftError, setDraftError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [remoteRecruitItems, setRemoteRecruitItems] = useState<RecruitItem[]>([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [listRevision, setListRevision] = useState(0)

  const normalizedQuery = query.trim().toLowerCase()
  const allRecruitItems = remoteRecruitItems

  useEffect(() => {
    let active = true
    recruitsApi.getRecruits()
      .then((items) => { if (active) setRemoteRecruitItems(items) })
      .catch(() => { if (active) setListError('모집 목록을 불러오지 못했습니다.') })
      .finally(() => { if (active) setListLoading(false) })
    return () => { active = false }
  }, [listRevision])

  const visibleItems = useMemo(() => {
    const filtered = allRecruitItems.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false
      if (activeFilter === 'open' && item.status !== 'open') return false
      if (activeFilter === 'closing-soon' && item.status !== 'closing-soon') return false

      if (!normalizedQuery) return true

      const searchable = `${item.title} ${item.shortDesc} ${item.tags.join(' ')} ${item.techStack.join(' ')}`.toLowerCase()
      return searchable.includes(normalizedQuery)
    })

    return [...filtered].sort((a, b) => {
      if (sortMode === 'popular') return b.views + b.bookmarks - (a.views + a.bookmarks)
      return new Date(b.createdAt.replace(/\./g, '-')).getTime()
        - new Date(a.createdAt.replace(/\./g, '-')).getTime()
    })
  }, [activeCategory, activeFilter, allRecruitItems, normalizedQuery, sortMode])

  const appliedItems = allRecruitItems.filter((item) => appliedIds.has(item.id))
  const savedItems = bookmarks.items
  const isOperator = isAdminUser(user)
  const managedItems = useMemo(
    () => allRecruitItems.filter((item) => (
      isOperator ||
      isSameUserId(item.authorId, user?.id)
    )),
    [allRecruitItems, isOperator, user],
  )

  const openApplication = (id: string) => {
    const item = allRecruitItems.find((recruit) => recruit.id === id)
    if (!item) return

    navigate(routes.community.recruitApplicationNew(id))
  }

  const toggleSaved = async (id: string) => {
    setActionError(null)
    try {
      const result = await bookmarks.toggle(id)
      if (result) setRemoteRecruitItems((items) => items.map((item) => item.id === id
        ? result.item ?? { ...item, bookmarks: Math.max(0, item.bookmarks - 1) } : item))
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '관심 공고를 변경하지 못했습니다.')
    }
  }

  const updateDraft = <Key extends keyof RecruitDraft>(key: Key, value: RecruitDraft[Key]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const changeMode = (nextMode: RecruitMode) => {
    if (nextMode === 'write') {
      navigate(routes.community.recruitNoticeNew)
      return
    }

    const view = nextMode === 'applied' ? 'applications' : nextMode
    setSearchParams(view === 'list' ? {} : { view })
  }

  const handleCreateRecruit = async (event: FormEvent) => {
    event.preventDefault()
    if (creating) return
    if (!draft.title.trim() || !draft.shortDesc.trim()) {
      setDraftError('제목과 한 줄 소개를 입력해주세요.')
      return
    }

    setCreating(true)
    setDraftError(null)
    try {
      const createdRecruit = await recruitsApi.createRecruit(buildRecruitPayload(draft))
      if (isPostHogConfigured) posthog.capture('recruitment_published', { category: draft.category, role_count: draft.roles.length })
      setRemoteRecruitItems((current) => [createdRecruit, ...current])
      setDraft(defaultRecruitDraft)
      setDraftError(null)
      setActiveCategory('all')
      setActiveFilter('all')
      setSortMode('latest')
      navigate(`${routes.community.recruit}?view=manage`)
    } catch (error) {
      setDraftError(mutationError(error, '모집 공고를 저장하지 못했습니다. 작성 내용은 유지됩니다.'))
    } finally { setCreating(false) }
  }

  const workspaceTabs: {
    id: Exclude<RecruitMode, 'write'>
    label: string
  }[] = [
    { id: 'list', label: '모집 공고' },
    { id: 'applied', label: '지원 내역' },
    { id: 'saved', label: '관심 공고' },
    { id: 'manage', label: isOperator ? '모집 관리' : '내 공고' },
  ]

  return (
    <section className="coala-content coala-content--recruit">
      <CommunityBanner title="모집" description="스터디와 프로젝트를 함께할 팀원을 찾고, 관심 있는 모집에 참여해 보세요." tone="recruit" />

      {mode !== 'write' && mode !== 'list' && <div className="page-container recruit-page-actions">
        <div className="recruit-mobile-navigation"><SelectControl label="모집 메뉴" value={mode} options={workspaceTabs.map((tab) => ({ value: tab.id, label: tab.label }))} onChange={changeMode} /></div>
        <button type="button" className="recruit-create-button" onClick={() => changeMode('write')}>
          <Icon name="pencil-color" size={16} />공고 등록
        </button>
      </div>}
      <div ref={panelRef}>
      {actionError ? <p className="auth-error" role="alert">{actionError}</p> : null}

      {mode === 'write' ? (
        <form className="surface-card recruit-write-panel" onSubmit={handleCreateRecruit}>
          <header>
            <h3>공고 작성</h3>
          </header>

          <div className="recruit-write-type">
            <span className="jcloud-label">모집 유형</span>
            <SelectControl label="모집 유형" value={draft.category}
              options={writeCategories.map((category) => ({ value: category.id, label: category.label }))}
              onChange={(value) => updateDraft('category', value)} />
          </div>

          <div className="recruit-write-grid">
            <label className="jcloud-field recruit-write-wide">
              <span className="jcloud-label">제목</span>
              <input
                className="jcloud-input"
                required maxLength={150}
                value={draft.title}
                onChange={(event) => updateDraft('title', event.target.value)}
                placeholder="모집 공고 제목"
              />
            </label>
            <label className="jcloud-field recruit-write-wide">
              <span className="jcloud-label">한 줄 소개</span>
              <input
                className="jcloud-input"
                required maxLength={300}
                value={draft.shortDesc}
                onChange={(event) => updateDraft('shortDesc', event.target.value)}
                placeholder="목록에 보일 모집 요약"
              />
            </label>
            <RecruitRoleFields roles={draft.roles} onChange={(roles) => updateDraft('roles', roles)} />
            <TechStackPicker value={draft.techStack} onChange={(value) => updateDraft('techStack', value)} />
            <label className="jcloud-field">
              <span className="jcloud-label">진행 방식</span>
              <input
                className="jcloud-input"
                value={draft.meetingType}
                onChange={(event) => updateDraft('meetingType', event.target.value)}
                placeholder="온라인 주 1회 + 상시 협업"
              />
            </label>
            <label className="jcloud-field">
              <span className="jcloud-label">예상 기간</span>
              <input
                className="jcloud-input"
                value={draft.expectedDuration}
                onChange={(event) => updateDraft('expectedDuration', event.target.value)}
                placeholder="6주"
              />
            </label>
            <label className="jcloud-field recruit-write-wide">
              <span className="jcloud-label">태그</span>
              <input
                className="jcloud-input"
                value={draft.tags}
                onChange={(event) => updateDraft('tags', event.target.value)}
                placeholder="프로젝트, 커뮤니티, GitHub"
              />
            </label>
            <label className="jcloud-field recruit-write-wide">
              <span className="jcloud-label">모집 소개</span>
              <textarea
                className="jcloud-textarea"
                rows={4}
                aria-label="모집 소개"
                value={draft.detailContent}
                onChange={(event) => updateDraft('detailContent', event.target.value)}
                placeholder="모집 배경, 목표, 기대 산출물을 적어주세요."
              />
            </label>
            <label className="jcloud-field recruit-write-wide">
              <span className="jcloud-label">진행 프로세스 (선택)</span>
              <textarea
                className="jcloud-textarea recruit-process-input"
                rows={5}
                aria-label="진행 프로세스 (선택)"
                value={draft.processList}
                onChange={(event) => updateDraft('processList', event.target.value)}
                placeholder="요구사항 정리&#10;기능 구현&#10;데모 배포"
              />
            </label>
          </div>
          {draftError ? <p className="auth-error">{draftError}</p> : null}
          <div className="recruit-write-footer">
            <button type="button" className="ghost-button writer-cancel-button" disabled={creating} onClick={() => setCancelOpen(true)}>취소</button>
            <button type="submit" className="jcloud-submit-button" disabled={creating}>{creating ? '저장 중...' : '작성 완료'}</button>
          </div>
        </form>
      ) : mode !== 'list' && !isLoggedIn ? (
        <LoginRequiredState />
      ) : listLoading || (mode === 'applied' && applications.loading) || (mode === 'saved' && bookmarks.loading) ? (
        <LoadingSkeleton variant="list" label="모집 내역을 불러오는 중입니다." />
      ) : listError || (mode === 'applied' && applications.error) || (mode === 'saved' && bookmarks.error) ? (
        <LoadErrorState message={(mode === 'applied' && applications.error) || (mode === 'saved' && bookmarks.error) || listError} onRetry={() => {
          if (listError) { setListError(''); setListLoading(true); setListRevision((value) => value + 1) }
          if (mode === 'applied' && applications.error) applications.retry()
          if (mode === 'saved' && bookmarks.error) bookmarks.retry()
        }} />
      ) : mode === 'applied' || mode === 'saved' ? (
        <section className="recruit-dashboard-panel">
          <RecruitList
            items={mode === 'applied' ? appliedItems : savedItems}
            variant={mode === 'applied' ? 'applied' : 'public'}
            emptyText={mode === 'applied' ? '지원한 공고가 없습니다.' : '저장한 관심 공고가 없습니다.'}
            emptyDescription={mode === 'applied' ? '관심 있는 모집에 지원하면 이곳에서 진행 상황을 확인할 수 있습니다.' : '나중에 다시 보고 싶은 공고를 관심 목록에 저장해보세요.'}
            emptyIcon={mode === 'applied' ? 'file' : 'heart'}
            emptyActionLabel="모집 공고 보기"
            onEmptyAction={() => changeMode('list')}
            appliedIds={appliedIds}
            savedIds={savedIds}
            applications={applications.items}
            isBookmarkPending={bookmarks.isPending}
            bookmarksUnavailable={bookmarks.loading || Boolean(bookmarks.error)}
            onSelectRecruit={onSelectRecruit}
            onOpenApplication={openApplication}
            onToggleSaved={toggleSaved}
          />
        </section>
      ) : mode === 'manage' ? (
        <section className="recruit-dashboard-panel">
          <RecruitList
            items={managedItems}
            variant="managed"
            emptyText="작성한 모집 공고가 없습니다."
            emptyDescription="함께할 멤버를 찾을 새 모집 공고를 등록해보세요."
            emptyIcon="users"
            emptyActionLabel="공고 등록"
            onEmptyAction={() => changeMode('write')}
            appliedIds={appliedIds}
            savedIds={savedIds}
            applications={applications.items}
            isBookmarkPending={bookmarks.isPending}
            bookmarksUnavailable={bookmarks.loading || Boolean(bookmarks.error)}
            onSelectRecruit={onSelectRecruit}
            onOpenApplication={openApplication}
            onToggleSaved={toggleSaved}
          />
        </section>
      ) : (
        <>
          <ListingControls search={<SearchField
                className="community-list-search recruit-search"
                value={query}
                onChange={setQuery}
                placeholder="주제, 기술 스택, 역할 검색"
              />} className="page-container recruit-list-controls" label="모집 공고 필터"
              filters={<div className="recruit-mobile-navigation"><SelectControl label="모집 메뉴" value={mode} options={workspaceTabs.map((tab) => ({ value: tab.id, label: tab.label }))} onChange={changeMode} /></div>}
              actions={<button type="button" className="recruit-create-button" onClick={() => changeMode('write')}><Icon name="pencil-color" size={16} />공고 등록</button>}>
              <SelectControl label="분류" value={activeCategory} onChange={setActiveCategory}
                options={categories.map((category) => ({ value: category.id, label: category.label }))} />


              <SelectControl
                label="상태"
                value={activeFilter}
                options={filters.map((filter) => ({ value: filter.id, label: filter.id === 'all' ? '전체 상태' : filter.label }))}
                onChange={setActiveFilter}
              />

              <SelectControl
                label="정렬"
                value={sortMode}
                options={[
                  { value: 'latest', label: '최신 등록순' },
                  { value: 'popular', label: '인기순' },
                ]}
                onChange={setSortMode}
              />
          </ListingControls>

          <RecruitList
            items={visibleItems}
            variant="public"
            emptyText="조건에 맞는 모집이 없습니다."
            emptyDescription="검색어나 필터를 바꾸면 다른 모집 공고를 확인할 수 있습니다."
            emptyIcon="search"
            emptyActionLabel="필터 초기화"
            onEmptyAction={() => {
              setActiveCategory('all')
              setActiveFilter('all')
              setSortMode('latest')
              setQuery('')
            }}
            appliedIds={appliedIds}
            savedIds={savedIds}
            applications={applications.items}
            isBookmarkPending={bookmarks.isPending}
            bookmarksUnavailable={bookmarks.loading || Boolean(bookmarks.error)}
            onSelectRecruit={onSelectRecruit}
            onOpenApplication={openApplication}
            onToggleSaved={toggleSaved}
          />
        </>
      )}
      </div>
      <ConfirmDialog open={cancelOpen} title="작성을 취소할까요?"
        description="작성 중인 내용은 저장되지 않습니다. 목록으로 돌아갈까요?"
        confirmLabel="작성 취소" cancelLabel="계속 작성"
        onCancel={() => setCancelOpen(false)}
        onConfirm={() => { setCancelOpen(false); setDraft(defaultRecruitDraft); navigate(routes.community.recruit) }} />
    </section>
  )
}
