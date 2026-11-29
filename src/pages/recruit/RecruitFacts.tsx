import type { RecruitItem } from '../../shared/api/recruits'
import { TechLogo } from '../../shared/ui/TechLogo'

const EMPTY_VALUES = new Set(['', '없음', '-', '미정'])

const hasValue = (value: string | undefined): value is string => !!value && !EMPTY_VALUES.has(value.trim())

/** 모집 정보 표: 라벨 열을 고정하고 값이 없는 항목은 숨긴다. */
export function RecruitFacts({ item }: { item: RecruitItem }) {
  const roles = item.roles.map((role) => role.label).filter(hasValue).join(', ')
  const rows = [
    { label: '모집 분야', value: roles },
    { label: '진행 방식', value: item.meetingType },
    { label: '예상 기간', value: item.expectedDuration },
  ].filter((row) => hasValue(row.value))
  const techStack = item.techStack.filter(hasValue)

  if (!rows.length && !techStack.length) return null

  return (
    <dl className="recruit-facts" aria-label="모집 정보">
      {rows.map((row) => (
        <div className="recruit-facts-row" key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
      {techStack.length > 0 && (
        <div className="recruit-facts-row">
          <dt>기술 스택</dt>
          <dd className="recruit-facts-stack">
            {techStack.map((tech) => (
              <span key={tech} className="recruit-tech-chip">
                <TechLogo name={tech} />
                {tech}
              </span>
            ))}
          </dd>
        </div>
      )}
    </dl>
  )
}
