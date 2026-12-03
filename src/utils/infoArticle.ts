import { resolveApiAssetUrl } from '@/api/client'
import type { InfoArticle } from '@/api/info'
import { extractFirstContentImage } from './contentPreview'
import { apiTimestamp } from './dateTime'

export const infoCategoryLabel: Record<InfoArticle['filter'], string> = {
  news: '소식', contest: '대회', lab: '연구실', resource: '자료',
}

export function getInfoThumbnail(article: InfoArticle) {
  const source = extractFirstContentImage(article.content)
    || article.imageUrl
    || (article.thumbnailAttachmentId ? `/api/attachments/${article.thumbnailAttachmentId}/download` : '')
  return source && !/(?:^|\/)coala-card-placeholder\.png(?:[?#]|$)/.test(source) ? resolveApiAssetUrl(source) : '/portal-koala-team.png'
}

export function getInfoAuthorName(article: InfoArticle) {
  return article.authorName || article.sourceName || article.source.split('|')[0].trim() || '코알라'
}

// Bibliographic source dates can be future publication years; they are not upload dates.
export function compareInfoByUpload(a: InfoArticle, b: InfoArticle) {
  return apiTimestamp(b.createdAt) - apiTimestamp(a.createdAt) || b.id - a.id
}
