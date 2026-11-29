# 채팅 프론트엔드

로그인한 이메일 인증 회원은 헤더의 알림 옆 채팅 아이콘으로 `/chat`에 진입한다. 개인 대화 생성, 최대 100명 그룹 생성, 방장 초대, 그룹 나가기, 이력 조회, 읽음 상태, 접속 상태를 지원한다. 방·참여자 응답은 백엔드 `ChatDtos.Room`의 `id`, `kind`, `ownerId`, `members`를 사용한다.

- 모든 REST 호출은 기존 JWT 클라이언트와 토큰 갱신을 사용한다. 전송은 REST로 통일한다.
- WebSocket URL은 기존 API_BASE_URL을 사용한다. 토큰은 첫 auth 프레임에서만 전송한다. ready 이후 20초 heartbeat, 연결 실패 시 최대 30초 지수 백오프와 jitter를 사용한다.
- 방 목록은 첫 페이지부터 전체 페이지를 병합하고 ID로 중복 제거한다. 활성 방의 초기 최신 이력과 이후 after 페이지를 직렬 조회한다. ACK 또는 방의 lastSequence로 수신 커서를 건너뛰지 않는다(빈 초기 이력의 기준값만 사용).
- room.updated, ready, 탭 복귀, 네트워크 복구 및 30초 주기에 REST 동기화한다. 이력과 커서는 기기 탭의 메모리에 보관하며 새로고침 시 서버에서 다시 읽는다.
- 활성 탭에서 마지막 메시지가 대화 영역에 실제로 보일 때만 읽음을 전송한다. 읽음 커서와 동기화 커서는 별개다.
- 재초대 시 기존 캐시의 첫 메시지 조회 권한을 다시 확인하고 보이지 않는 이전 이력은 제거한다. 나간 방 캐시와 계정 전환 시 상태를 제거한다.
- 전송 실패 시 요청 UUID와 본문을 유지한다. 방 이동 후에도 현재 세션의 미확인 전송과 초안을 보관한다. 페이지 새로고침 후에는 유지하지 않는다.
- 메시지는 React 텍스트로 표시한다. HTML이나 Markdown을 해석하지 않는다.

개발 Vite `/api` 프록시는 WebSocket을 지원한다. Nginx `/api/chat/ws`는 Upgrade 헤더, 원래 Origin과 90초 timeout을 전달한다. 상위 Ingress에도 Upgrade 지원이 필요하며 프론트엔드 Origin을 백엔드 APP_CORS_ALLOWED_ORIGINS에 등록해야 한다.

검증: `npm test -- src/pages/chat src/App.notifications.test.tsx`, `npm run build`. 실제 백엔드 계정 두 개와 여러 브라우저로 그룹 초대·나가기·읽음 공유·토큰 만료·네트워크 복구를 배포 환경에서 확인한다. 외부 Push는 구현하지 않는다.
