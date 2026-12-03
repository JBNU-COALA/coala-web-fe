import { formatKoreanDate } from '@/utils/dateTime'
import { resolveApiAssetUrl } from '@/api/client'
import type { PostListItem } from '@/api/posts'
import { extractFirstContentImage, toPlainContentPreview } from '@/utils/contentPreview'

export function getPostThumbnail(post: PostListItem) {
  const source = extractFirstContentImage(post.content)
    || (post.thumbnailAttachmentId ? `/api/attachments/${post.thumbnailAttachmentId}/download` : '')
  return source && !/(?:^|\/)coala-card-placeholder\.png(?:[?#]|$)/.test(source) ? resolveApiAssetUrl(source) : '/portal-koala-team.png'
}

export function getServiceThumbnail(source?: string) {
  return source && !/(?:^|\/)coala-card-placeholder\.png(?:[?#]|$)/.test(source) ? resolveApiAssetUrl(source) : '/portal-koala-team.png'
}

export function preview(content: string, limit = 120) {
  const plain = toPlainContentPreview(content)
  return plain.length > limit ? `${plain.slice(0, limit).trim()}...` : plain
}

export function formatHomeDate(value?: string | null) {
  if (!value) return ''
  return formatKoreanDate(value, { month: 'short', day: 'numeric' })
}
