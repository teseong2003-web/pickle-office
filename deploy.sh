#!/usr/bin/env bash
# 한 번에 배포: 공개용 데이터 생성 → 커밋 → push → Pages 활성화 시도 → 배포 확인
#
#   bash work/office-webapp/deploy.sh
#
# Pages 활성화는 Pickle의 GitHub App 에 pages 권한이 없어 403 이 날 수 있다.
# 그때는 저장소 Settings → Pages 에서 Branch: main / (root) 로 한 번만 켜면 된다.
set -euo pipefail
cd "$(dirname "$0")"
REPO="${REPO:-teseong2003-web/pickle-office}"

echo "1) 공개용 데이터 생성"
python3 sync_data.py

if [[ -n "$(git status --porcelain)" ]]; then
  echo "2) 커밋"
  git add -A
  git commit -q -m "chore: $(TZ=Asia/Seoul date +%F) 현황 갱신"
else
  echo "2) 변경 없음 (커밋 생략)"
fi

echo "3) push"
git push -u origin main

echo "4) Pages 확인/활성화 시도"
if gh api "/repos/${REPO}/pages" >/dev/null 2>&1; then
  echo "   이미 켜져 있음"
else
  if gh api -X POST "/repos/${REPO}/pages" \
      -f 'source[branch]=main' -f 'source[path]=/' >/dev/null 2>&1; then
    echo "   Pages 활성화 완료"
  else
    echo "   ! Pages 활성화 권한 없음 — 저장소 Settings → Pages 에서 Branch main / (root) 로 한 번 켜 주세요"
  fi
fi

echo "5) 배포 확인 (최대 3분 대기)"
EXPECT="$(python3 -c 'import json;print(json.load(open("data.json"))["date_iso"])')"
for i in $(seq 1 9); do
  if python3 verify.py --expect "$EXPECT"; then
    exit 0
  fi
  echo "   ... 20초 뒤 다시 확인 ($i/9)"
  sleep 20
done
echo "배포가 아직 반영되지 않았습니다. GitHub → Actions/Pages 상태를 확인하세요."
exit 1
