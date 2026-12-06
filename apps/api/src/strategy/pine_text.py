"""Pine 소스 텍스트 정규식 근사 — AST 없이 도는 목록·파싱 미리보기용."""

from __future__ import annotations

import re

from src.strategy.models import PineVersion

VERSION_RE = re.compile(r"//\s*@version\s*=\s*(\d+)", re.MULTILINE)
STRATEGY_ENTRY_RE = re.compile(r"\bstrategy\.entry\s*\(", re.MULTILINE)
STRATEGY_EXIT_RE = re.compile(r"\bstrategy\.(?:close(?:_all)?|exit)\s*\(", re.MULTILINE)
# ★`INPUT_RE` 는 `ast_extractor.extract_content().inputs` 의 중복 구현이 **아니다** —
#   두 수는 다른 것을 센다. 정규식 = `input(` **호출 지점** 수, AST = **override 가능한**
#   input 선언 수(= 단순 대입문의 좌변이 있는 것. 엔진이 그 이름으로만 값을 갈아끼운다).
#   실측 2026-08-27 — corpus 9건은 전건 일치하고, 갈리는 것은 대입 없는 `plot(w=input.int(2))` ·
#   중첩 · 사용자함수 본문 · 튜플 좌변 4형태이며 **AST 가 적게 센다**(`tests/strategy/
#   test_param_count_vs_ast_inputs.py` 가 그 4형태를 고정한다).
# ★★그리고 목록 경로는 AST 로 바꿀 수 없다 — 이 함수는 페이지의 **전 전략**에 대해 돌고,
#   콜드 `extract_content` 는 실측 corpus 9건 합계 **72초**다(정규식 5.7ms · 12,700배).
#   `parse_to_ast` 캐시가 비었거나(신규 프로세스·pynescript 업그레이드) LRU 로 밀리면
#   목록 API 가 그 값을 문다. **파라미터 표·Optimizer 드롭다운은 AST 를 쓰고 목록은 이걸 쓴다.**
INPUT_RE = re.compile(r"\binput(?:\.\w+)?\s*\(", re.MULTILINE)
CALL_RE = re.compile(r"\b([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)\s*\(")
COMMENT_RE = re.compile(r"//[^\n]*")


def detect_version(source: str) -> PineVersion:
    m = VERSION_RE.search(source)
    if m is None:
        return PineVersion.v5
    try:
        v = int(m.group(1))
    except ValueError:
        return PineVersion.v5
    return PineVersion.v4 if v == 4 else PineVersion.v5


def strip_comments(source: str) -> str:
    return COMMENT_RE.sub("", source)


def strip_string_literals(source: str) -> str:
    chars = list(source)
    quote: str | None = None
    escaped = False
    in_comment = False

    for index, char in enumerate(source):
        if quote is None:
            if in_comment:
                if char == "\n":
                    in_comment = False
                continue
            if source[index : index + 2] == "//":
                in_comment = True
                continue
            if char in {"'", '"'}:
                quote = char
                chars[index] = " "
            continue

        if char == "\n":
            chars[index] = char
            quote = None
            escaped = False
            continue

        chars[index] = " "
        if escaped:
            escaped = False
        elif char == "\\":
            escaped = True
        elif char == quote:
            quote = None

    return "".join(chars)


def collect_functions(source: str) -> list[str]:
    """소스 텍스트에서 호출된 함수명 best-effort 수집. 주석 제거 후 토큰 매칭."""
    clean = strip_comments(source)
    # python/pine 공통 예약어 중 call-like 로 잡히는 것 제거
    skip = {
        "if",
        "for",
        "while",
        "and",
        "or",
        "not",
        "in",
        "true",
        "false",
        "input",
    }
    found: dict[str, None] = {}
    for m in CALL_RE.finditer(clean):
        name = m.group(1)
        if name.lower() in skip:
            continue
        found.setdefault(name, None)
    return sorted(found.keys())
