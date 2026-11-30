import { useState } from 'react'
import { NodeViewWrapper, NodeViewContent, type NodeViewProps } from '@tiptap/react'
import { Icon } from '@/components/ui/Icon'

export function TerminalBlock({ node, updateAttributes, editor, getPos }: NodeViewProps) {
  const [copied, setCopied] = useState(false)
  return <NodeViewWrapper className="terminal-code-block">
    <div className="terminal-code-header" contentEditable={false}>
      <span>TERMINAL</span>
      <select aria-label="코드 언어" disabled={!editor.isEditable} value={node.attrs.language ?? 'bash'} onChange={(event) => updateAttributes({ language: event.target.value })}>
        {['bash', 'javascript', 'typescript', 'python', 'java', 'json', 'sql', 'css', 'xml', 'yaml', 'plaintext'].map((language) => <option key={language}>{language}</option>)}
      </select>
      <button type="button" aria-label={copied ? '코드 복사 완료' : '코드 복사'} title="코드 복사" onClick={async () => { try { await navigator.clipboard.writeText(node.textContent); setCopied(true) } catch { setCopied(false) } }}><Icon name="copy" size={14} /></button>
    </div>
    <pre><NodeViewContent<'code'> as="code" /></pre>
    <div className="terminal-next-paragraph" contentEditable={false} aria-hidden="true" onMouseDown={(event) => {
      event.preventDefault()
      if (!editor.isEditable) return
      const pos = getPos()
      if (typeof pos !== 'number') return
      const after = pos + node.nodeSize
      const next = editor.state.doc.nodeAt(after)
      if (next?.type.name === 'paragraph') editor.commands.focus(after + 1)
      else editor.chain().insertContentAt(after, { type: 'paragraph' }).focus(after + 1).run()
    }} />
  </NodeViewWrapper>
}
