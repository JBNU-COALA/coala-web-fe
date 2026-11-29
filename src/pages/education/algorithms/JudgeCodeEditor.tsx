import { useId, useMemo, useRef, type ReactNode } from 'react'
import { common, createLowlight } from 'lowlight'

const highlighter = createLowlight(common)
type Node = ReturnType<typeof highlighter.highlight>['children'][number]
function renderNode(node: Node, key: number): ReactNode {
  if (node.type === 'text') return node.value
  if (node.type !== 'element') return null
  const classes = node.properties.className
  return <span key={key} className={Array.isArray(classes) ? classes.join(' ') : undefined}>{node.children.map(renderNode)}</span>
}

type Props = { value: string; language: string; filename: string; disabled: boolean; onChange: (value: string) => void; toolbarEnd?: ReactNode }
export function JudgeCodeEditor({ value, language, filename, disabled, onChange, toolbarEnd }: Props) {
  const id = useId()
  const preview = useRef<HTMLPreElement>(null)
  const highlighted = useMemo(() => highlighter.highlight(language, value).children.map(renderNode), [language, value])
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
