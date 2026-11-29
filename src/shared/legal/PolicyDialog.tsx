import { ConfirmDialog } from '../ui/ConfirmDialog'
import { policies, POLICY_NOTICE, type PolicyId } from './policies'
import './policies.css'

export function PolicyDialog({ policy, onClose }: { policy: PolicyId | null; onClose: () => void }) {
  const document = policies[policy ?? 'terms']
  return <ConfirmDialog open={policy !== null} title={document.title} description={POLICY_NOTICE}
    confirmLabel="닫기" cancelLabel="닫기" hideCancel onConfirm={onClose} onCancel={onClose} className="policy-dialog">
    <div className="policy-document" tabIndex={0} role="region" aria-label={`${document.title} 전문`}>
      {document.sections.map(section => <section key={section.title}>
        <h3>{section.title}</h3>{section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      </section>)}
    </div>
  </ConfirmDialog>
}
