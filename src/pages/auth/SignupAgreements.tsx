import { useId, useState, type ReactNode } from 'react'
import { PolicyDialog } from '@/components/legal/PolicyDialog'
import type { PolicyId } from '@/components/legal/policies'

export type SignupConsent = { terms: boolean; required: boolean; optional: boolean }
export function SignupAgreements({ value, onChange, disabled = false, optionalHelp }: { value: SignupConsent; onChange: (value: SignupConsent) => void; disabled?: boolean; optionalHelp?: ReactNode }) {
  const [policy, setPolicy] = useState<PolicyId | null>(null)
  const id = useId()
  const allChecked = value.terms && value.required && value.optional
  const partlyChecked = !allChecked && (value.terms || value.required || value.optional)
  return <>
    <fieldset className="auth-agreements" disabled={disabled}>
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
            {!required && optionalHelp}
          </div>
        })}
      </div>
      <div className="auth-agreement-policy-link">
        <button type="button" onClick={() => setPolicy('privacy')}>개인정보처리방침 보기</button>
      </div>
    </fieldset>
    <PolicyDialog policy={policy} onClose={() => setPolicy(null)} />
  </>
}
