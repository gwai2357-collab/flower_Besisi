# 마무리 때 정리할 개발용·임시 흔적 (배포 전 꼭 확인)

> 사용자 결정(2026-11-26): 개발용 흔적은 **마무리(기능이 거의 끝난 뒤)에 한꺼번에** 정리한다.
> **Claude는 "배포·마무리·서버 연결" 이야기가 나올 때마다 이 문서를 먼저 리마인드한다.**

## A. 개발용 도구·표시 (배포 버전에서는 꺼지거나 빠져야 함)

> **2026-11-28 첫 배포 전 정리(B안) 완료:** 일반 사용자(개발 모드가 아니고 내 컴퓨터도 아님)에게는
> 개발 리모콘·조절 패널·업데이트 시각·프레임 표시가 보이지 않고, 시험용 주소 값(?s= ?fps ?demo ?embed ?ex ?peek ?kind ?tab ?tg ?sfxdebug)과
> `window.__besisi`·`__tg`·`__slots`·`__gs` 가 동작하지 않는다(`src/devgate.js`). 빨간 오류 상자는 개발 모드에서만, 일반 사용자는 화면이 끝내 안 뜰 때만 '다시 시도' 안내.
> 업데이트 시각 표시는 일반 사용자에게는 숨기고, 화면이 예전 버전일 때만 '새 버전이 있어요 · 눌러서 새로고침'. `storyboard.html`·`characters.html` 은 배포에서 뺌(`.vercelignore`).
> **남은 것:** 스튜디오 경로(`/studio-k7m2/`) 접근 제한(지금은 주소를 아는 사람만), `og:image` 전체 주소(도메인 연결 후), 아래 B 항목(실제 기능으로 바꿀 임시 동작).
| 무엇 | 어디 | 비고 |
|---|---|---|
| 개발 리모컨·조절 패널 + 숨겨진 스튜디오 페이지 `/studio-k7m2/` (개발 모드는 스튜디오에서 켬, 이 브라우저에 기억 `localStorage besisi.dev`. `?dev=1` 로 켜는 방법은 없앰) | `src/devgate.js`(개발 모드·시험용 주소 값의 문), `studio-k7m2/index.html`, `src/dev.js`, `src/parts.css`(`#devremote` `#devmenu` `#devpanel`) | 스튜디오 경로는 '알면 들어올 수 있는' 정도 → 배포 서버에서 이 경로에 접근 제한(로그인·IP). 시험용 주소 값(?s= ?fps ?demo ?embed ?ex ?peek ?kind ?tab ?tg)은 이미 개발 모드·내 컴퓨터에서만 동작 |
| 프레임 표시 `?fps=1` | `src/main.js` 끝쪽 | 제거 또는 dev 전용 |
| 업데이트 시각 표시(화면 위 가운데) | `src/version.js`, `tools/stamp.py`, `src/main.js`의 '업데이트 시각' 블록 | 커밋 전 `python tools/stamp.py` 규칙도 같이 폐지 |
| 시험용 전역 | `window.__besisi`(main.js), `window.__t1st`(stage.js), `window.__snap`(public/snap/index.html), `window.__ready`, `window.__showErr` | `__ready`·`__showErr` 는 오류 상자가 쓰므로 먼저 대체 후 정리 |
| 빨간 오류 상자 / 10초 감시 | `index.html` 위쪽 `<script>` | 사용자용 문구 + "다시 시도" 버튼으로 교체(UI 정리 항목과 함께) |
| 데모 데이터 `?demo`, `?embed`, `seedDemo`, `DEMO_*` | `src/state.js`, `src/scene3d/previews.js`, `src/main.js` | 받기 화면의 가짜 기본 선물(`receive-kit.js` getData 의 데모 값)도 포함 |
| 시험용 주소 값 `?s=화면id`, `?peek=`, `?ex=번호` | `src/main.js`, `src/screens/send-0-intro.js` | |
| 스토리보드 페이지 | `storyboard.html`, `src/storyboard.js` | 배포 대상에서 제외 |
| 스냅 엔진의 실험실·시험 코드 | `public/snap/index.html` (`renderLab`, `#lab`, `__snap.setPoses`, 6장 고르기 패널 등 숨김 UI) | 호스트 모드(`?host=1`)에서는 숨겨 둔 상태 |
| 개발 서버 도구 | `start-server.bat`, `tools/serve.py`, 터널(cloudflared) 사용법 | 배포와 무관 |
| 단체 스냅 엔진 시험 코드 | `public/group-snap/engine.js` 끝 `window.__gs`·`window.__snap`·`window.__liveFrame`(`tools/bake_group_wall.py` 가 씀), 엔진 페이지의 편집 패널(앱에서는 `?host=1` 로 숨김) | 굽기 도구가 쓰므로 굽기를 마친 뒤 dev 전용으로 |
| 함께 받기 시험 훅 | `window.__tg` | 제거 |
| 링크 미리보기 og:image | `index.html` `og:image` 가 `/public/og.png`(상대 주소) | 배포 주소로 바꿔 전체 주소(https://…)로. 카톡은 전체 주소만 읽음 |

## B. 임시·가짜 동작 (실제 기능으로 바꾸거나 문구 정리)
- "이번 시안에서는 자리만" 류 토스트: `common.fakeAction`, `feedbackSoon`, `micSoon`, `voiceSoon`, `boxSoon`, 회원 혜택 안내 등 (`src/strings.ko.js`).
- **보이스메모**: 녹음·재생 UI만 있고 실제 녹음 없음(`send-2-card.js`, `receive-1-look.js`의 ▶ 보이스메모 0:14).
- **로그인**: `+` 구름의 로그인 버튼은 작업 저장 + '준비 중' 안내만(`src/main.js` `loginBtn`, 문구 `ui.app.loginSaved/loginSoon`). `state.member` 가 늘 false. "🔒 로그인하고 캐릭터 저장" 버튼은 자리만(`send-3-character.js`).
- **함께 모으기** 링크 `#together=난수` 는 서버가 없어 아무 데도 연결되지 않음(`send-0-1-collect.js`).
- 내보내기 이미지 아래 홍보 문구 **`@___`**: 실제 계정으로 교체 → `src/data/promo.js`.
- **받기 진행 표시 `step n/4`**: 임의로 만든 임시 구성(`src/main.js` `RSTEP`). 단계 구성 확정 후 조정.
- 답례 흐름의 카드 생략 규칙(`state.reply && !state.member`): 로그인이 생기면 가입자는 카드를 쓰는 쪽으로 바뀜.
- 임시 캐릭터로 만든 스냅 예시 20개 (`snap-examples/`, `tools/sync_snap.py`): 마음에 드는 짝으로 교체.
- 받기 상태 `rx` 는 메모리에만 있음(새로고침하면 초기화).
- **포토월 예시 사진**(`public/snap/wall/`, `tools/bake_wall.py` 로 구움, 약 11MB: 작은 묶음 3MB + 크게 보기용 `_hq` 8MB): 회원 스냅 저장이 생기면 실제 사진으로 교체. 예시(`public/snap/examples`)를 바꾸면 다시 구울 것.
- **로딩 화면 꽃다발**(`public/splash/bouquet.webp`, `tools/bake_splash.py` 로 구움): 미니 꽃다발 모양을 바꾸면 다시 구울 것.

## C. 정리할 때 같이 볼 것
- 문구는 한 파일(`src/strings.ko.js`)로 모을 예정 → 화면에 흩어진 한글 문구가 약 140개, 캐릭터·선물 이름표가 250여 개 더 있음(`docs/ui-consistency-audit-2026-11-26.md`).
- 개발용 쿼리를 막은 뒤, 시험 스크립트(스크린샷·프로파일)가 `window.__besisi` 를 쓰는지 확인.
- `?dev` 를 쓰던 휴대폰 확인 방식 대신 쓸 방법(예: 로컬 전용 빌드 플래그)을 정해 두기.
