# Service project layout verification

final result: blocked

Implemented reference-inspired project cards, image selection gallery, detail layout, and persisted technology stack inputs using existing service data and assets.

- Production build passed.
- CSS diff whitespace check passed. Existing color findings remain in five unrelated/preexisting stylesheet sections; the new project stylesheet uses neutral colors.
- Visual comparison and browser interaction verification are blocked: the in-app browser returned "The browser access host is unavailable".
- No screenshot comparison has been performed; visual fidelity is not verified.
- Existing service API has no project comments, video, attachment, or participant collection contract. Those reference features are not implemented.

## 2026-11-29 코알라톡 채팅 화면

final result: blocked

- 최종 기준: 사용자가 제공한 당근 웹 채팅 이미지. 흰 배경, 아이콘 메뉴·대화 목록·메시지 영역, 주황색 강조. 기존 Slack/Kakao 방향은 후속 요청으로 대체됨.
- 구현: `/chat`, 기존 상단 사이트 메뉴 아래 가용 높이 전체 사용. 모바일 760px 이하에서 목록/대화 전환. 회원·메시지는 실제 API 데이터 사용.
- 새 자산: `public/koala-talk-mascot.png`. 기본 내장 image_gen으로 생성한 투명 배경 코알라가 주황색 말풍선을 안고 있는 이미지. 기존 코알라 아바타를 스타일 참조로 사용.
- 생성 프롬프트 요약: 회색 봉제 코알라, 세이지색 니트, 큰 주황색 말풍선 쿠션을 양팔로 포옹, 크림색 점 3개, 부드러운 조명, 전신 중앙 구도, 투명 배경, 글자 없음.
- 실제 구현 스크린샷·뷰포트·밀도 비교: 미확인. 현재 세션에서 in-app browser/node_repl 실행 도구가 노출되지 않아 브라우저 캡처 불가.
- 전체/세부 시각 비교와 콘솔 검증은 수행하지 않음. 레이아웃·폰트·색상·자산 크기·모바일 키보드 표시 상태의 시각 QA는 브라우저 확보 후 필요.
- 자동 검증은 채팅 조회/재전송, 목록 종류·미읽음·검색 필터, 마스코트 빈 상태 테스트와 빌드·린트로 한정.

### Mascot generation prompt (built-in image_gen)

Create a transparent-background UI mascot asset for a Korean community messenger named 코알라톡. Use the provided koala avatar only as a character/style reference. A cute friendly full-body gray plush koala with large cream inner ears, glossy dark eyes, dark rounded nose, gentle happy expression, wearing a subtle sage green knit shirt. The koala is sitting and warmly hugging a large soft apricot-orange chat speech bubble cushion with both arms, with three simple small cream dots on the cushion. Premium soft 3D plush toy illustration, detailed but clean silhouette, soft diffuse studio lighting. Centered composition, entire ears and feet visible with breathing room, square canvas. No lettering, no logos, no border, no additional objects, no floor or background, genuine transparent alpha. Optimized for a small empty-state mascot shown at 160px high on a white chat app.

## Coala Talk custom wordmark

- Asset: `public/coala-talk-wordmark.png`, generated with built-in image_gen. Transparent PNG, 2172 × 724. The complete lettering is a single raster logo; no separate Coala/Talk typefaces are combined in code.
- Prompt: Design a finished professional custom typographic wordmark logo for a friendly university community messenger. Exact text: "Coala Talk". Both words designed together in one coherent custom lettering style, same weight and visual rhythm. Friendly rounded bold humanist lettering, subtly playful but refined and highly readable at small sizes. Soft corners, flowing balanced letterforms, optical kerning. Black ink only. One horizontal line, capital C and T. A tiny chat-inspired detail may be integrated into a letter terminal, not a separate icon. No mascot, tagline, border, extra icons, shadow, gradient, or mockup. Genuine transparent background, wide horizontal canvas, minimal padding, smooth edges. Intended for a compact chat sidebar around 130px wide.
