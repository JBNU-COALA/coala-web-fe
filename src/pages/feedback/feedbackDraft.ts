export type DraftImage = { previewUrl: string; attachmentId: number }

const attachmentPath = (id: number) => `/media/attachments/${id}/download`

/**
 * 작성 중에는 내 기기의 임시 주소(blob:)로 이미지를 미리 보여준다.
 * 접수할 때 본문 속 임시 주소를 비공개 첨부 경로로 바꾸고, 본문에 남은 이미지만 첨부로 보낸다.
 */
export function replaceDraftImages(content: string, drafts: DraftImage[]): { content: string; attachmentIds: number[] } {
  let next = content
  const attachmentIds: number[] = []
  for (const draft of drafts) {
    if (!next.includes(draft.previewUrl)) continue
    next = next.split(draft.previewUrl).join(attachmentPath(draft.attachmentId))
    attachmentIds.push(draft.attachmentId)
  }
  return { content: next, attachmentIds }
}
