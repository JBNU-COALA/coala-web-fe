import '@/components/ui/LoadingSkeleton/loadingSkeleton.css'

type ChatSkeletonProps = {
  label: string
  count?: number
}

const BUBBLE_WIDTHS = ['46%', '62%', '34%', '54%', '40%']

/** 채팅방 목록·회원 목록 자리: 아바타와 두 줄 텍스트. */
export function ChatListSkeleton({ label, count = 5 }: ChatSkeletonProps) {
  return (
    <div className="chat-skeleton chat-skeleton--list" role="status" aria-busy="true">
      <span className="skeleton-sr-only">{label}</span>
      {Array.from({ length: count }, (_, index) => (
        <div className="chat-skeleton-row" key={index} aria-hidden="true">
          <span className="skeleton-block chat-skeleton-avatar" />
          <span className="chat-skeleton-copy">
            <span className="skeleton-block chat-skeleton-line" style={{ width: `${48 + (index % 3) * 12}%` }} />
            <span className="skeleton-block chat-skeleton-line chat-skeleton-line--sub" style={{ width: `${70 - (index % 2) * 18}%` }} />
          </span>
        </div>
      ))}
    </div>
  )
}

/** 대화 내용 자리: 좌우로 번갈아 놓인 말풍선. */
export function ChatMessagesSkeleton({ label, count = 5 }: ChatSkeletonProps) {
  return (
    <div className="chat-skeleton chat-skeleton--messages" role="status" aria-busy="true">
      <span className="skeleton-sr-only">{label}</span>
      {Array.from({ length: count }, (_, index) => {
        const mine = index % 3 === 2
        return (
          <div className={`chat-skeleton-message${mine ? ' is-mine' : ''}`} key={index} aria-hidden="true">
            {!mine && <span className="skeleton-block chat-skeleton-avatar chat-skeleton-avatar--sm" />}
            <span className="skeleton-block chat-skeleton-bubble" style={{ width: BUBBLE_WIDTHS[index % BUBBLE_WIDTHS.length] }} />
          </div>
        )
      })}
    </div>
  )
}
