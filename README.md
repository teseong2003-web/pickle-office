# 📱 피클 AI 사무실 · 모바일 웹앱 (PWA)

폰 홈 화면에 아이콘으로 추가해 수시로 여는 **세로형 현황판**입니다.
`data.json` 하나만 갱신하면 화면이 따라옵니다.

- 주소: **https://teseong2003-web.github.io/pickle-office/**
- 홈 화면 추가: 안드로이드 크롬에서 주소를 연 뒤 우측 상단 **⋮ → 홈 화면에 추가**

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 뼈대 (헤더 · 진행률 · 총괄 카드 · 팀 카드 템플릿) |
| `styles.css` | 모바일 세로 화면 스타일 |
| `app.js` | `data.json` fetch → 카드 렌더, 새로고침, 복귀 시 자동 갱신, 설치 안내 |
| `data.json` | **공개용** 현황 데이터 (개인정보 제거본) |
| `manifest.json` · `sw.js` | PWA 설정 · 오프라인 캐시 |
| `assets/*.webp` | 팀 캐릭터 아바타 192px |
| `icons/*` · `favicon.ico` | 앱 아이콘 (192/512/maskable/apple-touch) |
| `sync_data.py` | 원본 → 공개용 `data.json` 변환 + 민감정보 검사 |
| `deploy.sh` | 공개용 변환 → 커밋 → push → Pages 시도 → 배포 확인을 한 번에 |
| `verify.py` | 공개 주소가 200으로 열리고 `data.json` 이 최신인지 확인 |
| `make_assets.py` | 아바타·아이콘 재생성 (원본 캐릭터가 바뀔 때만) |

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
