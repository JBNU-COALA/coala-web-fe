import type { FeedbackCategory, FeedbackStatus } from '../../shared/api/feedback'

export const categoryOptions: { value: FeedbackCategory; label: string; emoji: string; hint: string }[] = [
  { value: 'BUG', label: '오류 신고', emoji: '🐞', hint: '오류가 나거나 동작하지 않아요' },
  { value: 'INCONVENIENCE', label: '불편사항', emoji: '😣', hint: '쓰기 불편하거나 헷갈려요' },
  { value: 'SUGGESTION', label: '개선 제안', emoji: '💡', hint: '이런 기능이 있으면 좋겠어요' },
]

export const categoryLabel: Record<FeedbackCategory, string> = {
  BUG: '오류 신고', INCONVENIENCE: '불편사항', SUGGESTION: '개선 제안',
}

export const categoryTag: Record<FeedbackCategory, string> = {
  BUG: '#오류 신고', INCONVENIENCE: '#불편사항', SUGGESTION: '#개선 제안',
}

export const statusLabel: Record<FeedbackStatus, string> = {
  RECEIVED: '접수', REVIEWING: '검토 중', IN_PROGRESS: '진행 중', COMPLETED: '완료', ON_HOLD: '보류',
}

export const contentPlaceholder: Record<FeedbackCategory, string> = {
  BUG: '어떤 화면에서, 무엇을 했을 때, 어떤 문제가 생겼는지 알려 주세요.\n예) 모바일 채팅에서 입력칸을 누르면 화면이 확대돼요.',
  INCONVENIENCE: '어떤 점이 불편했는지, 어떻게 되면 좋을지 알려 주세요.',
  SUGGESTION: '어떤 기능이 있으면 좋을지, 어떤 상황에서 쓰고 싶은지 알려 주세요.',
}

export function formatFeedbackDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }).format(date)
}

export const FEEDBACK_BANNER = {
  title: '불편·개선 접수',
  description: '쓰면서 불편했던 점이나 바라는 점을 알려 주세요. 코알라를 함께 다듬어요.',
}
