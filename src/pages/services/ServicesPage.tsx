import { LoadErrorState } from '@/components/ui/LoadErrorState'
import { usePageTransition } from '@/hooks/usePageTransition'
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { TechStackPicker } from '@/components/editor/TechStackPicker'
import { ServiceProjectDetail } from './ServiceProjectDetail'
import { serializeServiceFeatures } from './serviceFeatures'
import { Icon } from '@/components/ui/Icon'
import { SearchField } from '@/components/ui/SearchField'
import { ViewModeToggle } from '@/components/ui/ViewModeToggle'
import { type FilterTabOption } from '@/components/ui/FilterTabs'
import { ListingControls } from '@/components/ui/ListingControls'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { SelectControl } from '@/components/ui/SelectControl'
import { SafeImage } from '@/components/ui/SafeImage'
import { CharacterAvatar } from '@/components/ui/CharacterAvatar'
import { routes } from '@/routes/paths'
import { ServicePage } from '@/pages/services/official/ServicePage'
import { DomainServicePanel } from '@/pages/services/official/DomainServicePanel'
import { CommunityBanner } from '@/components/layout/CommunityBanner'
import { servicesApi } from '@/api/services'
import { attachmentsApi } from '@/api/attachments'
import { resolveApiAssetUrl } from '@/api/client'
import { resolveServicesTab, type ServicesTab } from '@/routes/navigation'
import './services-hub.css'
import './service-projects.css'

export type ServiceCategory = 'productivity' | 'ai' | 'community' | 'learning'
type UserServiceViewMode = 'card' | 'list'
type OfficialServiceMode = 'instance' | 'domain'
export type MemberServiceStatus = '운영중' | '운영중지' | '운영종료' | '운영완료'
type ServiceStatusFilter = 'all' | MemberServiceStatus

export type MemberService = {
  id: string
  title: string
  category: ServiceCategory
  owner: string
  summary: string
  url: string
  githubUrl: string
  imageUrl: string
  additionalImageUrls?: string[]
  tags: string[]
  status: MemberServiceStatus
  audience?: string
  visibility?: string
  period?: string
  description?: string
  features?: string[]
  stack?: string[]
  canEdit?: boolean
}

export type MemberServiceDetail = {
  audience: string
  visibility: string
  period: string
  description: string
  features: string[]
  stack: string[]
}

const serviceStatusFilters: { id: ServiceStatusFilter; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: '운영중', label: '운영중' },
  { id: '운영중지', label: '운영중지' },
  { id: '운영종료', label: '운영종료' },
]
const serviceStatusTabs: FilterTabOption<ServiceStatusFilter>[] = serviceStatusFilters.map((status) => ({
  id: status.id,
  label: status.label,
  tone: status.id === 'all' ? 'all' : 'status',
}))

const toServiceImageUrl = (url?: string | null) => (url ? resolveApiAssetUrl(url) : '')

const emptyServiceDraft = {
  title: '',
  owner: '',
  status: '운영중' as MemberServiceStatus,
  category: 'productivity',
  audience: '',
  description: '',
  features: '',
  url: '',
  githubUrl: '',
  tags: '',
  stack: '',
  imageUrl: '',
  additionalImageUrls: [] as string[],
  summary: '',
}

function serviceToDraft(service: MemberService) {
  return {
    title: service.title,
    owner: service.owner,
    status: service.status,
    category: service.category,
    audience: service.audience ?? '',
    description: service.description ?? '',
    features: (service.features ?? []).join('\n'),
    url: service.url,
    githubUrl: service.githubUrl,
    tags: service.tags.join(', '),
    stack: (service.stack ?? []).join(', '),
    imageUrl: service.imageUrl,
    additionalImageUrls: service.additionalImageUrls ?? [],
    summary: service.summary,
  }
}

function resolveOfficialMode(pathname: string): OfficialServiceMode {
  return pathname === routes.services.domain ||
    pathname === routes.services.officialDomain ||
    pathname.startsWith('/services/official/domain')
    ? 'domain'
    : 'instance'
}

export function ServicesPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { serviceId } = useParams<{ serviceId?: string }>()
  const [selectedStatus, setSelectedStatus] = useState<ServiceStatusFilter>('all')
  const [query, setQuery] = useState('')
  const [viewMode, setViewMode] = useState<UserServiceViewMode>('card')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null)
  const [deletingServiceId, setDeletingServiceId] = useState<string | null>(null)
  const [memberServices, setMemberServices] = useState<MemberService[]>([])
  const [serviceError, setServiceError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [listLoading, setListLoading] = useState(true)
  const [listRevision, setListRevision] = useState(0)
  const [serviceImageError, setServiceImageError] = useState<string | null>(null)
  const [isUploadingServiceImage, setIsUploadingServiceImage] = useState(false)
  const [addDraft, setAddDraft] = useState(emptyServiceDraft)
  const officialMode = resolveOfficialMode(location.pathname)

  const normalizedQuery = query.trim().toLowerCase()
  const activeTab: ServicesTab = resolveServicesTab(location.pathname, location.search)
  const activeBannerTitle =
    activeTab === 'coas'
      ? 'COAS'
      : activeTab === 'official'
        ? (officialMode === 'instance' ? 'JCloud 인스턴스 신청' : '도메인 신청')
        : '유저 서비스'
  const activeBannerDescription =
    activeTab === 'coas'
      ? '코알라와 함께 만들어가는 오픈소스 프로젝트를 소개해요.'
      : activeTab === 'official'
        ? (officialMode === 'instance' ? 'JCloud에서 제공하는 인스턴스를 신청하고 이용하세요.' : '프로젝트에 사용할 코알라 도메인을 신청하세요.')
        : '코알라 멤버들이 직접 만든 서비스를 둘러보세요.'
  const selectedService = activeTab === 'user' && serviceId
    ? memberServices.find((service) => service.id === serviceId)
    : null
  const showServiceForm = showAddForm || editingServiceId !== null
  const formRef = usePageTransition<HTMLFormElement>(String(showServiceForm))

  const visibleServices = useMemo(() => {
    return memberServices.filter((service) => {
      if (selectedStatus !== 'all' && service.status !== selectedStatus) return false
      if (!normalizedQuery) return true

      return `${service.title} ${service.owner} ${service.summary} ${service.tags.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery)
    })
  }, [memberServices, normalizedQuery, selectedStatus])

  useEffect(() => {
    let active = true
    servicesApi.getMemberServices()
      .then((services) => {
        if (!active) return
        setMemberServices(services as MemberService[])
        setListError(null)
      })
      .catch(() => { if (active) setListError('서비스 목록을 불러오지 못했습니다.') })
      .finally(() => { if (active) setListLoading(false) })
    return () => { active = false }
  }, [listRevision])

  const openServiceDetail = (id: string) => {
    navigate(routes.services.userDetail(id))
  }

  const handleServiceItemKeyDown = (event: KeyboardEvent<HTMLElement>, id: string) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    openServiceDetail(id)
  }

  const startCreateService = () => {
    const shouldClose = showAddForm && editingServiceId === null
    setEditingServiceId(null)
    setAddDraft(emptyServiceDraft)
    setServiceError(null)
    setShowAddForm(!shouldClose)
  }

  const startEditService = (service: MemberService) => {
    setEditingServiceId(service.id)
    setAddDraft(serviceToDraft(service))
    setServiceError(null)
    setShowAddForm(true)
    navigate(routes.services.user)
  }

  const handleDeleteService = async (service: MemberService) => {
    if (deletingServiceId || !window.confirm(`"${service.title}" 서비스를 삭제할까요? 이 작업은 되돌릴 수 없습니다.`)) return
    setDeletingServiceId(service.id)
    setServiceError(null)
    try {
      await servicesApi.deleteMemberService(service.id)
      setMemberServices((current) => current.filter((item) => item.id !== service.id))
      navigate(routes.services.user)
    } catch {
      setServiceError('삭제 권한이 없거나 서비스를 삭제하지 못했습니다.')
    } finally {
      setDeletingServiceId(null)
    }
  }

  const closeServiceForm = () => {
    setShowAddForm(false)
    setEditingServiceId(null)
    setAddDraft(emptyServiceDraft)
    setServiceImageError(null)
  }

  const handleSaveService = async (event: FormEvent) => {
    event.preventDefault()
    const features = serializeServiceFeatures(addDraft.features)
    if (features.length > 30 || features.some((feature) => feature.length > 255)) {
      setServiceError('핵심 기능은 최대 30개, 각 항목은 줄바꿈과 공백을 포함해 255자 이하로 입력해 주세요.')
      return
    }
    try {
      const payload = {
        title: addDraft.title.trim(),
        owner: addDraft.owner.trim(),
        status: addDraft.status,
        category: addDraft.category,
        audience: addDraft.audience.trim(),
        description: addDraft.description.trim(),
        features,
        summary: addDraft.summary.trim(),
        url: addDraft.url.trim(),
        githubUrl: addDraft.githubUrl.trim(),
        imageUrl: addDraft.imageUrl.trim(),
        additionalImageUrls: addDraft.additionalImageUrls.slice(0, 5),
        tags: addDraft.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
        stack: addDraft.stack.split(',').map((name) => name.trim()).filter(Boolean),
      }
      const saved = editingServiceId
        ? await servicesApi.updateMemberService(editingServiceId, payload)
        : await servicesApi.createMemberService(payload)
      setMemberServices((current) => {
        const nextService = saved as MemberService
        return current.some((service) => service.id === nextService.id)
          ? current.map((service) => (service.id === nextService.id ? nextService : service))
          : [nextService, ...current]
      })
      closeServiceForm()
      setServiceError(null)
    } catch {
      setServiceError(editingServiceId ? '서비스 수정 권한이 없거나 저장에 실패했습니다.' : '서비스를 추가하지 못했습니다.')
    }
  }

  const handleServiceImageSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setServiceImageError('이미지 파일만 첨부할 수 있습니다.')
      return
    }

    setIsUploadingServiceImage(true)
    setServiceImageError(null)
    try {
      const uploaded = await attachmentsApi.uploadImage(file)
      setAddDraft((current) => ({ ...current, imageUrl: uploaded.url }))
    } catch (error) {
      setServiceImageError(error instanceof Error ? error.message : '이미지를 업로드하지 못했습니다.')
    } finally {
      setIsUploadingServiceImage(false)
    }
  }

  const handleAdditionalServiceImageSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length === 0) return

    const availableSlots = Math.max(0, 5 - addDraft.additionalImageUrls.length)
    const selectedFiles = files.slice(0, availableSlots)

    if (availableSlots === 0) {
      setServiceImageError('추가 이미지는 최대 5개까지 등록할 수 있습니다.')
      return
    }

    if (selectedFiles.some((file) => !file.type.startsWith('image/'))) {
      setServiceImageError('이미지 파일만 첨부할 수 있습니다.')
      return
    }

    setIsUploadingServiceImage(true)
    setServiceImageError(null)
    try {
      const uploadedImages = await Promise.all(selectedFiles.map((file) => attachmentsApi.uploadImage(file)))
      setAddDraft((current) => ({
        ...current,
        additionalImageUrls: [
          ...current.additionalImageUrls,
          ...uploadedImages.map((image) => image.url),
        ].slice(0, 5),
      }))
      if (files.length > selectedFiles.length) {
        setServiceImageError('추가 이미지는 최대 5개까지만 등록됩니다.')
      }
    } catch (error) {
      setServiceImageError(error instanceof Error ? error.message : '이미지를 업로드하지 못했습니다.')
    } finally {
      setIsUploadingServiceImage(false)
    }
  }

  const removeAdditionalServiceImage = (imageUrl: string) => {
    setAddDraft((current) => ({
      ...current,
      additionalImageUrls: current.additionalImageUrls.filter((url) => url !== imageUrl),
    }))
  }

  return (
    <section className="coala-content coala-content--services">
      <div className="member-services">
        {!(activeTab === 'user' && (serviceId || showServiceForm)) && <CommunityBanner title={activeBannerTitle} description={activeBannerDescription} tone="service" />}

        {activeTab === 'coas' ? (
          <div className="coas-hub">
            <section className="coas-intro" aria-labelledby="coas-title">
              <div className="coas-intro-copy">
                <p className="coas-kicker">COAS · 코알라 오픈소스</p>
                <h2 id="coas-title">함께 만들고,<br />직접 운영하는 서비스.</h2>
                <p className="coas-description">동아리에서 만든 프로젝트를 실제 서비스로 이어갑니다.<br />서버와 도메인을 신청하고, GitHub에서 함께 개발해 보세요.</p>
                <div className="coas-actions">
                  <button type="button" onClick={() => navigate(routes.services.official)}>서비스 둘러보기 <Icon name="chevron-right" size={16} /></button>
                  <a href="https://github.com/JBNU-COALA" target="_blank" rel="noopener noreferrer"><Icon name="github" size={20} /> GitHub <span className="coas-external-label"><Icon name="chevron-right" size={16} /><span className="coas-sr-only"> (새 탭)</span></span></a>
                </div>
              </div>
              <div className="coas-project-banner" aria-label="COAS, Coala Open Source Project">
                <div className="coas-project-topline">
                  <span><Icon name="github" size={18} /> JBNU-COALA</span>
                  <span className="coas-project-public">Open source</span>
                </div>
                <div className="coas-project-identity">
                  <img src="/coala-logo.svg" alt="" />
                  <div><strong>COAS<span>.</span></strong><p>Coala Open Source Project</p></div>
                </div>

                <div className="coas-project-bottomline"><span aria-hidden="true">&lt;/&gt;</span></div>
              </div>
            </section>

            <section className="services-showcase" aria-label="서비스 둘러보기">
              <header className="services-showcase-head">
                <div><h3>공식 서비스</h3></div>
                <button type="button" onClick={() => navigate(routes.services.official)}>전체 보기</button>
              </header>
              <div className="official-service-preview-grid">
                <button type="button" className="official-service-preview--jcloud" onClick={() => navigate(routes.services.officialInstance)}>
                  <img className="official-service-preview-logo" src="/jcloud-logo.png" alt="JCloud" width={880} height={167} />
                  <span><strong>JCloud 인스턴스 대여</strong><small>JCloud에서 프로젝트를 배포할 서버를 신청합니다.</small></span>
                  <Icon name="chevron-right" size={17} />
                </button>
                <button type="button" onClick={() => navigate(routes.services.officialDomain)}>
                  <Icon name="globe-color" size={28} />
                  <span><strong>도메인 신청</strong><small>코알라 도메인으로 서비스를 공개합니다.</small></span>
                  <Icon name="chevron-right" size={17} />
                </button>
              </div>
            </section>

            <section className="services-showcase" aria-label="유저 서비스 미리보기">
              <header className="services-showcase-head">
                <div><h3>유저 서비스</h3></div>
                <button type="button" onClick={() => navigate(routes.services.user)}>전체 보기</button>
              </header>
              <div className="member-service-preview-grid">
                {memberServices.map((service) => (
                  <button key={service.id} type="button" onClick={() => openServiceDetail(service.id)}>
                    <span className="member-service-preview-image">
                      <SafeImage
                        src={service.imageUrl ? toServiceImageUrl(service.imageUrl) : '/portal-koala-team.png'}
                        alt=""
                        loading="lazy"
                        fallback={<img src="/portal-koala-team.png" alt="" loading="lazy" />}
                      />
                    </span>
                    <span className="member-service-preview-copy">
                      <small>{service.status}</small>
                      <strong>{service.title}</strong>
                      <span>{service.summary}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : activeTab === 'official' ? (
          <div className="official-service-panel">
            {officialMode === 'instance' ? (
              <ServicePage embedded />
            ) : (
              <DomainServicePanel />
            )}
          </div>
        ) : selectedService ? (
          <>
                    <button
                      type="button"
                      className="ghost-button member-service-back-button"
                      onClick={() => navigate(routes.services.user)}
                    >
                      <Icon name="chevron-left" size={15} />
                      목록으로 돌아가기
                    </button>
              <ServiceProjectDetail service={selectedService} error={serviceError}
                deleting={deletingServiceId === selectedService.id}
                onEdit={() => startEditService(selectedService)}
                onDelete={() => void handleDeleteService(selectedService)} />
          </>
        ) : serviceId ? (
              <section className="surface-card member-service-detail-empty">
                <strong>서비스를 찾을 수 없습니다.</strong>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => navigate(routes.services.user)}
                >
                  목록으로 돌아가기
                </button>
              </section>
        ) : (
          <>
            {!showServiceForm && <ListingControls search={<SearchField value={query} onChange={setQuery} placeholder="서비스명, 만든 유저, 태그 검색" />} actions={<><ViewModeToggle value={viewMode} onChange={setViewMode} />
<button type="button" className="write-post-button" onClick={startCreateService}><Icon name="pencil-color" size={16} />서비스 추가</button></>} className="page-container user-service-controls" label="유저 서비스 필터">
              <SelectControl value={selectedStatus}
                options={serviceStatusTabs.map((tab) => ({ value: tab.id, label: tab.label }))}
                onChange={setSelectedStatus} label="운영 상태" />



            </ListingControls>}

            {serviceError ? <p className="auth-error">{serviceError}</p> : null}

            {showServiceForm ? (
              <form ref={formRef} className="surface-card member-service-form" onSubmit={handleSaveService}>
                <div className="member-service-form-head">
                  <div>
                    <h3>{editingServiceId ? '유저 서비스 수정' : '유저 서비스 추가'}</h3>
                    <p>
                      프로젝트의 소개, 이미지와 사용한 기술을 함께 소개해 주세요.
                    </p>
                  </div>

                </div>
                <div className="member-service-form-grid">
                  <h4 className="project-form-section">기본 정보</h4>
                  <label className="jcloud-field">
                    <span className="jcloud-label">서비스명</span>
                    <input
                      className="jcloud-input"
                      placeholder="서비스 이름"
                      value={addDraft.title}
                      onChange={(event) => setAddDraft({ ...addDraft, title: event.target.value })}
                      required
                    />
                  </label>
                  <label className="jcloud-field">
                    <span className="jcloud-label">카테고리</span>
                    <select className="jcloud-input" value={addDraft.category} onChange={(event) => setAddDraft({ ...addDraft, category: event.target.value })}>
                      <option value="productivity">생산성</option><option value="ai">AI</option><option value="community">커뮤니티</option><option value="learning">교육</option>
                    </select>
                  </label>
                  <label className="jcloud-field member-service-form-wide">
                    <span className="jcloud-label">한 줄 소개</span>
                    <input className="jcloud-input" placeholder="어떤 서비스인지 짧게 소개해 주세요." value={addDraft.summary} onChange={(event) => setAddDraft({ ...addDraft, summary: event.target.value })} required />
                  </label>
                  <label className="jcloud-field">
                    <span className="jcloud-label">만든 사람</span>
                    <input className="jcloud-input" maxLength={50} placeholder="홍길동, 김코알라 (미입력 시 등록자)" value={addDraft.owner} onChange={(event) => setAddDraft({ ...addDraft, owner: event.target.value })} />
                  </label>
                  <label className="jcloud-field">
                    <span className="jcloud-label">운영 상태</span>
                    <select className="jcloud-input" value={addDraft.status} onChange={(event) => setAddDraft({ ...addDraft, status: event.target.value as MemberServiceStatus })}>
                      <option value="운영중">운영 중</option>
                      <option value="운영중지">운영 중지</option>
                      {['운영종료', '운영완료'].includes(addDraft.status) && <option value={addDraft.status}>운영 완료</option>}
                    </select>
                  </label>
                  <label className="jcloud-field">
                    <span className="jcloud-label">서비스 주소</span>
                    <input
                      className="jcloud-input"
                      placeholder="https:// 또는 도메인"
                      value={addDraft.url}
                      onChange={(event) => setAddDraft({ ...addDraft, url: event.target.value })}
                      required
                    />
                  </label>
                  <label className="jcloud-field">
                    <span className="jcloud-label member-service-github-label"><Icon name="github" size={16} />GitHub 링크</span>
                    <input
                      className="jcloud-input"
                      placeholder="https://github.com/..."
                      value={addDraft.githubUrl}
                      onChange={(event) => setAddDraft({ ...addDraft, githubUrl: event.target.value })}
                    />
                  </label>
                  <label className="jcloud-field">
                    <span className="jcloud-label">태그</span>
                    <input
                      className="jcloud-input"
                      placeholder="AI, 생산성, 스터디"
                      value={addDraft.tags}
                      onChange={(event) => setAddDraft({ ...addDraft, tags: event.target.value })}
                      required
                    />
                  </label>
                  <label className="jcloud-field">
                    <span className="jcloud-label">이용 대상 (선택)</span>
                    <input className="jcloud-input" placeholder="예: 스터디를 찾는 대학생" value={addDraft.audience} onChange={(event) => setAddDraft({ ...addDraft, audience: event.target.value })} />
                  </label>
                  <h4 className="project-form-section">사용 기술</h4>
                  <div className="jcloud-field member-service-form-wide">
                    <TechStackPicker value={addDraft.stack} onChange={(stack) => setAddDraft({ ...addDraft, stack })} />
                  </div>
                  <h4 className="project-form-section">프로젝트 이미지</h4>
                  <div className="jcloud-field member-service-form-wide">
                    <span className="jcloud-label">대표 이미지</span>
                    <div className="member-service-image-upload">
                      <label className="member-service-image-upload-button">
                        <Icon name="plus" size={24} />
                        {isUploadingServiceImage && <span>업로드 중...</span>}
                        <input
                          type="file"
                          accept="image/*"
                          aria-label="이미지 첨부"
                          onChange={handleServiceImageSelect}
                          disabled={isUploadingServiceImage}
                        />
                      </label>
                      {addDraft.imageUrl && (
                        <span className="member-service-extra-preview">
                          <SafeImage key={addDraft.imageUrl} src={toServiceImageUrl(addDraft.imageUrl)} alt="대표 이미지 미리보기" />
                          <button type="button" aria-label="대표 이미지 제거" onClick={() => setAddDraft({ ...addDraft, imageUrl: '' })}>
                            <Icon name="close" size={14} />
                          </button>
                        </span>
                      )}

                    </div>
                    {serviceImageError ? <p className="auth-error">{serviceImageError}</p> : null}
                  </div>
                  <div className="jcloud-field member-service-form-wide">
                    <span className="jcloud-label">추가 이미지 ({addDraft.additionalImageUrls.length}/5)</span>
                    <div className="member-service-image-upload">
                      <label className="member-service-image-upload-button">
                        <Icon name="plus" size={24} />
                        {isUploadingServiceImage && <span>업로드 중...</span>}
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          aria-label="추가 이미지 첨부"
                          onChange={handleAdditionalServiceImageSelect}
                          disabled={isUploadingServiceImage || addDraft.additionalImageUrls.length >= 5}
                        />
                      </label>
                      {addDraft.additionalImageUrls.length > 0 ? (
                        <div className="member-service-extra-preview-list">
                          {addDraft.additionalImageUrls.map((imageUrl) => (
                            <span
                              key={imageUrl}
                              className="member-service-extra-preview"
                            >
                              <SafeImage src={toServiceImageUrl(imageUrl)} alt="추가 이미지 미리보기" />
                              <button
                                type="button"
                                aria-label="추가 이미지 제거"
                                onClick={() => removeAdditionalServiceImage(imageUrl)}
                              >
                                <Icon name="close" size={14} />
                              </button>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <h4 className="project-form-section">프로젝트 소개</h4>
                  <label className="jcloud-field member-service-form-wide">
                    <span className="jcloud-label">서비스 소개 및 문제 정의</span>
                    <textarea
                      className="jcloud-textarea"
                      rows={10}
                      placeholder="어떤 문제에서 시작했나요? 서비스의 목적과 해결 방법을 소개해 주세요."
                      value={addDraft.description}
                      onChange={(event) => setAddDraft({ ...addDraft, description: event.target.value })}
                    />
                  </label>
                  <label className="jcloud-field member-service-form-wide">
                    <span className="jcloud-label">핵심 기능 및 해결 방식</span>
                    <textarea className="jcloud-textarea" rows={5} placeholder="주요 기능을 한 줄에 하나씩 입력해 주세요." value={addDraft.features} onChange={(event) => setAddDraft({ ...addDraft, features: event.target.value })} />
                  </label>
                </div>
                <div className="recruit-write-footer">
                  <button type="button" className="ghost-button" onClick={closeServiceForm}>닫기</button>
                  <button type="submit" className="jcloud-submit-button">
                    <Icon name="pencil-color" size={14} />
                    {editingServiceId ? '저장하기' : '추가하기'}
                  </button>
                </div>
              </form>
            ) : null}

            {!showServiceForm && <>
            <ul className={viewMode === 'card' ? 'member-service-grid' : 'member-service-list'}>
              {visibleServices.map((service) => (
                <li
                  key={service.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${service.title} 서비스 안내 열기`}
                  onClick={() => openServiceDetail(service.id)}
                  onKeyDown={(event) => handleServiceItemKeyDown(event, service.id)}
                  className={
                    viewMode === 'card'
                      ? 'surface-card member-service-card member-service-card--with-media'
                      : 'surface-card member-service-list-item'
                  }
                >
                  {viewMode === 'card' ? (
                    <>
                      <div className="member-service-media">
                        <SafeImage
                          src={service.imageUrl ? toServiceImageUrl(service.imageUrl) : '/portal-koala-team.png'}
                          alt=""
                          loading="lazy"
                          fallback={<img src="/portal-koala-team.png" alt="" loading="lazy" />}
                        />
                      </div>
                      <div className="member-service-card-head">
                        <h3>{service.title}</h3>
                        {service.tags.length > 0 && <span className="member-service-title-tags">{service.tags.map(tag => <span key={tag}>{tag}</span>)}</span>}
                        <span className="member-service-status">{service.status}</span>

                      </div>
                      <p>{service.summary}</p>
                      <footer className="member-service-card-footer">
                        <div className="member-service-owner">
                          <CharacterAvatar name={service.owner} size="xs" />
                          <span>{service.owner}</span>
                        </div>
                      </footer>
                    </>
                  ) : (
                    <>
                      <div className="member-service-list-thumbnail">
                        <SafeImage src={service.imageUrl ? toServiceImageUrl(service.imageUrl) : '/portal-koala-team.png'} alt="" loading="lazy" fallback={<img src="/portal-koala-team.png" alt="" loading="lazy" />} />
                      </div>
                      <div className="member-service-list-main">
                        <span className="member-service-status">{service.status}</span>
                        <h3>{service.title}</h3>
                        <p>{service.summary}</p>
                      </div>
                      <div className="member-service-list-side">
                        <span className="member-service-owner"><CharacterAvatar name={service.owner} size="xs" />{service.owner}</span>
                      </div>
                    </>
                  )}
                </li>
              ))}
              {listLoading ? <li className="skeleton-list-slot"><LoadingSkeleton variant={viewMode === 'card' ? 'cards' : 'list'} label="서비스를 불러오는 중입니다." /></li> : listError ? (
                <li><LoadErrorState message={listError} onRetry={() => { setListLoading(true); setListError(null); setListRevision((value) => value + 1) }} /></li>
              ) : visibleServices.length === 0 ? (
                <li className="empty-post-state">조건에 맞는 서비스가 없습니다.</li>
              ) : null}
            </ul>
            </>}
          </>
        )}
      </div>
    </section>
  )
}
