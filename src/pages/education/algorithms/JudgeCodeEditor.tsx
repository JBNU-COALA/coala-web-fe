import { useId, useMemo, useRef, type ReactNode } from 'react'
import { common, createLowlight } from 'lowlight'
import { judgeFilename, judgeHighlightLanguage } from './judgeLanguage'

const highlighter = createLowlight(common)
type Node = ReturnType<typeof highlighter.highlight>['children'][number]
function renderNode(node: Node, key: number): ReactNode {
  if (node.type === 'text') return node.value
  if (node.type !== 'element') return null
  const classes = node.properties.className
  return <span key={key} className={Array.isArray(classes) ? classes.join(' ') : undefined}>{node.children.map(renderNode)}</span>
}

function highlight(language: string, value: string) {
  return highlighter.highlight(language, value).children.map(renderNode)
}

/** 제출한 코드를 편집기와 같은 모양으로 읽기 전용으로 보여준다. */
export function JudgeCodeView({ value, language, label }: { value: string; language: string; label: string }) {
  const highlighted = useMemo(() => highlight(judgeHighlightLanguage(language), value), [language, value])
  return <section className="judge-code-editor judge-code-view" aria-label={label}>
    <div className="judge-code-toolbar"><span>{judgeFilename(language)}</span><span>읽기 전용</span></div>
    <pre><code>{highlighted}</code></pre>
  </section>
}

type Props = { value: string; language: string; filename: string; disabled: boolean; onChange: (value: string) => void; toolbarEnd?: ReactNode }
export function JudgeCodeEditor({ value, language, filename, disabled, onChange, toolbarEnd }: Props) {
  const id = useId()
  const preview = useRef<HTMLPreElement>(null)
  const highlighted = useMemo(() => highlight(language, value), [language, value])
  return <div className="judge-code-field">
    <label htmlFor={id}>소스 코드</label>
    <div className="judge-code-editor">
      <div className="judge-code-toolbar"><span>{filename}</span>{toolbarEnd ?? <span>UTF-8</span>}</div>
      <div className="judge-code-layers">
        <pre ref={preview} aria-hidden="true"><code>{highlighted}{'\n'}</code></pre>
        <textarea id={id} value={value} disabled={disabled} wrap="off" spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off"
          onChange={(event) => onChange(event.target.value)}
          onScroll={(event) => { if (preview.current) { preview.current.scrollTop = event.currentTarget.scrollTop; preview.current.scrollLeft = event.currentTarget.scrollLeft } }} />
      </div>
    </div>
  </div>
}
