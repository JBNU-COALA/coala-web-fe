import { Icon } from '../../shared/ui/Icon'

/*
 * 온보딩용 미니 화면. 실제 코알라톡 화면을 축소해 그린 그림이라 모두 aria-hidden이며,
 * .is-target 요소가 그 단계에서 눌러 볼 곳을 깜빡여 알려준다.
 */

export function WelcomeScene() {
  return (
    <div className="chat-onboard-scene chat-onboard-scene--welcome" aria-hidden="true">
      <img className="chat-onboard-mascot" src="/koala-talk-mascot.png" alt="" width="148" height="148" />
      <img className="chat-onboard-wordmark" src="/coala-talk-wordmark.png" alt="" width="150" height="50" />
    </div>
  )
}

export function NewChatScene() {
  return (
    <div className="chat-onboard-scene" aria-hidden="true">
      <div className="mock-window">
        <div className="mock-sidebar-head">
          <span className="mock-brand"><img src="/koala-talk-mascot.png" alt="" width="18" height="18" />Coala Talk</span>
          <span className="mock-icon-button is-target"><Icon name="plus" size={14} /></span>
        </div>
        <div className="mock-picker">
          <div className="mock-tabs"><span className="is-active">개인 채팅</span><span>그룹 채팅</span></div>
          <div className="mock-search"><Icon name="search" size={11} />이름으로 검색</div>
          <div className="mock-member"><span className="mock-check is-checked" /><span className="mock-avatar mock-avatar--mint" />임성혁<small>컴퓨터인공지능학부</small></div>
          <div className="mock-member"><span className="mock-check" /><span className="mock-avatar mock-avatar--peach" />허완<small>컴퓨터인공지능학부</small></div>
          <span className="mock-primary">대화 시작</span>
        </div>
      </div>
    </div>
  )
}

export function FindChatScene() {
  return (
    <div className="chat-onboard-scene" aria-hidden="true">
      <div className="mock-window">
        <div className="mock-search mock-search--wide is-target"><Icon name="search" size={11} />이름, 채팅방 검색</div>
        <div className="mock-filters"><span className="is-active">전체</span><span>개인</span><span>그룹</span><em><span className="mock-checkbox" />안 읽은 메시지만</em></div>
        <div className="mock-room"><span className="mock-avatar mock-avatar--mint" /><span><strong>임성혁</strong><small>내일 회의 몇 시예요?</small></span><b className="mock-unread">2</b></div>
        <div className="mock-room"><span className="mock-avatar mock-avatar--group"><Icon name="users-color" size={14} /></span><span><strong>운영팀 <i>4</i></strong><small>반갑습니다</small></span></div>
      </div>
    </div>
  )
}

export function MessageScene() {
  return (
    <div className="chat-onboard-scene" aria-hidden="true">
      <div className="mock-window mock-window--chat">
        <div className="mock-bubble-row"><span className="mock-avatar mock-avatar--mint" /><span className="mock-bubble">과제 링크 공유해 주실 수 있나요?</span></div>
        <div className="mock-bubble-row is-mine"><span className="mock-meta"><b className="is-target">1</b>오후 6:02</span><span className="mock-bubble mock-bubble--mine">네, 바로 보낼게요!</span></div>
        <div className="mock-typing"><span /><span /><span />임성혁님이 입력 중</div>
        <div className="mock-compose"><span>메시지를 입력하세요</span><span className="mock-keys"><kbd>Enter</kbd> 보내기 · <kbd>Shift</kbd>+<kbd>Enter</kbd> 줄바꿈</span><span className="mock-send"><Icon name="send" size={12} /></span></div>
      </div>
    </div>
  )
}

export function TogetherScene() {
  return (
    <div className="chat-onboard-scene" aria-hidden="true">
      <div className="mock-window">
        <div className="mock-convo-head">
          <span className="mock-avatar mock-avatar--group"><Icon name="users-color" size={14} /></span>
          <span><strong>알고리즘 스터디</strong><small className="is-target"><i className="mock-dot" />5명 · 3명 접속 중</small></span>
          <span className="mock-icon-button"><Icon name="settings" size={12} /></span>
        </div>
        <div className="mock-presence">
          <strong>참여자</strong>
          <span><i className="mock-dot" />최홍석</span>
          <span><i className="mock-dot" />임성혁</span>
          <span><i className="mock-dot" />허완</span>
          <span><i className="mock-dot is-off" />박영주</span>
        </div>
        <div className="mock-group-actions"><span>멤버 초대</span><span>그룹 나가기</span></div>
      </div>
    </div>
  )
}
