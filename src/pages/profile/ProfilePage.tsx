import { LoadingSkeleton } from '../../shared/ui/LoadingSkeleton'
import { LoadErrorState } from '../../shared/ui/LoadErrorState'
import { usePageTransition } from '../../shared/ui/usePageTransition'
import { useScrollReveal } from '../landing/useScrollReveal'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../shared/auth/AuthContext'
import { isSameUserId } from '../../shared/auth/userIdentity'
import { attachmentsApi } from '../../shared/api/attachments'
import { resolveApiAssetUrl } from '../../shared/api/client'
import { usersApi, type ActivityMember, type AvatarTone, type UserAward, type UserProfileLink } from '../../shared/api/users'
import { CharacterAvatar } from '../../shared/ui/CharacterAvatar'
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog'
import { Icon, type IconName } from '../../shared/ui/Icon'
import { SelectControl } from '../../shared/ui/SelectControl'
import { StudyConnections } from '../../shared/ui/StudyConnections'
import './profile-layout.css'
import { PageFrame } from '../../shared/ui/PageFrame'
import { SectionNav } from '../../shared/ui/SectionNav'
import { ProfileStats } from './ProfileStats'
import { UserDetailsFields } from '../../shared/ui/UserDetailsFields'
import { userDetailsDraft, userDetailsPayload, type UserDetailsDraft } from '../../shared/api/userDetails'
import { routes } from '../../shared/routes'
import { ProfileTasks } from './ProfileTasks'
import { ProfileActivityList } from './ProfileActivityList'
import { useProfileOverview } from './useProfileOverview'
import { authoredItems } from './profileOverview'
import { InterestSettings } from './InterestSettings'

type ProfileTab = 'overview' | 'activity' | 'awards' | 'posts' | 'services'

const genderLabel = {
  MALE: '남성',
  FEMALE: '여성',
  OTHER: '기타',
  PREFER_NOT_TO_SAY: '응답 안 함',
} as const

const academicStatusLabel = {
  PROFESSOR: '교수',
  ASSISTANT: '조교',
  ENROLLED: '재학생',
  ON_LEAVE: '휴학생',
  GRADUATED: '졸업생',
  GENERAL: '일반',
} as const

const awardCategoryLabel: Record<UserAward['category'], string> = {
  competition: '대회',
  hackathon: '해커톤',
  research: '연구',
  club: '동아리',
}

const PROFILE_PHOTO_MAX_SIZE = 3 * 1024 * 1024

const avatarToneOptions: { id: AvatarTone; label: string }[] = [
  { id: 'mint', label: 'Mint' },
  { id: 'sky', label: 'Sky' },
  { id: 'amber', label: 'Amber' },
  { id: 'slate', label: 'Slate' },
  { id: 'sand', label: 'Sand' },
  { id: 'rose', label: 'Rose' },
]

type AccountDraft = UserDetailsDraft

type ProfileCustomizationDraft = {
  avatarTone: AvatarTone
  headline: string
  profileImageUrl: string
  links: UserProfileLink[]
}

const defaultAccountDraft = userDetailsDraft()

const defaultCustomizationDraft: ProfileCustomizationDraft = {
  avatarTone: 'mint',
  headline: '',
  profileImageUrl: '',
  links: [],
}

const createBlankAward = (): UserAward => ({
  awardId: `award-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  title: '',
  organizer: '',
  rank: '',
  awardedAt: new Date().toISOString().slice(0, 10),
  category: 'competition',
  description: '',
  credentialUrl: '',
})

const emptyProfileMember: ActivityMember = {
  id: '0',
  name: '사용자',
  initials: '사',
  tone: 'slate',
  role: '회원',
  grade: '',
  lab: '',
  githubHandle: '',
  githubUrl: '',
  focus: '',
  bio: '',
  activityNote: '',
  awardNote: '',
  recentCommit: '-',
  sharedRepos: [],
  logs: [],
  solvedHandle: '',
  solvedTier: 'unrated',
  solvedCount: 0,
  githubCommits: 0,
  totalPoints: 0,
  awards: [],
}

type ProfilePageProps = {
  profileUserId?: string
}

function formatAwardDate(dateStr: string) {
  const parsed = new Date(dateStr)
  if (Number.isNaN(parsed.getTime())) return dateStr
  return parsed.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long' })
}

function firstNonBlank(...values: Array<string | null | undefined>) {
  return values.find((value) => value !== null && value !== undefined && value.trim() !== '') ?? ''
}

function normalizeGithubHandle(value?: string | null) {
  return value?.trim().replace(/^@+/, '') ?? ''
}

function getGithubProfileUrl(value?: string | null) {
  const handle = normalizeGithubHandle(value)
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(handle)) return null
  return `https://github.com/${encodeURIComponent(handle)}`
}

function getMemberCustomization(member: ActivityMember): ProfileCustomizationDraft {
  return {
    avatarTone: member.customization?.avatarTone ?? member.tone,
    headline: member.customization?.headline ?? '',
    profileImageUrl: member.customization?.profileImageUrl ?? '',
    links: member.customization?.links ?? [],
  }
}

export function ProfilePage({ profileUserId }: ProfilePageProps) {
  const { user } = useAuth()
  const id = profileUserId ?? (user ? String(user.id) : '')
  return <ProfileContent key={`${user?.id ?? 'guest'}:${id}`} profileUserId={id} />
}

function ProfileContent({ profileUserId }: ProfilePageProps) {
  const { isLoggedIn, user, updateUser, logout } = useAuth()
  const navigate = useNavigate()
  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const [params, setParams] = useSearchParams()
  const requestedTab = params.get('tab')
  const tab: ProfileTab = requestedTab === 'activity' || requestedTab === 'awards' || requestedTab === 'posts' || requestedTab === 'services'
    ? requestedTab : 'overview'
  const tabContentRef = usePageTransition<HTMLDivElement>(tab)
  const setTab = (value: ProfileTab) => {
    const next = new URLSearchParams(params)
    if (value === 'overview') next.delete('tab')
    else next.set('tab', value)
    setParams(next)
  }
  const [editing, setEditing] = useState(false)
  const [bio, setBio] = useState('')
  const [activityNote, setActivityNote] = useState('')
  const [awardNote, setAwardNote] = useState('')
  const [sharedReposInput, setSharedReposInput] = useState('')
  const [accountDraft, setAccountDraft] = useState<AccountDraft>(defaultAccountDraft)
  const [sharedRepoDrafts, setSharedRepoDrafts] = useState<string[]>([])
  const [newSharedRepo, setNewSharedRepo] = useState('')
  const [awardDrafts, setAwardDrafts] = useState<UserAward[]>([])
  const [customizationDraft, setCustomizationDraft] = useState<ProfileCustomizationDraft>(defaultCustomizationDraft)
  const [newProfileLink, setNewProfileLink] = useState<UserProfileLink>({ label: '', url: '' })
  const [profileSaveError, setProfileSaveError] = useState('')
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false)
  const [profileSaveState, setProfileSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [isUploadingProfilePhoto, setIsUploadingProfilePhoto] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileRevision, setProfileRevision] = useState(0)
  const [profileDetail, setProfileDetail] = useState<ActivityMember | null>(null)

  const effectiveProfileUserId = profileUserId ?? (user ? String(user.id) : '')
  const profileMember = profileDetail ?? emptyProfileMember
  const isOwnProfile = isLoggedIn && isSameUserId(user?.id, effectiveProfileUserId)
  const canEdit = isOwnProfile && profileMember !== emptyProfileMember
  const overview = useProfileOverview(effectiveProfileUserId, user?.id)
  const authoredContents = authoredItems(overview.data?.items ?? [])
  useEffect(() => {
    if (!canEdit) return
    let active = true
    usersApi.getMyAccount().then((account) => { if (active) updateUser(account) }).catch(() => {})
    return () => { active = false }
  }, [canEdit, user?.id, updateUser])

  const displayName = isOwnProfile ? user?.name ?? profileMember.name ?? user?.email ?? '사용자' : profileMember.name
  const displayRole = isOwnProfile && user?.academicStatus
    ? `${academicStatusLabel[user.academicStatus]} · ${user.grade ?? '-'}학년`
    : `${profileMember.grade} · ${profileMember.role}`
  const profileAffiliation = isOwnProfile
    ? firstNonBlank(user?.lab, user?.department, profileMember.lab, '소속 미입력')
    : profileMember.lab
  const department = isOwnProfile ? user?.department : profileMember.focus?.split(' · ')[0]
  const labParts = profileAffiliation.split(/\s*[:：]\s*/)
  const labName = labParts[0]
  const professor = labParts.slice(1).join(' : ')
  const [labInfoOpen, setLabInfoOpen] = useState(false)
  const profileRevealRef = useScrollReveal(`${tab}-${profileMember.id}-${editing}`, '.profile-section-card, .profile-tab-content li')
  const joinedAt = isOwnProfile && user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long' })
    : profileMember.recentCommit.replace(' 가입', '')
  const profileGithub = isOwnProfile
    ? firstNonBlank(user?.githubId, profileMember.githubHandle)
    : firstNonBlank(profileMember.githubHandle)
  const profileGithubHandle = normalizeGithubHandle(profileGithub)
  const profileGithubLabel = profileGithubHandle ? `@${profileGithubHandle}` : '-'
  const profileGithubUrl = getGithubProfileUrl(profileGithub)
  const profileCustomization = getMemberCustomization(profileMember)
  const displayAvatarTone = editing ? customizationDraft.avatarTone : profileCustomization.avatarTone
  const profileImageUrl = editing ? customizationDraft.profileImageUrl : profileCustomization.profileImageUrl
  const displayProfileImage = resolveApiAssetUrl(profileImageUrl || profilePhoto || '')
  const profileLinks = editing ? customizationDraft.links : profileCustomization.links
  const profileAwards = editing ? awardDrafts : profileMember.awards
  const profileSharedRepos = editing
    ? sharedRepoDrafts.map((repo) => repo.trim()).filter(Boolean)
    : sharedReposInput
      .split(/[\n,]/)
      .map((repo) => repo.trim())
      .filter(Boolean)
  const profilePhotoStorageKey = `coala-profile-photo:${effectiveProfileUserId}`

  useEffect(() => {
    if (typeof window === 'undefined') return
    try { setProfilePhoto(window.localStorage.getItem(profilePhotoStorageKey)) } catch { setProfilePhoto(null) }
    setPhotoError(null)
  }, [profilePhotoStorageKey])

  useEffect(() => {
    const numericProfileUserId = Number(effectiveProfileUserId)
    if (!Number.isSafeInteger(numericProfileUserId) || numericProfileUserId <= 0) {
      setProfileDetail(null)
      setProfileError('올바른 사용자 프로필을 찾을 수 없습니다.')
      return
    }

    let active = true

    usersApi.getUser(numericProfileUserId)
      .then((member) => {
        if (active) { setProfileDetail(member); setProfileError('') }
      })
      .catch(() => {
        if (active) { setProfileDetail(null); setProfileError('프로필을 불러오지 못했습니다.') }
      })

    return () => {
      active = false
    }
  }, [effectiveProfileUserId, profileRevision])

  useEffect(() => { setProfileSaveState('idle') }, [effectiveProfileUserId])

  useEffect(() => {
    if (editing) return
    setBio(firstNonBlank(profileMember.bio, profileMember.focus))
    setActivityNote(profileMember.activityNote ?? '')
    setAwardNote(profileMember.awardNote ?? '')
    setSharedReposInput(profileMember.sharedRepos.join('\n'))
    setSharedRepoDrafts(profileMember.sharedRepos)
    setNewSharedRepo('')
    setAwardDrafts(profileMember.awards)
    setCustomizationDraft(getMemberCustomization(profileMember))
    setNewProfileLink({ label: '', url: '' })
    setAccountDraft(userDetailsDraft(user))
  }, [
    editing,
    user,
    effectiveProfileUserId,
    profileMember,
    profileMember.activityNote,
    profileMember.awardNote,
    profileMember.bio,
    profileMember.focus,
    profileMember.githubHandle,
    profileMember.lab,
    profileMember.name,
    profileMember.sharedRepos,
    profileMember.awards,
    profileMember.customization,
    profileMember.tone,
    user?.academicStatus,
    user?.email,
    user?.gender,
    user?.githubId,
    user?.lab,
    user?.linkedinUrl,
    user?.name,
    user?.studentId,
  ])

  const tabs: { id: ProfileTab; label: string; icon: IconName }[] = [
    { id: 'overview', label: isOwnProfile ? '내 계정 관리' : '프로필', icon: 'profile-color' },
    { id: 'activity', label: '활동 내역', icon: 'calendar-color' },
    { id: 'awards', label: '수상 내역', icon: 'award-color' },
    { id: 'posts', label: '작성 내용', icon: 'file-color' },
    { id: 'services', label: '서비스', icon: 'server-color' },
  ]

  const handlePhotoSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setPhotoError('이미지 파일만 등록할 수 있습니다.')
      return
    }

    if (file.size > PROFILE_PHOTO_MAX_SIZE) {
      setPhotoError('프로필 사진은 3MB 이하만 등록할 수 있습니다.')
      return
    }

    setIsUploadingProfilePhoto(true)
    setPhotoError(null)
    try {
      const uploaded = await attachmentsApi.uploadImage(file)
      setCustomizationDraft((current) => ({ ...current, profileImageUrl: uploaded.url }))
      setProfilePhoto(null)
      window.localStorage.removeItem(profilePhotoStorageKey)
      setEditing(true)
      setProfileSaveState('idle')
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : '이미지를 업로드하지 못했습니다.')
    } finally {
      setIsUploadingProfilePhoto(false)
    }
  }

  const removeProfilePhoto = () => {
    window.localStorage.removeItem(profilePhotoStorageKey)
    setProfilePhoto(null)
    setCustomizationDraft((current) => ({ ...current, profileImageUrl: '' }))
    setEditing(true)
    setProfileSaveState('idle')
    setPhotoError(null)
  }

  useEffect(() => {
    if (profileSaveState !== 'saved') return
    const timer = window.setTimeout(() => setProfileSaveState('idle'), 3500)
    return () => window.clearTimeout(timer)
  }, [profileSaveState])

  const saveProfile = async () => {
    if (!canEdit || profileSaveState === 'saving' || isUploadingProfilePhoto) return
    setProfileSaveError('')
    setProfileSaveState('saving')
    try {
      const normalizedRepos = sharedRepoDrafts.map((repo) => repo.trim()).filter(Boolean)
      const normalizedAwards = awardDrafts
        .map((award) => ({
          ...award,
          title: award.title.trim(),
          organizer: award.organizer.trim(),
          rank: award.rank.trim(),
          awardedAt: award.awardedAt.trim(),
          description: award.description.trim(),
          credentialUrl: award.credentialUrl?.trim(),
        }))
        .filter((award) => award.title)
      const normalizedCustomization: ProfileCustomizationDraft = {
        avatarTone: customizationDraft.avatarTone,
        headline: customizationDraft.headline.trim(),
        profileImageUrl: customizationDraft.profileImageUrl.trim(),
        links: customizationDraft.links
          .map((link) => ({ label: link.label.trim(), url: link.url.trim() }))
          .filter((link) => link.label && /^https?:\/\//i.test(link.url))
          .slice(0, 5),
      }
      const updated = await usersApi.updateMyProfile({
        details: userDetailsPayload(accountDraft),
        bio,
        activityNote,
        awardNote: JSON.stringify(normalizedAwards),
        sharedRepositories: normalizedRepos.join('\n'),
        customization: JSON.stringify(normalizedCustomization),
      })
      setProfileDetail(updated)
      setAwardDrafts(updated.awards)
      setSharedRepoDrafts(updated.sharedRepos)
      setSharedReposInput(updated.sharedRepos.join('\n'))
      setCustomizationDraft(getMemberCustomization(updated))
      setNewProfileLink({ label: '', url: '' })
      void usersApi.getMyAccount().then(updateUser).catch(() => {})
      setEditing(false)
      setProfileSaveState('saved')
    } catch (error) {
      setProfileSaveError(error instanceof Error ? error.message : '프로필을 저장하지 못했습니다.')
      setProfileSaveState('error')
    }
  }

  const handleEditClick = () => {
    if (!editing) {
      setEditing(true)
      setProfileSaveState('idle')
      return
    }
    setSaveConfirmOpen(true)
  }

  const updateCustomizationDraft = <K extends keyof ProfileCustomizationDraft>(
    key: K,
    value: ProfileCustomizationDraft[K],
  ) => {
    setCustomizationDraft((current) => ({ ...current, [key]: value }))
  }

  const updateProfileLink = (index: number, key: keyof UserProfileLink, value: string) => {
    setCustomizationDraft((current) => ({
      ...current,
      links: current.links.map((link, linkIndex) => (
        linkIndex === index ? { ...link, [key]: value } : link
      )),
    }))
  }

  const addProfileLink = () => {
    const label = newProfileLink.label.trim()
    const url = newProfileLink.url.trim()
    if (!label || !/^https?:\/\//i.test(url)) return
    setCustomizationDraft((current) => ({
      ...current,
      links: [...current.links, { label, url }].slice(0, 5),
    }))
    setNewProfileLink({ label: '', url: '' })
  }

  const removeProfileLink = (index: number) => {
    setCustomizationDraft((current) => ({
      ...current,
      links: current.links.filter((_link, linkIndex) => linkIndex !== index),
    }))
  }

  const addSharedRepo = () => {
    const repo = newSharedRepo.trim()
    if (!repo) return
    setSharedRepoDrafts((current) => [...new Set([...current, repo])])
    setNewSharedRepo('')
  }

  const updateSharedRepo = (index: number, value: string) => {
    setSharedRepoDrafts((current) => current.map((repo, repoIndex) => (repoIndex === index ? value : repo)))
  }

  const removeSharedRepo = (index: number) => {
    setSharedRepoDrafts((current) => current.filter((_repo, repoIndex) => repoIndex !== index))
  }

  const updateAwardDraft = <K extends keyof UserAward>(index: number, key: K, value: UserAward[K]) => {
    setAwardDrafts((current) =>
      current.map((award, awardIndex) => (
        awardIndex === index ? { ...award, [key]: value } : award
      )),
    )
  }

  const removeAwardDraft = async (index: number, button: HTMLButtonElement) => {
    const id = awardDrafts[index]?.awardId
    if (!id) return
    const card = button.closest<HTMLElement>('.profile-award-edit-item')
    button.disabled = true
    if (card && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      card.style.overflow = 'hidden'
      await card.animate([
        { height: `${card.offsetHeight}px`, opacity: 1, transform: 'translateY(0)' },
        { height: '0px', opacity: 0, transform: 'translateY(-6px)', paddingTop: '0px', paddingBottom: '0px', borderWidth: '0px' },
      ], { duration: 220, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => undefined)
    }
    setAwardDrafts((current) => current.filter((award) => award.awardId !== id))
  }

  const startAddSharedRepo = () => {
    if (!canEdit) return
    setTab('activity')
    setEditing(true)
    setProfileSaveState('idle')
  }

  const startAddAward = () => {
    if (!canEdit) return
    setTab('awards')
    setEditing(true)
    setProfileSaveState('idle')
    setAwardDrafts((current) => [...current, createBlankAward()])
  }

  const profileEditActions = (canEdit ? (
            <div className="profile-edit-actions">
            {editing && <button type="button" className="profile-cancel-icon" aria-label="프로필 편집 취소" title="프로필 편집 취소" disabled={profileSaveState === 'saving' || isUploadingProfilePhoto}
              onClick={() => { setEditing(false); setProfileSaveState('idle'); setPhotoError(null) }}><Icon name="close" size={20} /></button>}
            <button
              type="button"
              className={editing ? 'profile-edit-button profile-edit-button--active' : 'profile-edit-button'}
              aria-label={editing ? '프로필 저장' : '프로필 편집'}
              title={editing ? '프로필 저장' : '프로필 편집'}
              onClick={handleEditClick}
              disabled={profileSaveState === 'saving' || isUploadingProfilePhoto}
            >
              <Icon name="pencil-color" size={20} />

            </button>
            </div>
          ) : null);


  if (profileMember === emptyProfileMember) return (
    <PageFrame title="프로필" tone="users">
      {profileError ? <LoadErrorState message={profileError} onRetry={() => { setProfileError(''); setProfileRevision((value) => value + 1) }} /> : <><LoadingSkeleton variant="members" count={1} label="프로필을 불러오는 중입니다." /><LoadingSkeleton variant="cards" count={3} label="프로필 활동을 불러오는 중입니다." /></>}
    </PageFrame>
  )

  return (
    <section className="coala-content coala-content--profile profile-settings">
      <div className="page-container" ref={profileRevealRef}>
        <h1 className="profile-settings-title">{isOwnProfile ? '마이페이지' : '프로필'}</h1>
        <div className="profile-settings-layout">
          <aside className="profile-settings-sidebar">
            <SectionNav label="프로필 메뉴" items={tabs} value={tab} onChange={setTab} />
            {isOwnProfile && <>
              <button type="button" className="profile-settings-logout" onClick={async () => { await logout(); navigate('/') }}><Icon name="logout-color" size={20} />로그아웃</button>
            </>}
          </aside>
          <div className={`profile-page profile-settings-main${editing ? ' is-editing' : ''}`}>
            <div className="profile-editor-heading">{editing && <h2 className="profile-settings-section-title">프로필 편집</h2>}
          {tab !== 'overview' && tab !== 'activity' && profileEditActions}
</div>
        <div className="profile-page-hero surface-card">
          <div className="profile-page-hero-main">
            <div className="profile-photo-panel">
              {canEdit ? (
                <button
                  type="button"
                  className="profile-avatar-upload"
                  aria-label={isUploadingProfilePhoto ? '프로필 사진 업로드 중' : '프로필 사진 변경'}
                  title="프로필 사진 변경"
                  aria-busy={isUploadingProfilePhoto}
                  disabled={isUploadingProfilePhoto || profileSaveState === 'saving'}
                  onClick={() => photoInputRef.current?.click()}
                >
              <CharacterAvatar
                name={displayName}
                seed={effectiveProfileUserId || displayName}
                gender={isOwnProfile ? user?.gender : undefined}
                src={displayProfileImage}
                size="xl"
                className={`profile-page-avatar profile-page-avatar--${displayAvatarTone}${displayProfileImage ? ' profile-page-avatar--image' : ''}`}
              />
                </button>
              ) : (
              <CharacterAvatar
                name={displayName}
                seed={effectiveProfileUserId || displayName}
                gender={isOwnProfile ? user?.gender : undefined}
                src={displayProfileImage}
                size="xl"
                className={`profile-page-avatar profile-page-avatar--${displayAvatarTone}${displayProfileImage ? ' profile-page-avatar--image' : ''}`}
              />
              )}
              {canEdit ? (
                <div className="profile-photo-controls">
                  {displayProfileImage ? (
                    <button type="button" className="profile-photo-button profile-photo-button--muted" disabled={isUploadingProfilePhoto || profileSaveState === 'saving'} onClick={removeProfilePhoto}>
                      삭제
                    </button>
                  ) : null}
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="profile-photo-input"
                    onChange={handlePhotoSelect}
                    disabled={isUploadingProfilePhoto || profileSaveState === 'saving'}
                  />
                  {photoError ? <p className="profile-photo-error">{photoError}</p> : null}
                </div>
              ) : null}
            </div>
            <div className="profile-page-identity">
              <div className="profile-identity-heading"><div className="profile-name-row"><div className="profile-name-affiliation"><h2 className="profile-page-name">{displayName}</h2>{department && <span className="profile-department">{department}</span>}</div>{tab === 'activity' && profileEditActions}</div>{joinedAt ? <p className="profile-joined-top">{joinedAt} 가입</p> : null}</div>
              <p className="profile-page-role">{displayRole}</p>
              <div className="profile-page-meta">
                {labName && labName !== department && <span className="profile-lab-badge" onMouseEnter={() => setLabInfoOpen(true)} onMouseLeave={() => setLabInfoOpen(false)}>
                  <button type="button" aria-expanded={professor ? labInfoOpen : undefined} onClick={() => setLabInfoOpen(!labInfoOpen)} onBlur={() => setLabInfoOpen(false)} onKeyDown={(event) => { if (event.key === 'Escape') setLabInfoOpen(false) }}>{labName}</button>
                  {professor && labInfoOpen && <span className="profile-lab-professor" role="status">{professor}</span>}
                </span>}
                {profileGithubUrl ? (
                  <a href={profileGithubUrl} target="_blank" rel="noreferrer">
                    <Icon name="github" size={15} />
                    {profileGithubLabel}
                  </a>
                ) : (
                  <span>{profileGithubLabel}</span>
                )}
              </div>
              {profileLinks.length > 0 ? (
                <div className="profile-public-links">
                  {profileLinks.map((link) => (
                    <a key={`${link.label}-${link.url}`} href={link.url} target="_blank" rel="noreferrer">
                      {link.label}
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

        </div>
        {profileSaveState === 'error' ? <p className="profile-save-message profile-save-message--error" role="alert">{profileSaveError}</p> : null}
        {profileSaveState === 'saved' ? <p className="profile-save-message profile-save-message--success" role="status">프로필을 저장했습니다.</p> : null}

        <div ref={tabContentRef} className="profile-tab-content">
        {tab === 'overview' ? (
          <>
          <div className="profile-section-grid profile-section-grid--overview">
            <div className="surface-card profile-section-card">
              <h3 className="profile-section-title">소개</h3>
              {editing ? (
                <textarea
                  className="profile-bio-textarea"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={4}
                />
              ) : (
                <p className="profile-bio-text">{bio}</p>
              )}
            </div>

            <div className="surface-card profile-section-card">
              <div className="profile-section-title-row profile-basic-heading"><h3 className="profile-section-title">기본 정보</h3>{profileEditActions}</div>
              {editing ? (
                <UserDetailsFields value={accountDraft} onChange={setAccountDraft}
                  email={user?.email ?? ''} disabled={profileSaveState === 'saving'} />
              ) : canEdit ? (
                <ul className="profile-handles-list">
                  {[['닉네임', user?.nickname], ['생년월일', user?.birthDate], ['학년', user?.grade ? `${user.grade}학년` : '']].map(([label, value]) => (
                    <li className="profile-handle-item" key={label}>
                      <span className="profile-handle-icon"><Icon name="user" size={14} /></span>
                      <span className="profile-handle-body"><span className="profile-handle-service">{label}</span>
                        <span className="profile-handle-value">{value || '등록 안 함'}</span></span>
                    </li>
                  ))}
                  <li className="profile-handle-item">
                    <span className="profile-handle-icon profile-handle-icon--github">
                      <Icon name="user" size={14} />
                    </span>
                    <span className="profile-handle-body">
                      <span className="profile-handle-service">이메일</span>
                      <span className="profile-handle-value">{user?.email ?? '-'}</span>
                    </span>
                  </li>
                  <li className="profile-handle-item">
                    <span className="profile-handle-icon profile-handle-icon--github">
                      <Icon name="file" size={14} />
                    </span>
                    <span className="profile-handle-body">
                      <span className="profile-handle-service">학번</span>
                      <span className="profile-handle-value">{user?.studentId ?? '-'}</span>
                    </span>
                  </li>
                  <li className="profile-handle-item">
                    <span className="profile-handle-icon profile-handle-icon--github">
                      <Icon name="users" size={14} />
                    </span>
                    <span className="profile-handle-body">
                      <span className="profile-handle-service"><img src="/jbnu-emblem.svg" alt="" width={18} height={18} />소속 / 연구실</span>
                      <span className="profile-handle-value">
                        {firstNonBlank(user?.department, '소속 미입력')} · {firstNonBlank(user?.lab, '연구실 미입력')}
                      </span>
                    </span>
                  </li>
                  <li className="profile-handle-item">
                    <span className="profile-handle-icon profile-handle-icon--github">
                      <Icon name="users" size={14} />
                    </span>
                    <span className="profile-handle-body">
                      <span className="profile-handle-service">성별 / 학적</span>
                      <span className="profile-handle-value">
                        {user?.gender ? genderLabel[user.gender] : '-'} ·{' '}
                        {user?.academicStatus ? academicStatusLabel[user.academicStatus] : '-'}
                      </span>
                    </span>
                  </li>
                  <li className="profile-handle-item">
                    <span className="profile-handle-icon profile-handle-icon--github">
                      <Icon name="network" size={14} />
                    </span>
                    <span className="profile-handle-body">
                      <span className="profile-handle-service"><Icon name="github" size={16} />GitHub</span>
                      {profileGithubUrl ? (
                        <a className="profile-handle-value profile-handle-link" href={profileGithubUrl} target="_blank" rel="noreferrer">
                          {profileGithubLabel}
                        </a>
                      ) : (
                        <span className="profile-handle-value">{profileGithubLabel}</span>
                      )}
                    </span>
                  </li>
                  <li className="profile-handle-item">
                    <span className="profile-handle-body">
                      <span className="profile-handle-service"><img src="/baekjoon-favicon.ico" width={18} height={18} alt="" />백준 ID</span>
                      <span className="profile-handle-value">{user?.baekjoonId || '등록 안 함'}</span>
                    </span>
                  </li>
                  <li className="profile-handle-item">
                    <span className="profile-handle-icon profile-handle-icon--github">
                      <Icon name="link" size={14} />
                    </span>
                    <span className="profile-handle-body">
                      <span className="profile-handle-service"><Icon name="linkedin" size={18} />LinkedIn</span>
                      <span className="profile-handle-value">{user?.linkedinUrl ?? '등록 안 함'}</span>
                    </span>
                  </li>
                </ul>
              ) : (
                <ul className="profile-handles-list">
                  <li className="profile-handle-item">
                    <span className="profile-handle-icon profile-handle-icon--github">
                      <Icon name="network" size={14} />
                    </span>
                    <span className="profile-handle-body">
                      <span className="profile-handle-service"><Icon name="github" size={16} />GitHub</span>
                      {profileGithubUrl ? (
                        <a className="profile-handle-value profile-handle-link" href={profileGithubUrl} target="_blank" rel="noreferrer">
                          {profileGithubLabel}
                        </a>
                      ) : (
                        <span className="profile-handle-value">{profileGithubLabel}</span>
                      )}
                    </span>
                  </li>
                  <li className="profile-handle-item">
                    <span className="profile-handle-icon profile-handle-icon--github">
                      <Icon name="users" size={14} />
                    </span>
                    <span className="profile-handle-body">
                      <span className="profile-handle-service"><img src="/jbnu-emblem.svg" alt="" width={18} height={18} />소속</span>
                      <span className="profile-handle-value">{profileMember.lab}</span>
                    </span>
                  </li>
                  <li className="profile-handle-item">
                    <span className="profile-handle-icon profile-handle-icon--github">
                      <Icon name="file" size={14} />
                    </span>
                    <span className="profile-handle-body">
                      <span className="profile-handle-service">역할</span>
                      <span className="profile-handle-value">{profileMember.role}</span>
                    </span>
                  </li>
                </ul>
              )}
            </div>
            <div className="surface-card profile-section-card profile-custom-card">
              <h3 className="profile-section-title">프로필 꾸미기 · 소셜 링크</h3>
              {editing ? (
                <div className="profile-custom-editor">
                  <label className="profile-edit-field profile-edit-field--wide">
                    <span>한 줄 소개</span>
                    <input
                      className="auth-input"
                      maxLength={120}
                      value={customizationDraft.headline}
                      placeholder="프로필 상단에 보여줄 문장"
                      onChange={(event) => updateCustomizationDraft('headline', event.target.value)}
                    />
                  </label>
                  <div className="profile-edit-field profile-edit-field--wide">
                    <span>아바타 톤</span>
                    <div className="profile-tone-picker">
                      {avatarToneOptions.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          className={customizationDraft.avatarTone === option.id ? 'profile-tone-button is-active' : 'profile-tone-button'}
                          onClick={() => updateCustomizationDraft('avatarTone', option.id)}
                        >
                          <span className={`profile-tone-swatch profile-tone-swatch--${option.id}`} />
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="profile-edit-field profile-edit-field--wide">
                    <span>공개 링크</span>
                    <div className="profile-repeat-editor">
                      {customizationDraft.links.map((link, index) => (
                        <div className="profile-repeat-row profile-repeat-row--link" key={index}>
                          <input
                            className="auth-input"
                            value={link.label}
                            placeholder="라벨"
                            onChange={(event) => updateProfileLink(index, 'label', event.target.value)}
                          />
                          <input
                            className="auth-input"
                            value={link.url}
                            placeholder="https://..."
                            onChange={(event) => updateProfileLink(index, 'url', event.target.value)}
                          />
                          <button type="button" className="ghost-button" onClick={() => removeProfileLink(index)}>
                            삭제
                          </button>
                        </div>
                      ))}
                      {customizationDraft.links.length < 5 ? (
                        <div className="profile-repeat-row profile-repeat-row--link">
                          <input
                            className="auth-input"
                            value={newProfileLink.label}
                            placeholder="라벨"
                            onChange={(event) => setNewProfileLink((current) => ({ ...current, label: event.target.value }))}
                          />
                          <input
                            className="auth-input"
                            value={newProfileLink.url}
                            placeholder="https://..."
                            onChange={(event) => setNewProfileLink((current) => ({ ...current, url: event.target.value }))}
                          />
                          <button type="button" className="ghost-button" onClick={addProfileLink}>
                            <Icon name="plus" size={13} />
                            추가
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : profileLinks.length > 0 ? (
                <div className="profile-link-list">
                  {profileLinks.map((link) => (
                    <a key={`${link.label}-${link.url}`} href={link.url} target="_blank" rel="noreferrer">
                      <Icon name="link" size={13} />
                      {link.label}
                    </a>
                  ))}
                </div>
              ) : (
                <p className="profile-empty-text">등록된 공개 링크가 없습니다.</p>
              )}
            </div>
          </div>
          </>
        ) : null}

        {tab === 'activity' ? (
          <div className="profile-section-grid profile-section-grid--single">
            <ProfileTasks userId={effectiveProfileUserId} ownProfile={isOwnProfile} overview={overview.data} />
            {overview.error && <LoadErrorState message={overview.error} onRetry={overview.retry} />}

            <ProfileStats points={profileMember.totalPoints} commits={profileMember.githubCommits}
            repositories={profileMember.sharedRepos.length} awards={profileAwards.length}
            posts={overview.data ? authoredContents.length : undefined}
            onAddRepository={canEdit ? startAddSharedRepo : undefined} onAddAward={canEdit ? startAddAward : undefined} />

            <StudyConnections userId={effectiveProfileUserId} ownProfile={isOwnProfile} />
            <section className="profile-section-card">
              <h3 className="profile-section-title">활동 · 출석 기록</h3>
              <ProfileActivityList {...overview} items={(overview.data?.items ?? []).filter((item) => item.kind === 'study')} />
            </section>
            <div className="surface-card profile-section-card">
              <h3 className="profile-section-title"><Icon name="github" size={20} /> GitHub 현황</h3>
              <div className="profile-activity-block">
                <div className="profile-activity-row">
                  <span className="profile-activity-label">핸들</span>
                  {profileGithubUrl ? (
                    <a className="profile-activity-value profile-activity-link" href={profileGithubUrl} target="_blank" rel="noreferrer">
                      {profileGithubLabel}
                    </a>
                  ) : (
                    <span className="profile-activity-value profile-activity-value--mono">{profileGithubLabel}</span>
                  )}
                </div>
                <div className="profile-activity-row">
                  <span className="profile-activity-label">최근 커밋</span>
                  <span className="profile-activity-value profile-activity-value--github">
                    {profileMember.githubCommits}개
                  </span>
                </div>
                <div className={`profile-activity-row${editing ? ' profile-repositories-edit' : ''}`}>
                  <span className="profile-activity-label">
                    저장소
                    {canEdit && !editing ? (
                      <button type="button" className="profile-inline-add-button" onClick={startAddSharedRepo} aria-label="공유 저장소 추가">
                        <Icon name="plus" size={13} />
                      </button>
                    ) : null}
                  </span>
                  {editing ? (
                    <div className="profile-repeat-editor">
                      {sharedRepoDrafts.map((repo, index) => (
                        <div className="profile-repeat-row" key={index}>
                          <input
                            className="auth-input"
                            value={repo}
                            aria-label={`저장소 ${index + 1}`}
                            placeholder="owner/repository"
                            onChange={(event) => updateSharedRepo(index, event.target.value)}
                          />
                          <button type="button" className="ghost-button" onClick={() => removeSharedRepo(index)}>
                            삭제
                          </button>
                        </div>
                      ))}
                      <div className="profile-repeat-row">
                        <input
                          className="auth-input"
                          value={newSharedRepo}
                          aria-label="새 저장소"
                          placeholder="owner/repository"
                          onChange={(event) => setNewSharedRepo(event.target.value)}
                        />
                        <button type="button" className="ghost-button" onClick={addSharedRepo}>
                          <Icon name="plus" size={13} />
                          추가
                        </button>
                      </div>
                    </div>
                  ) : (
                    <span className="profile-repo-list">
                      {profileSharedRepos.length > 0 ? (
                        profileSharedRepos.map((repo) => <span key={repo}>{repo}</span>)
                      ) : (
                        <span className="profile-empty-text">공유 저장소가 없습니다.</span>
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="surface-card profile-section-card">
              <h3 className="profile-section-title">활동 내역</h3>
              {editing ? (
                <textarea
                  className="profile-bio-textarea"
                  value={activityNote}
                  onChange={(event) => setActivityNote(event.target.value)}
                  rows={6}
                  placeholder="공유하고 싶은 활동 내역을 입력하세요."
                />
              ) : activityNote ? (
                <p className="profile-bio-text">{activityNote}</p>
              ) : (
                <p className="profile-empty-text">등록된 활동 내역이 없습니다.</p>
              )}
            </div>
          </div>
        ) : null}

        {tab === 'awards' ? (
          <div className="surface-card profile-section-card">
            <div className="profile-section-title-row">
              <h3 className="profile-section-title"><Icon name="award-color" size={20} />수상 내역</h3>
              {canEdit ? (
                <button type="button" className="profile-inline-add-button" onClick={startAddAward} aria-label="수상 내역 추가">
                  <Icon name="plus" size={13} />
                </button>
              ) : null}
            </div>
            {editing ? (
              <div className="profile-award-editor">
                {awardDrafts.map((award, index) => (
                  <div className="profile-award-edit-item" key={award.awardId}>
                    <div className="profile-award-edit-grid">
                      <label className="profile-edit-field">
                        <span>수상명</span>
                        <input
                          className="auth-input"
                          value={award.title}
                          onChange={(event) => updateAwardDraft(index, 'title', event.target.value)}
                        />
                      </label>
                      <label className="profile-edit-field">
                        <span>주최</span>
                        <input
                          className="auth-input"
                          value={award.organizer}
                          onChange={(event) => updateAwardDraft(index, 'organizer', event.target.value)}
                        />
                      </label>
                      <label className="profile-edit-field">
                        <span>등수</span>
                        <input
                          className="auth-input"
                          value={award.rank}
                          onChange={(event) => updateAwardDraft(index, 'rank', event.target.value)}
                        />
                      </label>
                      <label className="profile-edit-field">
                        <span>날짜</span>
                        <input
                          className="auth-input"
                          type="date"
                          value={award.awardedAt}
                          onChange={(event) => updateAwardDraft(index, 'awardedAt', event.target.value)}
                        />
                      </label>
                      <label className="profile-edit-field">
                        <span>분류</span>
                        <SelectControl
                          className="profile-award-select"
                          label="수상 분류"
                          value={award.category}
                          onChange={(value) => updateAwardDraft(index, 'category', value)}
                          options={Object.entries(awardCategoryLabel).map(([value, label]) => ({ value: value as UserAward['category'], label }))}
                        />
                      </label>
                      <label className="profile-edit-field">
                        <span>확인 링크</span>
                        <input
                          className="auth-input"
                          type="url"
                          value={award.credentialUrl ?? ''}
                          onChange={(event) => updateAwardDraft(index, 'credentialUrl', event.target.value)}
                        />
                      </label>
                      <label className="profile-edit-field profile-edit-field--wide">
                        <span>설명</span>
                        <input
                          className="auth-input"
                          value={award.description}
                          onChange={(event) => updateAwardDraft(index, 'description', event.target.value)}
                        />
                      </label>
                    </div>
                    <button type="button" className="ghost-button" onClick={(event) => void removeAwardDraft(index, event.currentTarget)}>
                      삭제
                    </button>
                  </div>
                ))}
              </div>
            ) : awardNote && !awardNote.trim().startsWith('[') ? (
              <p className="profile-bio-text profile-award-note">{awardNote}</p>
            ) : null}
            {editing ? (awardDrafts.length === 0 && <p className="profile-empty-text">등록된 수상 내역이 없습니다.</p>) : profileAwards.length === 0 ? (
              <p className="profile-empty-text">등록된 수상 내역이 없습니다.</p>
            ) : (
              <ul className="profile-award-list">
                {profileAwards.map((award) => (
                  <li key={award.awardId} className="profile-award-item">
                    <div className="profile-award-main">
                      <span className={`profile-award-category profile-award-category--${award.category}`}>
                        {awardCategoryLabel[award.category]}
                      </span>
                      <p className="profile-award-title">{award.title}</p>
                      <p className="profile-award-description">{award.description}</p>
                    </div>
                    <div className="profile-award-meta">
                      {award.rank && <strong>{award.rank}</strong>}
                      <span>{award.organizer}</span>
                      <span>{formatAwardDate(award.awardedAt)}</span>
                      {award.credentialUrl ? (
                        <a href={award.credentialUrl} target="_blank" rel="noreferrer">
                          확인 링크
                        </a>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {tab === 'posts' ? (
          <div className="surface-card profile-section-card">
            <h3 className="profile-section-title"><Icon name="file-color" size={20} />작성 내용</h3>
            <ProfileActivityList {...overview} items={authoredContents} emptyText="작성한 내용이 없습니다." />
          </div>
        ) : null}
        {isOwnProfile && tab === 'overview' && !editing && <InterestSettings key={effectiveProfileUserId} />}
        {tab === 'services' && <section className="profile-section-card profile-services">
          <div className="profile-section-title-row"><h3 className="profile-section-title"><Icon name="server-color" size={20} />서비스{isOwnProfile ? ' · 신청 내역' : ''}</h3>
            <Link to={routes.services.user}>서비스 둘러보기<Icon name="chevron-right" size={14} /></Link>
          </div>
          <ProfileActivityList {...overview} items={(overview.data?.items ?? []).filter((item) => ['service', 'instance', 'domain'].includes(item.kind))}
            emptyText="등록된 서비스 내역이 없습니다." />
        </section>}
        </div>
          </div>
        </div>
      </div>
      <ConfirmDialog open={saveConfirmOpen} title="프로필 편집을 완료할까요?"
        description="확인을 누르면 변경한 내용이 프로필에 반영됩니다."
        confirmLabel="확인" cancelLabel="계속 편집"
        onCancel={() => setSaveConfirmOpen(false)}
        onConfirm={() => { setSaveConfirmOpen(false); void saveProfile() }} />
    </section>
  )
}

