import type { FormEvent } from 'react'
import type { RecruitCategory, RecruitStatus } from '../../shared/api/recruits'
import { Icon } from '../../shared/ui/Icon'
import { SelectControl, type SelectControlOption } from '../../shared/ui/SelectControl'
import { RecruitTagField } from './RecruitTagField'
import { TechStackPicker } from '../../shared/ui/TechStackPicker'
import { RecruitRoleFields } from './RecruitRoleFields'
import type { RecruitDraft } from './recruitDraft'

const categoryOptions: SelectControlOption<RecruitCategory>[] = [
  { value: 'study', label: '스터디' },
  { value: 'project', label: '프로젝트' },
  { value: 'tutoring', label: '멘토링' },
]
const statusOptions: SelectControlOption<RecruitStatus>[] = [
  { value: 'open', label: '모집중' },
  { value: 'closing-soon', label: '마감 임박' },
  { value: 'closed', label: '마감' },
]

type RecruitEditFormProps = {
  draft: RecruitDraft
  saving: boolean
  error: string | null
  onChange: <K extends keyof RecruitDraft>(key: K, value: RecruitDraft[K]) => void
  onSubmit: (event: FormEvent) => void
  onCancel: () => void
}

/** 모집 공고 편집 화면. 원문 대신 이 화면만 보여 편집 중인 내용에 집중하게 한다. */
export function RecruitEditForm({ draft, saving, error, onChange, onSubmit, onCancel }: RecruitEditFormProps) {
  return (
    <div className="recruit-detail-main recruit-edit-page">
      <button type="button" className="recruit-detail-back" onClick={onCancel}>
        <Icon name="chevron-left" size={14} />
        편집 취소하고 돌아가기
      </button>
      <article className="recruit-detail-card recruit-edit-card">
        <header className="recruit-edit-header">
          <h1>공고 편집</h1>
          <p>수정한 내용은 저장하기를 눌러야 반영됩니다.</p>
        </header>
        {error ? <p className="auth-error" role="alert">{error}</p> : null}
        <form className="recruit-edit-form" onSubmit={onSubmit}>
          <label className="jcloud-field">
            <span className="jcloud-label">제목</span>
            <input autoFocus className="jcloud-input" value={draft.title} onChange={(event) => onChange('title', event.target.value)} />
          </label>
          <label className="jcloud-field">
            <span className="jcloud-label">한 줄 소개</span>
            <input className="jcloud-input" value={draft.shortDesc} onChange={(event) => onChange('shortDesc', event.target.value)} />
          </label>
          <div className="jcloud-field-row">
            <div className="jcloud-field">
              <span className="jcloud-label">분류</span>
              <SelectControl<RecruitCategory> label="분류" value={draft.category} options={categoryOptions}
                onChange={(value) => onChange('category', value)} />
            </div>
            <div className="jcloud-field">
              <span className="jcloud-label">상태</span>
              <SelectControl<RecruitStatus> label="상태" value={draft.status ?? 'open'} options={statusOptions}
                onChange={(value) => onChange('status', value)} />
            </div>
          </div>
          <RecruitRoleFields roles={draft.roles} onChange={(roles) => onChange('roles', roles)} />
          <TechStackPicker value={draft.techStack} onChange={(value) => onChange('techStack', value)} />
          <div className="jcloud-field-row">
            <label className="jcloud-field">
              <span className="jcloud-label">진행 방식</span>
              <input className="jcloud-input" value={draft.meetingType} onChange={(event) => onChange('meetingType', event.target.value)} />
            </label>
            <label className="jcloud-field">
              <span className="jcloud-label">예상 기간</span>
              <input className="jcloud-input" value={draft.expectedDuration} onChange={(event) => onChange('expectedDuration', event.target.value)} />
            </label>
          </div>
          <RecruitTagField value={draft.tags} onChange={(value) => onChange('tags', value)} />
          <label className="jcloud-field">
            <span className="jcloud-label">모집 소개</span>
            <textarea className="jcloud-textarea" rows={6} value={draft.detailContent} onChange={(event) => onChange('detailContent', event.target.value)} />
          </label>
          <label className="jcloud-field">
            <span className="jcloud-label">진행 프로세스</span>
            <textarea className="jcloud-textarea" rows={3} value={draft.processList} onChange={(event) => onChange('processList', event.target.value)} />
          </label>
          <footer className="recruit-edit-actions">
            <button type="button" className="ghost-button" disabled={saving} onClick={onCancel}>취소</button>
            <button type="submit" className="jcloud-submit-button" disabled={saving}>{saving ? '저장 중...' : '저장하기'}</button>
          </footer>
        </form>
      </article>
    </div>
  )
}
