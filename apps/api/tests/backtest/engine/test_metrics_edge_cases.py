"""excursion 통계의 일수 환산과 음수 trough 분모 경계 회귀 테스트."""

from __future__ import annotations

from decimal import Decimal

import pandas as pd

from src.backtest.engine.metrics import compute_excursion_stats


def _equity(values: list[str], *, freq: str) -> pd.Series:
    idx = pd.date_range("2024-01-01", periods=len(values), freq=freq, tz="UTC")
    return pd.Series([Decimal(v) for v in values], index=idx, dtype=object)


def test_drawdown_durations_convert_12h_bars_to_days() -> None:
    """일봉에서는 bar 수와 일수가 같아 환산 누락이 안 보인다. 12시간봉 2개는 1일이다."""
    stats = compute_excursion_stats(_equity(["100", "90", "95", "100"], freq="12h"), None, None)

    assert stats is not None
    assert stats.avg_drawdown_duration_bars == Decimal("2")
    assert stats.avg_drawdown_duration_days == Decimal("1")
    assert stats.max_drawdown_recovery_bars == 2
    assert stats.max_drawdown_recovery_days == Decimal("1")


def test_runup_from_negative_trough_has_no_percentage() -> None:
    """trough 가 -50 이면 100 을 회복한 상승이 -200% 로 뒤집히므로 비율을 내지 않는다."""
    stats = compute_excursion_stats(_equity(["100", "-50", "50"], freq="D"), None, None)

    assert stats is not None
    assert stats.max_runup_abs == Decimal("100")
    assert stats.max_runup_pct is None
