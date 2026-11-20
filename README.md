# 꽃망울 (flower_Besisi)

꽃을 꾸며 링크로 보내고, 받은 사람이 PS1 느낌의 3D로 받아 보는 웹. Vite + 순수 JS + three.js.

- 작업 지시: `docs/handoff-web-v1.md` · 결정 기록: `docs/bouquet-backlog.md`
- 손 스케치: `docs/sketches/` · 참고 이미지: `docs/references/`
- 이전 시안 코드: `ref/` (Claude 아티팩트 사본)

## 실행
```
npm install
npm run dev        # http://localhost:5173/          (?dev=1 조절 패널, ?s=화면id 로 바로 열기, ?demo=1 샘플 데이터)
                   # http://localhost:5173/storyboard.html   모든 화면 나란히
npm run build
```
Node 없이도 정적 서버(`python -m http.server`)로 열립니다(index.html의 importmap이 three를 CDN에서 가져옴).

## 구조
| 위치 | 하는 일 |
|---|---|
| `src/theme.css` | 색·글꼴·둥글기·간격(CSS 변수). `--bg` 하나가 화면과 3D 배경을 함께 바꿈 |
| `src/strings.ko.js` | 화면 문구 전부 (`t('키')`로 꺼냄, 영어판은 strings.en.js를 더하면 됨) |
| `src/screens/` | 화면 하나 = 파일 하나. `screens/index.js`에 등록 |
| `src/scene3d/` | 무대(렌더러·PS1)·말풍선(cloud)·소포·캐릭터·꽃다발. 꽃다발은 `renderBouquet(data)` 하나로만 그림 |
| `src/state.js` | 화면과 분리된 데이터 (+ 링크 `#r=`에 담는 encode/decodeGift) |
| `src/data/` | 꽃 목록·선물 목록 |
| `src/dev.js` | `?dev=1` 패널 |

## 아티팩트에서 옮긴 부분 (ref/ → src/scene3d/)
| 파일 | 원본 | 비고 |
|---|---|---|
| `bouquet-v0.js` | 꽃다발 실험 v0 | 꽃·꽃다발·포장 (`renderBouquet`) |
| `characters.js` | 캐릭터 실험 v0 | `tools/gen_characters.py`가 만든 파일(직접 고치지 말 것). 6종(고양이·강아지·곰·토끼·여우·사람)만 고르게 함, 옵션 패널·포즈 그대로 |
| `parcel.js` | 꽃망울 · 선물 오브젝트 v11 | 소포(베개 봉투·라벨·붉은 띠·말려 뜯기는 개봉선). 선물 25종과 튀어나오기는 받기 단계에서 |
| `letter.js` | 꽃다발 실험 v0 | 펼쳐지는 3D 편지지 (캔버스 텍스처) |
| `cloud.js` | (이번 시안에서 새로 만듦) | 3D 말풍선 — 유지 |

| `src/tools/characters-lab.js` + `characters.html` | 캐릭터 실험 v0 | **캐릭터 생성기**(개발용 도구 페이지, 주소 뒤에 `/characters.html`): 12종 중 고르고 옵션으로 꾸며 3D로 보며 `⬇ JSON 내보내기`/불러오기/무작위. 자세(pose)는 저장·불러오기를 하지 않는다. 내보낸 파일은 `character-examples/` 에 넣고 `python tools/sync_characters.py` 로 올리면 '함께 모으기'의 캐릭터가 그 예시들로 채워진다(모자라면 무작위). 자세한 건 `character-examples/README.md` |
| `src/flower/` | 꽃 생성기(flower-generator-handoff) | 생성기의 코어(`flower-core.js`)와 꽃다발 조립 코드(`bouquet-build.js`). **`tools/sync_flower.py`가 만든 파일이라 직접 고치지 말 것.** 종·공유 재질·꽃다발 예시 JSON은 `public/flower/`. 메인 화면(S0)은 `flower-examples/` 폴더의 꽃다발 예시 JSON으로만 채운다 — 파일을 넣고 `python tools/sync_examples.py` 를 돌리면 올라간다(자세한 건 `flower-examples/README.md`). `previews.js`의 `loadFlowerExamples`/`flowerObj`; `?ex=3`을 붙이면 그 예시 하나만 고정 |
| `gifts.js` | 선물 오브젝트 v11 | 선물 25종 (`tools/gen_gifts.py`가 만든 파일) |
