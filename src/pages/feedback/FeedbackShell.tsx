import type { ReactNode } from 'react'
import { useAuth } from '../../shared/auth/AuthContext'
import { CommunityBanner } from '../community/CommunityBanner'
import { PracticeAccessLink } from '../education/PracticeAccessLink'
import { FEEDBACK_BANNER } from './feedbackModel'
import './feedback.css'

/** 이메일 인증을 마친 회원에게만 내용을 보여준다. 접수 API가 인증 회원 전용이기 때문이다. */
export function FeedbackVerifiedGate({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  if (user?.verified !== false) return <>{children}</>
  return (
    <section className="coala-content feedback-page">
      <CommunityBanner title={FEEDBACK_BANNER.title} tone="users" description={FEEDBACK_BANNER.description} />
      <div className="page-container feedback-gate">
        <img src="/koala-talk-mascot.png" alt="" width="96" height="96" />
        <p>이메일 인증을 마친 회원만 접수할 수 있어요.</p>
        <PracticeAccessLink className="feedback-submit" action="접수하기" />
      </div>
    </section>
  )
}
