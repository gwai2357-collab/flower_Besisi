# 선물 예시 (gift-examples)

선물 생성기(`ref/gift-objects-v11.html`)에서 '내보내기'한 선물 JSON(`kind: "gift-example"`)을 두는 곳입니다. 꽃다발 예시(`flower-examples/`), 캐릭터 예시(`character-examples/`)와 같은 방식이에요.

1. 내보낸 JSON을 이 폴더에 넣습니다(파일 이름은 아무거나, 앞에 `01-` 처럼 번호를 붙이면 그 순서).
2. `python tools/sync_gifts.py`
3. 화면을 새로고침합니다.

JSON 안에서 쓰는 값: `gift.template`(선물 종류 id), `resolved.main` / `resolved.acc`(색), `gift.size`(상대 크기: 0.79가 가장 큼), `name`(이름).
화면에서는 선물 종류를 고를 때 위 화면에 이 색·크기로 선물이 나오고, 받는 사람 화면의 소포에서도 같은 색으로 나옵니다.
