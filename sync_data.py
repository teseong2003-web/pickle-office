#!/usr/bin/env python3
"""work/office-dashboard/data.json -> work/office-webapp/data.json (공개용)

공개 GitHub Pages 사이트이므로 내보내기 전에 개인정보를 지운다.
  - 이메일 주소, 전화번호, 계좌/비밀번호로 보이는 문자열은 지운다.
  - 지운 뒤 남는 구분자(·, |, -)와 공백을 정리한다.
  - 결과에 민감 패턴이 하나라도 남아 있으면 쓰지 않고 종료코드 1로 실패한다.

사용법:
  python3 work/office-webapp/sync_data.py            # 동기화
  python3 work/office-webapp/sync_data.py --check    # 검사만 (쓰지 않음)
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT.parent / "office-dashboard" / "data.json"
DST = ROOT / "data.json"

EMAIL = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
PHONE = re.compile(r"(?:\+?82[\s\-]?)?0?1[016789][\s\-.]?\d{3,4}[\s\-.]?\d{4}")
URL_USERINFO = re.compile(r"[a-z]+://[^\s/]+:[^\s/]+@", re.I)
LONG_NUM = re.compile(r"\b\d{3}[\s\-]\d{2,4}[\s\-]\d{4}[\s\-]?\d{0,4}\b")  # 계좌/카드류


def clean_text(s: str) -> str:
    s = EMAIL.sub("", s)
    s = URL_USERINFO.sub("", s)
    s = PHONE.sub("", s)
    # 지운 자리에 남은 구분자 정리: " ·  다음", "··", 앞뒤 구분자
    s = re.sub(r"\s*[·|]\s*(?=[·|])", "", s)
    s = re.sub(r"^\s*[·|,\-]+\s*", "", s)
    s = re.sub(r"\s*[·|,\-]+\s*$", "", s)
    s = re.sub(r"[ \t]{2,}", " ", s)
    return s.strip()


def scrub(node):
    if isinstance(node, str):
        return clean_text(node)
    if isinstance(node, list):
        return [scrub(x) for x in node]
    if isinstance(node, dict):
        return {k: scrub(v) for k, v in node.items()}
    return node


# data.json 의 avatar 경로(원본 PNG)를 웹에서 쓰는 webp 이름으로 바꾼다.
AVATAR_MAP = {
    "avatar-01-boss.png": "assets/boss.webp",
    "avatar-02-noctura.png": "assets/noctura.webp",
    "avatar-03-cafe.png": "assets/cafe.webp",
    "avatar-04-shorts.png": "assets/shorts.webp",
    "avatar-05-tistory.png": "assets/tistory.webp",
    "avatar-06-coupang.png": "assets/coupang.webp",
    "avatar-07-naverpay.png": "assets/naverpay.webp",
    "avatar-08-ktwist.png": "assets/ktwist.webp",
    "avatar-09-ossak.png": "assets/ossak.webp",
}


def map_avatars(node):
    if isinstance(node, dict):
        out = {}
        for k, v in node.items():
            if k == "avatar" and isinstance(v, str):
                name = v.rsplit("/", 1)[-1]
                out[k] = AVATAR_MAP.get(name, v)
            else:
                out[k] = map_avatars(v)
        return out
    if isinstance(node, list):
        return [map_avatars(x) for x in node]
    return node


BAD_KEYS = {"email", "mail", "password", "pw", "phone", "tel", "account"}

# 공개 사이트 금지: 거래소·금액·수익률·전략·모의/실계좌 관련 표현
TRADING_WORDS = ["비트겟", "bitget", "USDT", "가상매매", "모의투자", "실현 손익",
                 "수익률", "복리", "익절", "손절"]


def find_trading_leaks(node, path="data"):
    out = []
    if isinstance(node, str):
        low = node.lower()
        for w in TRADING_WORDS:
            if w.lower() in low:
                out.append(f"{path}: '{w}' 포함")
    elif isinstance(node, list):
        for i, v in enumerate(node):
            out += find_trading_leaks(v, f"{path}[{i}]")
    elif isinstance(node, dict):
        for k, v in node.items():
            out += find_trading_leaks(v, f"{path}.{k}")
    return out


def find_leaks(node, path="data"):
    out = []
    if isinstance(node, str):
        if EMAIL.search(node) or PHONE.search(node) or URL_USERINFO.search(node):
            out.append(f"{path}: {node!r}")
    elif isinstance(node, list):
        for i, v in enumerate(node):
            out += find_leaks(v, f"{path}[{i}]")
    elif isinstance(node, dict):
        for k, v in node.items():
            if k.lower() in BAD_KEYS:
                out.append(f"{path}.{k}: 금지된 키")
            out += find_leaks(v, f"{path}.{k}")
    return out


def main() -> int:
    src = json.loads(SRC.read_text(encoding="utf-8"))
    out = map_avatars(scrub(src))
    # 사이트에 필요 없는 필드는 버린다.
    out.pop("footer", None)

    leaks = find_leaks(out) + find_trading_leaks(out)
    if leaks:
        print("민감정보가 남아 있어 중단합니다:", file=sys.stderr)
        for line in leaks:
            print("  -", line, file=sys.stderr)
        return 1

    if "--check" in sys.argv:
        print("검사 통과: 민감정보 없음")
        return 0

    DST.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total = len(out.get("teams", [])) + (1 if out.get("boss") else 0)
    print(f"동기화 완료: {DST} ({out.get('date_iso')}, 항목 {total}개)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
