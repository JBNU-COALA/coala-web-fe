import { Extension, mergeAttributes } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'
import { ReactNodeViewRenderer } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import Image from '@tiptap/extension-image'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { common, createLowlight } from 'lowlight'
import { resolveApiAssetUrl } from '@/api/client'
import { TerminalBlock } from './TerminalBlock'

const lowlight = createLowlight(common)
const DividerBackspace = Extension.create({
  name: 'dividerBackspace',
  priority: 1100,
  addKeyboardShortcuts() {
    return { Backspace: () => {
      const { state, view } = this.editor
      const { selection } = state
      if (selection instanceof NodeSelection && selection.node.type.name === 'horizontalRule') {
        view.dispatch(state.tr.delete(selection.from, selection.to)); return true
      }
      if (!selection.empty || selection.$from.parentOffset !== 0) return false
      const cursor = selection.$from
      for (let depth = cursor.depth; depth > 0; depth--) {
        const before = cursor.before(depth)
        const previous = state.doc.resolve(before).nodeBefore
        if (previous?.type.name === 'horizontalRule') {
          view.dispatch(state.tr.delete(before - previous.nodeSize, before)); return true
        }
        if (cursor.index(depth - 1) !== 0) break
      }
      return false
    } }
  },
})
const TerminalCodeBlock = CodeBlockLowlight.extend({ addNodeView() { return ReactNodeViewRenderer(TerminalBlock) } })
const AttachmentImage = Image.extend({
  renderHTML({ HTMLAttributes }) {
    // Resolve only the displayed URL; keep the stored attachment URL in Markdown.
    return ['img', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
      src: resolveApiAssetUrl(HTMLAttributes.src ?? ''),
    })]
  },
})
export const richPostExtensions = () => [DividerBackspace, StarterKit.configure({ codeBlock: false, trailingNode: false }), Markdown, TerminalCodeBlock.configure({ lowlight, defaultLanguage: 'bash' }), AttachmentImage, TaskList, TaskItem.configure({ nested: true })]
