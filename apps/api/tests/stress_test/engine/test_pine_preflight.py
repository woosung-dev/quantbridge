"""Pine 사전 검증 문구 고정 — optimizer 3종 + stress test 3종의 진입점이 내는 ValueError 전문.

이 문자열은 `error_message` 로 저장돼 화면에 그대로 나온다. 한 글자라도 바뀌면 동작 변경이다.
기대값은 전부 리터럴이다 — 포매터로 조립하면 항진명제가 된다.
"""

from __future__ import annotations

from collections.abc import Callable
from decimal import Decimal

import pytest

from src.optimizer.engine.bayesian import _validate_bayesian_search_pre
from src.optimizer.engine.genetic import _validate_genetic_search_pre
from src.optimizer.engine.grid_search import _validate_grid_search_pre
from src.optimizer.schemas import ParamSpace
from src.strategy.pine_preflight import require_runnable_pine, unsupported_builtins_message
from src.strategy.pine_v2.coverage import analyze_coverage
from src.stress_test.engine import run_walk_forward
from src.stress_test.engine.cost_assumption_sensitivity import (
    _validate_param_grid_for_cost_assumption,
)
from src.stress_test.engine.param_stability import _validate_param_grid_for_pine
from tests.backtest.helpers import make_sine_ohlcv

# ta.alma 는 미지원이다(test_walk_forward_unsupported_pine.py 와 같은 모양).
# input 을 둘 선언해 두어, 진입점이 coverage 가 아닌 다른 이유로 먼저 죽지 않게 한다.
UNSUPPORTED_PINE = """//@version=5
strategy("Preflight Unsupported", overlay=true)
emaPeriod = input.int(14, "EMA Period")
stopLossPct = input.float(1.0, "Stop Loss %")
val = ta.alma(close, 9, 0.85, 6)
if val > close[1]
    strategy.entry("L", strategy.long)
"""

RUNNABLE_PINE = """//@version=5
strategy("Preflight Runnable")
emaPeriod = input.int(14, "EMA Period")
stopLossPct = input.float(1.0, "Stop Loss %")
ema = ta.ema(close, emaPeriod)
if ta.crossover(close, ema)
    strategy.entry("L", strategy.long)
"""

UNSUPPORTED_MESSAGE = (
    "Strategy contains unsupported Pine built-ins: ta.alma. "
    "See docs/domain/supported-indicators.md for the supported list."
)

UNDECLARED_MESSAGE = (
    "param_space var_names ['wrongKey'] are not declared as pine input variables. "
    "Declared inputs: ['emaPeriod', 'stopLossPct']."
)


def _param_space(var_name: str) -> ParamSpace:
    return ParamSpace.model_validate(
        {
            "schema_version": 2,
            "objective_metric": "sharpe_ratio",
            "direction": "maximize",
            "max_evaluations": 10,
            "parameters": {var_name: {"kind": "integer", "min": 5, "max": 30, "step": 1}},
        }
    )


def _grid(var_name: str) -> dict[str, list[Decimal]]:
    return {var_name: [Decimal("10"), Decimal("20")]}


def _genetic(pine: str, var_name: str = "emaPeriod") -> None:
    _validate_genetic_search_pre(pine, _param_space(var_name))


def _bayesian(pine: str, var_name: str = "emaPeriod") -> None:
    _validate_bayesian_search_pre(pine, _param_space(var_name))


def _grid_search(pine: str, var_name: str = "emaPeriod") -> None:
    _validate_grid_search_pre(pine, _grid(var_name))


def _param_stability(pine: str) -> None:
    _validate_param_grid_for_pine(
        pine,
        {
            "emaPeriod": [Decimal("10"), Decimal("20")],
            "stopLossPct": [Decimal("1.0"), Decimal("2.0")],
        },
    )


def _cost_assumption(pine: str) -> None:
    _validate_param_grid_for_cost_assumption(
        pine,
        {
            "fees": [Decimal("0.001"), Decimal("0.002")],
            "slippage": [Decimal("0.0005"), Decimal("0.001")],
        },
    )


def _walk_forward(pine: str) -> None:
    run_walk_forward(pine, make_sine_ohlcv(n_bars=500), train_bars=100, test_bars=50, step_bars=50)


def test_unsupported_builtins_message_literal() -> None:
    """`BacktestService.submit` 의 422 detail 도 이 포매터를 쓴다 — 여러 개는 `, ` 로 잇는다."""
    assert unsupported_builtins_message(["ta.alma"]) == UNSUPPORTED_MESSAGE
    assert unsupported_builtins_message(("ta.alma", "ta.zzz")) == (
        "Strategy contains unsupported Pine built-ins: ta.alma, ta.zzz. "
        "See docs/domain/supported-indicators.md for the supported list."
    )


def test_require_runnable_pine_returns_report_when_runnable() -> None:
    assert require_runnable_pine(RUNNABLE_PINE).is_runnable


def test_fixture_is_unsupported_only_by_ta_alma() -> None:
    """픽스처 전제 — 지원 목록이 바뀌면 여기서 먼저 죽는다(아래 리터럴을 의심하기 전에)."""
    assert analyze_coverage(UNSUPPORTED_PINE).all_unsupported == ("ta.alma",)
    assert analyze_coverage(RUNNABLE_PINE).is_runnable


@pytest.mark.parametrize(
    "entry",
    [_genetic, _bayesian, _grid_search, _param_stability, _cost_assumption, _walk_forward],
    ids=[
        "genetic",
        "bayesian",
        "grid_search",
        "param_stability",
        "cost_assumption",
        "walk_forward",
    ],
)
def test_unsupported_pine_message_is_identical_across_entry_points(
    entry: Callable[[str], None],
) -> None:
    with pytest.raises(ValueError) as exc_info:
        entry(UNSUPPORTED_PINE)
    assert type(exc_info.value) is ValueError
    assert str(exc_info.value) == UNSUPPORTED_MESSAGE


@pytest.mark.parametrize(
    "entry",
    [_genetic, _bayesian, _grid_search],
    ids=["genetic", "bayesian", "grid_search"],
)
def test_optimizer_undeclared_var_name_message(entry: Callable[[str, str], None]) -> None:
    with pytest.raises(ValueError) as exc_info:
        entry(RUNNABLE_PINE, "wrongKey")
    assert type(exc_info.value) is ValueError
    assert str(exc_info.value) == UNDECLARED_MESSAGE


@pytest.mark.parametrize(
    "entry",
    [_genetic, _bayesian, _grid_search, _param_stability, _cost_assumption],
    ids=["genetic", "bayesian", "grid_search", "param_stability", "cost_assumption"],
)
def test_runnable_pine_with_declared_inputs_passes(entry: Callable[[str], None]) -> None:
    """대조군 — 같은 입력 모양이 지원 Pine 에서는 통과한다(위 단언이 그 분기를 지났다는 근거)."""
    entry(RUNNABLE_PINE)
