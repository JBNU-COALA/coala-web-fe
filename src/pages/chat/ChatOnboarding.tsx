import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FindChatScene, MessageScene, NewChatScene, TogetherScene, WelcomeScene } from './ChatOnboardingScenes'
import './chatOnboarding.css'

type Step = { title: string; body: ReactNode; scene: ReactNode }

const STEPS: Step[] = [
  {
    title: '코알라톡에 오신 걸 환영해요',
    body: '동아리원과 1:1로, 스터디·프로젝트 팀과는 그룹으로 바로 이야기할 수 있어요. 잠깐만 둘러볼까요?',
    scene: <WelcomeScene />,
  },
  {
    title: '+ 버튼으로 새 대화를 시작해요',
    body: <>목록 위 <b>+</b> 버튼을 누르고 <b>개인 채팅</b> 또는 <b>그룹 채팅</b>을 고른 뒤, 이름으로 회원을 찾아 선택하면 돼요.</>,
    scene: <NewChatScene />,
  },
  {
    title: '대화는 검색과 필터로 찾아요',
    body: <>이름이나 채팅방으로 검색하고, <b>전체·개인·그룹</b>으로 나눠 볼 수 있어요. 대화방 옆 숫자는 아직 안 읽은 메시지 수예요.</>,
    scene: <FindChatScene />,
  },
  {
    title: '메시지를 보내고 읽음을 확인해요',
    body: <><b>Enter</b>로 보내고 <b>Shift + Enter</b>로 줄을 바꿔요. 모바일에서는 보내기 버튼을 눌러요. 내 메시지 옆 숫자는 아직 읽지 않은 사람 수예요.</>,
    scene: <MessageScene />,
  },
  {
    title: '누가 접속 중인지 한눈에',
    body: <>대화방 위 <b>접속 중</b>을 누르면 참여자 상태가 보여요. 그룹은 <b>⚙ 그룹 관리</b>에서 방장이 멤버를 초대할 수 있어요(최대 100명).</>,
    scene: <TogetherScene />,
  },
]

const SWIPE_THRESHOLD = 50

type ChatOnboardingProps = {
  open: boolean
  onClose: () => void
}

/** 코알라톡 첫 방문 안내. 미니 화면과 함께 단계별로 넘겨 보며, 모바일에서는 전체 화면으로 열린다. */
export function ChatOnboarding({ open, onClose }: ChatOnboardingProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const touchStart = useRef<number | null>(null)
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState<'next' | 'prev'>('next')
  const last = STEPS.length - 1
  const step = STEPS[index]

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (open && !node.open) node.showModal()
    if (!open && node.open) node.close()
  }, [open])

  // 닫을 때 첫 단계로 되돌려, 도움말로 다시 열면 처음부터 보이게 한다.
  const finish = () => { setDirection('next'); setIndex(0); onClose() }

  const go = (target: number) => {
    const next = Math.max(0, Math.min(last, target))
    if (next === index) return
    setDirection(next > index ? 'next' : 'prev')
    setIndex(next)
  }

  return (
    <dialog ref={dialog} className="chat-onboard" aria-labelledby="chat-onboard-title"
      onCancel={(event) => { event.preventDefault(); finish() }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') { event.preventDefault(); go(index + 1) }
        if (event.key === 'ArrowLeft') { event.preventDefault(); go(index - 1) }
      }}
      onTouchStart={(event) => { touchStart.current = event.touches[0].clientX }}
      onTouchEnd={(event) => {
        if (touchStart.current === null) return
        const dx = event.changedTouches[0].clientX - touchStart.current
        if (Math.abs(dx) > SWIPE_THRESHOLD) go(index + (dx < 0 ? 1 : -1))
        touchStart.current = null
      }}>
      <button type="button" className="chat-onboard-skip" onClick={finish}>Skip</button>
      <div key={index} className={`chat-onboard-stage is-${direction}`}>
        {step.scene}
        <div className="chat-onboard-copy">
          <h2 id="chat-onboard-title">{step.title}</h2>
          <p>{step.body}</p>
        </div>
      </div>
      <footer className="chat-onboard-footer">
        <button type="button" className="chat-onboard-nav" disabled={index === 0} onClick={() => go(index - 1)}>이전</button>
        <div className="chat-onboard-progress">
          <div className="chat-onboard-dots" aria-hidden="true">
            {STEPS.map((item, dot) => <span key={item.title} className={dot === index ? 'is-active' : undefined} />)}
          </div>
          <span className="chat-onboard-count" aria-live="polite">{index + 1} / {STEPS.length}</span>
        </div>
        {index === last
          ? <button type="button" className="chat-onboard-nav is-primary" onClick={finish}>시작하기</button>
          : <button type="button" className="chat-onboard-nav is-primary" onClick={() => go(index + 1)}>다음</button>}
      </footer>
    </dialog>
  )
}
