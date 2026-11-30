import { useState } from 'react'
import { Link } from 'react-router-dom'
import { notebookHref, useNotebookSession } from '@/api/notebook'
import { routes } from '@/routes/paths'
import { Icon } from '@/components/ui/Icon'
import { NotebookStopControl } from '@/components/widgets/NotebookStopControl'

export function NotebookPracticeWidget({ userId }: { userId: number }) {
  const session = useNotebookSession(userId)
  const [expanded, setExpanded] = useState(false)
  if (!session || session.state === 'stopped') return null
  const href = notebookHref(session)
  const label = session.state === 'ready' ? '실행 중' : session.state === 'stopping' ? '종료 중' : '시작 중'
  return <section className="practice-widget" aria-label="내 Jupyter 노트북">
    <button type="button" className="practice-widget-toggle" aria-expanded={expanded} aria-controls="notebook-widget-panel" onClick={() => setExpanded(!expanded)}>
      <span className="practice-widget-dot" aria-hidden="true" /><Icon name="file" size={17} /><strong>내 Jupyter</strong>
      <span className="practice-widget-time">{label}</span>
      <span className={expanded ? '' : 'practice-widget-chevron'}><Icon name="chevron-down" size={16} /></span>
    </button>
    {expanded && <div id="notebook-widget-panel" className="practice-widget-panel">
      <div className="practice-widget-actions">
        {href && <a href={href} rel="noreferrer">JupyterLab 열기 <Icon name="link" size={14} /></a>}
        <NotebookStopControl state={session.state} />
      </div>
      <Link className="practice-widget-all" to={routes.education.jupyter.root}>내 Jupyter 관리</Link>
    </div>}
  </section>
}
