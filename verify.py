#!/usr/bin/env python3
"""배포 상태 확인: 공개 주소가 200으로 열리고, data.json 이 오늘 값인지 검사.

  python3 work/office-webapp/verify.py              # 확인만
  python3 work/office-webapp/verify.py --expect 2026-11-30

성공하면 exit 0, 문제가 있으면 exit 1.
"""
import argparse
import json
import sys
import urllib.error
import urllib.request

BASE = "https://teseong2003-web.github.io/pickle-office/"
FILES = ["", "index.html", "styles.css", "app.js", "data.json", "manifest.json",
         "map.svg", "sw.js", "icons/icon-192.png", "assets/boss.webp", "assets/ktwist.webp"]


def get(url: str, timeout: int = 20):
    req = urllib.request.Request(url, headers={"User-Agent": "pickle-office-verify"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--expect", help="data.json 의 date_iso 가 이 값(YYYY-MM-DD)이어야 함")
    args = ap.parse_args()

    bad = 0
    for f in FILES:
        url = BASE + f
        try:
            status, body = get(url)
            print(f"  {status}  {url}  ({len(body)} bytes)")
            if status != 200:
                bad += 1
        except urllib.error.HTTPError as e:
            print(f"  {e.code}  {url}")
            bad += 1
        except Exception as e:  # noqa: BLE001
            print(f"  ERR  {url}  {e}")
            bad += 1

    try:
        _, body = get(BASE + f"data.json?t={__import__('time').time():.0f}")
        data = json.loads(body)
        print(f"  data: {data.get('date_iso')} · 업데이트 {data.get('updated_at')} · "
              f"팀 {len(data.get('teams', []))}개")
        if args.expect and data.get("date_iso") != args.expect:
            print(f"  ! date_iso 가 {args.expect} 가 아닙니다 (배포 반영 대기 중일 수 있음)")
            bad += 1
    except Exception as e:  # noqa: BLE001
        print("  ERR data.json:", e)
        bad += 1

    print("결과:", "정상" if bad == 0 else f"문제 {bad}건")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
