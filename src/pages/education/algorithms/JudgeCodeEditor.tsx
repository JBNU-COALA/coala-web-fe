import { useDeferredValue, useId, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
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
  // Keep large pasted programs editable without parsing the entire file on each key.
  if (value.length > 16000) return value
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
  const input = useRef<HTMLTextAreaElement>(null)
  const deferredValue = useDeferredValue(value)
  const highlighted = useMemo(() => highlight(language, deferredValue), [language, deferredValue])
  useLayoutEffect(() => {
    // Earlier scroll events may have been clamped to the old preview's dimensions.
    if (preview.current && input.current) {
      preview.current.scrollTop = input.current.scrollTop
      preview.current.scrollLeft = input.current.scrollLeft
    }
  }, [highlighted])
  return <div className="judge-code-field">
    <label htmlFor={id}>소스 코드</label>
    <div className="judge-code-editor">
      <div className="judge-code-toolbar"><span>{filename}</span>{toolbarEnd ?? <span>UTF-8</span>}</div>
      <div className={`judge-code-layers${deferredValue !== value ? ' is-highlighting' : ''}`}>
        <pre ref={preview} aria-hidden="true"><code>{highlighted}{'\n'}</code></pre>
        <textarea ref={input} id={id} value={value} disabled={disabled} wrap="off" spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off"
          onChange={(event) => onChange(event.target.value)}
          onScroll={(event) => { if (preview.current) { preview.current.scrollTop = event.currentTarget.scrollTop; preview.current.scrollLeft = event.currentTarget.scrollLeft } }} />
      </div>
    </div>
  </div>
}
