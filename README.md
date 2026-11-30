# 📱 피클 AI 사무실 · 모바일 웹앱 (PWA)

폰 홈 화면에 아이콘으로 추가해 수시로 여는 **세로형 현황판**입니다.
`data.json` 하나만 갱신하면 화면이 따라옵니다.

- 주소: **https://teseong2003-web.github.io/pickle-office/**
- 홈 화면 추가: 안드로이드 크롬에서 주소를 연 뒤 우측 상단 **⋮ → 홈 화면에 추가**

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 뼈대 (헤더 · 진행률 · 탑뷰 사무실 · 팀 카드 템플릿) |
| `styles.css` | 모바일 세로 화면 스타일 (따뜻한 베이지/우드 톤) |
| `map.svg` | 탑뷰 사무실 평면도 (6구역) — `build_map.py` 가 생성 |
| `app.js` | `data.json` fetch → 카드 렌더 + 사무실 캐릭터 이동·인터랙션 |
| `build_map.py` | `map.svg` 생성기 (구역·가구 좌표). 고칠 땐 여기를 고치고 재생성 |
| `data.json` | **공개용** 현황 데이터 (개인정보 제거본) |
| `manifest.json` · `sw.js` | PWA 설정 · 오프라인 캐시 |
| `assets/*.webp` | 팀 캐릭터 아바타 192px (01~08) |
| `icons/*` · `favicon.ico` | 앱 아이콘 (192/512/maskable/apple-touch) |
| `sync_data.py` | 원본 → 공개용 `data.json` 변환 + 민감정보 검사 |
| `deploy.sh` | 공개용 변환 → 커밋 → push → Pages 시도 → 배포 확인을 한 번에 |
| `verify.py` | 공개 주소가 200으로 열리고 `data.json` 이 최신인지 확인 |
| `make_assets.py` | 아바타·아이콘 재생성 (원본 캐릭터가 바뀔 때만) |

## 탑뷰 사무실 시뮬레이션

지도(`map.svg`) 위에 캐릭터가 올라가 있고, `data.json` 의 `status` 를 읽어 자리를 잡습니다.

- 구역: 오픈형 사무실(책상 4) · 다목적 회의실(원탁 13석) · 셀프카페(바 3) · 놀이공간(3) ·
  사랑방(5) · 게스트 구석(1)
- 자리 규칙: `running` → 책상, `waiting` → 사랑방, `done` → 카페/놀이공간(자리가 차면 오픈형 책상),
  게스트는 구석
- 2026-11-30 현재 12명(01~08 팀 8 + AI 동료 3 + 혜린 피클)이 함께 움직인다 — 회의실 원탁은 13석
- AI 동료 3명(Claude Code·Gemini·Codex)은 순수 UI 컨셉 캐릭터로, 5초마다 빈자리로 총총 이동합니다
- 버튼: **📣 회의 소집** (전원 원탁) · **☕ 카페 휴식** (카페·사랑방·놀이공간에 흩어짐) ·
  **💼 업무 복귀** (위 규칙대로 복귀)
- 캐릭터를 탭하면 해당 팀 카드로 스크롤 + 하이라이트, AI·게스트는 말풍선 토스트

좌표를 고칠 때는 `build_map.py` 와 `app.js` 의 `SEATS` 를 **같이** 맞춰야 캐릭터가 가구 위에 섭니다.
`python3 build_map.py` 로 `map.svg` 재생성 후, `sw.js` 의 `VERSION` 을 한 단계 올려 주세요.

### 캐시·배포 메모

- 서비스워커는 **네트워크 우선**이라, 온라인이면 새 파일이 바로 반영됩니다.
  (오프라인일 때만 마지막 사본 사용)
- 그래도 폰 브라우저 HTTP 캐시(`max-age=600`)가 남을 수 있어서 `index.html` 의
  `styles.css?v=`, `app.js?v=`, `map.svg?v=` 숫자를 올리면 즉시 확실히 갱신됩니다.
  올릴 때는 `sw.js` 의 `SHELL` 목록과 `VERSION` 도 같이 맞춰 주세요.
- `data.json` 은 `?t=` 쿼리로 받고 서비스워커도 `cache:'no-store'` 라, 매일 밤 결산만
  갱신하는 날은 위 작업이 필요 없습니다.

## 매일 갱신 방법 (밤 9시 결산 루틴)

```bash
# 1) 원본 현황판 데이터 갱신 (work/office-dashboard/data.json)
# 2) 배포 — 공개용 변환 + 개인정보 검사 + 커밋 + push + 확인까지 한 번에
bash work/office-webapp/deploy.sh
```

수동으로 할 때는 `python3 work/office-webapp/sync_data.py` → `git add -A && git commit && git push`,
확인은 `python3 work/office-webapp/verify.py`.

Pages가 `main` 브랜치 루트를 바라보므로 push 후 1~2분이면 폰 화면에 반영됩니다.
방문자는 캐시를 피해 `data.json?t=...` 로 받고, 서비스 워커도 데이터는 네트워크 우선이라
이전 화면이 남지 않습니다.

## ⚠️ 공개 저장소 규칙

이 저장소는 **누구나 볼 수 있습니다.** 아래는 절대 넣지 않습니다.

- 이메일 주소, 전화번호, 비밀번호, 계좌·카드 정보 (개인 계정 주소 포함)
- 팀명·채널명·핸들·작업 상태·오늘 결과 요약·다음 실행 시간까지만 표시

`sync_data.py` 가 이메일·전화번호 패턴을 지우고, 한 글자라도 남으면 **실패(exit 1)** 하며
`data.json` 을 쓰지 않습니다. 수작업으로 `data.json` 을 고쳤다면 반드시 다시 검사하세요.

```bash
python3 work/office-webapp/sync_data.py --check   # 쓰지 않고 검사만
```
