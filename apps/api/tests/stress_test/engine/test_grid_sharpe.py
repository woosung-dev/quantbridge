"""비용·파라미터 히트맵이 점수 0과 계산 불가를 구분하는 실행 계약."""

from collections.abc import Callable
from decimal import Decimal

import pandas as pd
import pytest

from src.backtest.engine.types import BacktestMetrics
from src.stress_test.engine import run_cost_assumption_sensitivity, run_param_stability
from src.stress_test.engine.grid_result import GridSweepMetricsResult, metrics_cell


@pytest.mark.parametrize(
    ("runner", "grid"),
    [
        (run_cost_assumption_sensitivity, {"fees": [Decimal(0)], "slippage": [Decimal(0)]}),
        (run_param_stability, {"enterAt": [Decimal(1)], "exitAt": [Decimal(4)]}),
    ],
)
def test_single_day_with_one_trade_has_no_sharpe(
    runner: Callable[..., GridSweepMetricsResult], grid: dict[str, list[Decimal]]
) -> None:
    pine = """//@version=5
strategy("intraday")
enterAt = input.int(1, "enter")
exitAt = input.int(4, "exit")
if bar_index == enterAt
    strategy.entry("L", strategy.long)
if bar_index == exitAt
    strategy.close("L")
"""
    index = pd.date_range("2024-01-01", periods=10, freq="h", tz="UTC")
    prices = range(100, 110)
    ohlcv = pd.DataFrame(
        {"open": prices, "high": prices, "low": prices, "close": prices, "volume": 1000},
        index=index,
    )
    cell = runner(pine, ohlcv, param_grid=grid).cells[0]
    assert cell.num_trades == 1
    assert cell.sharpe_convention == "unavailable"
    assert cell.is_degenerate
    assert cell.sharpe is None


@pytest.mark.parametrize(
    ("convention", "trades", "expected"),
    [
        ("tv_daily_rfr2", 1, Decimal(0)),
        ("unavailable_nonpositive_equity", 1, None),
        ("tv_daily_rfr2", 0, None),
    ],
)
def test_grid_sharpe_preserves_measured_zero(
    convention: str, trades: int, expected: Decimal | None
) -> None:
    metrics = BacktestMetrics(
        total_return=Decimal(0),
        sharpe_ratio=Decimal(0),
        max_drawdown=Decimal(0),
        win_rate=Decimal(0),
        num_trades=trades,
        sharpe_convention=convention,
    )
    cell = metrics_cell(param1_value=Decimal(1), param2_value=Decimal(2), metrics=metrics)
    assert cell.sharpe == expected
    assert cell.is_degenerate is (expected is None)
    assert cell.sharpe_convention == convention
