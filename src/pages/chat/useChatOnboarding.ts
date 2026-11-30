import { useCallback, useState } from 'react'

const ONBOARDING_VERSION = 'v1'

export const chatOnboardingKey = (userId: number | string): string =>
  `coala:chat-onboarding:${ONBOARDING_VERSION}:${userId}`

function hasFinished(userId: number | string): boolean {
  try {
    return window.localStorage.getItem(chatOnboardingKey(userId)) === 'done'
  } catch {
    // 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 매번 안내하지 않도록 본 것으로 간주한다.
    return true
  }
}

function markFinished(userId: number | string): void {
  try {
    window.localStorage.setItem(chatOnboardingKey(userId), 'done')
  } catch {
    // 저장에 실패해도 현재 화면에서는 닫힌 상태가 유지된다.
  }
}

/** 코알라톡 첫 방문 안내: 계정별로 한 번만 자동으로 열고, 이후에는 도움말 버튼으로 다시 연다. */
export function useChatOnboarding(userId: number | string) {
  const [open, setOpen] = useState(() => !hasFinished(userId))
  const show = useCallback(() => setOpen(true), [])
  const close = useCallback(() => {
    markFinished(userId)
    setOpen(false)
  }, [userId])
  return { open, show, close }
}
