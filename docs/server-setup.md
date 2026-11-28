# 서버 연결 1단계: 짧은 링크 + 링크 미리보기 (Supabase + Vercel)

정한 것(2026-11-28): 백엔드 **Supabase**, 웹 호스팅 **Vercel**, 첫 단계는 **짧은 링크(`/g/<id>`) + 카톡 미리보기**.

## 무엇이 바뀌나
- 보내기 화면이 열리면 선물 내용과 썸네일을 서버에 미리 저장하고 **짧은 링크** `https://<도메인>/g/<id>` 를 만든다(`src/screens/send-4-share.js` `prepare`).
- 카톡에 그 링크를 붙이면 Vercel 함수(`api/g.js`)가 **선물마다 다른 제목·설명·썸네일**을 미리보기로 내준다.
- 받는 사람이 열면 앱이 서버에서 선물을 받아 받기 화면을 연다(`src/main.js`). 없거나 만료 → '링크 만료' 상태 화면, 인터넷 끊김 → '연결 끊김'.
- 서버 값이 비어 있거나 저장이 실패하면 **예전 긴 링크(`#r=`)로 그대로** 동작한다. 예전 링크도 계속 열린다.

## 파일
| 파일 | 하는 일 |
|---|---|
| `supabase/schema.sql` | 표(`gifts`)·읽기 함수(`get_gift`)·썸네일 저장소(`thumbs`)와 권한 규칙. SQL Editor 에서 한 번 실행 |
| `src/server/config.js` | Supabase 주소·공개 키(비어 있으면 서버 없이 동작) |
| `src/server/api.js` | `saveGift` / `loadGift` (라이브러리 없이 fetch) |
| `api/g.js` | Vercel 함수: `/g/<id>` → 미리보기 태그를 넣은 `index.html` |
| `vercel.json`, `.vercelignore` | 빌드 없이 올리기, `/g/:id`·`/snap/` 경로 연결, 캐시 규칙, 올리지 않을 폴더 |
| `tools/serve.py` | 로컬에서도 `/g/<id>` 가 열리게 |

## 보안 규칙(요약)
- 로그인 없이 **새로 만들기만** 가능, 고치기·지우기 불가(받은 사람이 바꿔치기 못 함).
- 읽기는 **id 하나로 한 건만**(`get_gift`). 표 전체를 긁어 갈 수 없음. id 는 추측하기 어려운 12자.
- 썸네일은 공개 읽기(카톡이 가져가야 함), 새로 올리기만 가능.
- 아직 없는 것: 요청 횟수 제한(스팸), 신고·삭제, 만료된 줄 청소 → 다음 단계.

## 해 주실 일 (순서대로)
1. **Supabase 가입 → New project**
   - 지역: Northeast Asia (Seoul) 추천. DB 비밀번호는 따로 잘 보관(앱에는 안 들어감).
2. 프로젝트가 만들어지면 **SQL Editor → `supabase/schema.sql` 내용 붙여 넣고 Run**.
3. **Project Settings → API** 에서 두 값을 알려 주세요(둘 다 공개용이라 채팅으로 알려 주셔도 됩니다).
   - Project URL (`https://xxxx.supabase.co`)
   - anon public key (`eyJ…` 로 시작하는 긴 값)
   - ⚠️ `service_role` 키는 절대 알려 주지 마세요(모든 권한). 필요하면 Vercel 환경변수에만 넣습니다.
4. 값을 받으면 제가 `src/server/config.js` 에 넣고 로컬에서 짧은 링크 만들기·열기를 시험합니다.
5. **Vercel 에 올리기** — 두 방법 중 고르기(정해 주시면 진행)
   - (가) GitHub 연결: Vercel → Add New Project → `flower_Besisi` 저장소 → Framework 'Other'. 이후 push 할 때마다 자동 배포. *push 가 필요해서 결정이 필요*
   - (나) 직접 올리기: Vercel CLI 로 이 폴더를 올림(Node 설치 필요). push 없이 가능
6. **도메인 연결**: Vercel 프로젝트 → Settings → Domains 에 도메인 추가 → 안내되는 DNS 값을 도메인 업체에 입력.
7. 도메인이 붙으면: `index.html` 의 `og:image` 를 `https://<도메인>/public/og.png` 로, 카톡 공유 시험(미리보기 캐시는 카카오 '공유 디버거'로 초기화).

## 배포 전 같이 볼 것
`docs/cleanup-before-launch.md` — 개발용 흔적(스튜디오 경로 접근 제한, 업데이트 시각 표시, 시험용 전역 등).
