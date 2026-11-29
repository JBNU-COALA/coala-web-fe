import { useId, useState } from 'react'
import { PolicyDialog } from '../../shared/legal/PolicyDialog'
import type { PolicyId } from '../../shared/legal/policies'

export type SignupConsent = { terms: boolean; required: boolean; optional: boolean }
export function SignupAgreements({ value, onChange }: { value: SignupConsent; onChange: (value: SignupConsent) => void }) {
  const [policy, setPolicy] = useState<PolicyId | null>(null)
  const id = useId()
  const allChecked = value.terms && value.required && value.optional
  const partlyChecked = !allChecked && (value.terms || value.required || value.optional)
  return <>
    <fieldset className="auth-agreements">
      <legend className="auth-agreements-legend">약관 및 개인정보 동의</legend>
      <label className="auth-agreement-all">
        <input type="checkbox" checked={allChecked} ref={node => { if (node) node.indeterminate = partlyChecked }}
          onChange={event => onChange({ terms: event.target.checked, required: event.target.checked, optional: event.target.checked })} />
        <span>전체 동의</span>
      </label>
      <div className="auth-agreement-items">
        {([
          ['terms', '서비스 이용약관 동의'],
          ['required', '개인정보 수집·이용 동의'],
          ['optional', '연구실·LinkedIn 정보 수집·이용 동의'],
        ] as const).map(([key, title]) => {
          const required = key !== 'optional'
          const label = `[${required ? '필수' : '선택'}] ${title}`
          return <div className="auth-agreement-row" key={key}>
            <input id={`${id}-${key}`} type="checkbox" checked={value[key]} required={required} aria-label={label}
              onChange={event => onChange({ ...value, [key]: event.target.checked })} />
            <div className="auth-agreement-copy">
              <label htmlFor={`${id}-${key}`} className={required ? 'auth-agreement-required' : 'auth-agreement-optional'}>({required ? '필수' : '선택'})</label>{' '}
              <button type="button" aria-label={`${label} 전문 보기`} onClick={() => setPolicy(key)}>{title}</button>
            </div>
          </div>
        })}
      </div>
    </fieldset>
    <div className="auth-agreement-help">
      <p>선택 항목에 동의하지 않아도 가입할 수 있습니다.</p>
      <button type="button" onClick={() => setPolicy('privacy')}>개인정보처리방침</button>
      <p className="auth-agreement-draft">운영 검토본 · 실제 파기 절차와 외부 서비스 내역 확인 중</p>
    </div>
    <PolicyDialog policy={policy} onClose={() => setPolicy(null)} />
  </>
}
