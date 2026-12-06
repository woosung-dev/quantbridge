"""Pine 실행 전 coverage 사전 검증 — 미지원 built-in 이 하나라도 있으면 전체를 거부한다.

optimizer·stress test 엔진은 `run_backtest` 를 직접 불러 `BacktestService.submit` 의
사전 검증을 지나지 않는다. 그 엔진들이 같은 판정과 같은 문구를 여기서 얻는다.
문구는 `error_message` 로 저장돼 화면에 나온다 — 바꾸면 동작 변경이다.
"""

from __future__ import annotations

from collections.abc import Sequence

from src.strategy.pine_v2.coverage import CoverageReport, analyze_coverage


def unsupported_builtins_message(unsupported: Sequence[str]) -> str:
    """미지원 built-in 목록 → 사용자에게 보이는 거부 문구."""
    return (
        f"Strategy contains unsupported Pine built-ins: {', '.join(unsupported)}. "
        f"See docs/domain/supported-indicators.md for the supported list."
    )


def require_runnable_pine(pine_source: str) -> CoverageReport:
    """coverage 를 분석해 실행 불가면 `ValueError`, 가능하면 그 리포트를 돌려준다."""
    coverage = analyze_coverage(pine_source)
    if not coverage.is_runnable:
        raise ValueError(unsupported_builtins_message(coverage.all_unsupported))
    return coverage
