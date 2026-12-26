# Optimizer 엔진 3종(grid/bayesian/genetic) 공유 헬퍼.
from __future__ import annotations

from collections.abc import Sequence
from dataclasses import replace as dc_replace
from decimal import Decimal, InvalidOperation
from typing import Final, Protocol

from src.backtest.engine.metrics import sharpe_is_unavailable
from src.backtest.engine.types import BacktestConfig, BacktestMetrics
from src.optimizer.exceptions import OptimizationObjectiveUnsupportedError

# BacktestMetrics 화이트리스트 — 3엔진 공유.
_SUPPORTED_OBJECTIVE_METRICS: Final[frozenset[str]] = frozenset(
    {"sharpe_ratio", "total_return", "max_drawdown"}
)


def build_cell_config(
    base: BacktestConfig | None,
    *,
    overrides: dict[str, Decimal],
) -> BacktestConfig:
    """BacktestConfig override — base 의 기존 input_overrides 보존 + cell key 갱신.

    Sprint 51 BL-222 fix pattern: base 의 sizing 5필드 / init_cash / freq / fees /
    slippage / trading_sessions 모두 cell 마다 보존. dict merge → cell key 덮어쓰기.
    LESSON-063: grid/bayesian/genetic 3-engine 의 _build_cell_config 1:1 통합.
    """
    merged: dict[str, Decimal | int | bool | str] = {}
    if base is not None and base.input_overrides is not None:
        merged.update(base.input_overrides)
    merged.update(overrides)
    if base is None:
        return BacktestConfig(input_overrides=merged)
    return dc_replace(base, input_overrides=merged)


def reject_undeclared_inputs(requested: set[str], declared: set[str]) -> None:
    """pine input 으로 선언되지 않은 var_name 이 있으면 `ValueError` (3엔진 공유 문구)."""
    unknown = requested - declared
    if unknown:
        raise ValueError(
            f"param_space var_names {sorted(unknown)} are not declared as pine input variables. "
            f"Declared inputs: {sorted(declared)}."
        )


def reject_non_ordinal_categorical(var_name: str, values: Sequence[str], *, label: str) -> None:
    """CategoricalField 값이 유한한 숫자가 아니면 `ValueError` (bayesian/genetic 공유 문구).

    `label` = 문구 맨 앞의 엔진 이름. 허용 input_type 은 엔진마다 달라 caller 가 먼저 거른다.
    """
    for value in values:
        try:
            parsed_value = Decimal(value)
        except InvalidOperation, TypeError, ValueError:
            raise ValueError(
                f"{label} CategoricalField (var_name={var_name!r}) values must be "
                f"numeric (ordinal). Got non-numeric {value!r}. "
                f"String-label sweep 미지원 (BL-364)."
            ) from None
        # codex P2: Decimal('NaN'/'Infinity') 은 parse 통과하나 후속 int(...) 런타임
        # 크래시(500). finite 검사로 validation 단계에서 명확히 거부.
        if not parsed_value.is_finite():
            raise ValueError(
                f"{label} CategoricalField (var_name={var_name!r}) values must be "
                f"finite numeric (ordinal). Got {value!r}."
            )


def metric_value_for_objective(
    *,
    objective_metric: str,
    sharpe: Decimal | None,
    total_return: Decimal,
    max_drawdown: Decimal,
) -> Decimal | None:
    """objective_metric 화이트리스트 → 해당 metric 값 (deepen N2 — 3엔진 공유 SSOT).

    degenerate 게이트는 caller 책임 — grid 는 cell.is_degenerate(num_trades==0 or
    sharpe None), bayesian/genetic 은 num_trades==0 으로 의미가 다르며 현행 보존.
    """
    if objective_metric == "sharpe_ratio":
        return sharpe
    if objective_metric == "total_return":
        return total_return
    if objective_metric == "max_drawdown":
        return max_drawdown
    raise OptimizationObjectiveUnsupportedError(objective_metric)


def _objective_from_metrics(metrics: BacktestMetrics, *, objective_metric: str) -> Decimal | None:
    """metrics → raw objective_value. degenerate 면 `None`.

    degenerate 는 둘이다:
    ⑴ **거래 0건** — 잴 것이 없다.
    ⑵ **sharpe convention 이 `unavailable*`** — `sharpe_ratio()` 가 파산·무표본 실행에도
       비-옵셔널 `Decimal("0")` 을 돌려주므로 **값만 보면 파산과 「잔잔했다」가 같다**.
       이것을 안 걸러 두면 `maximize` 에서 **파산 셀(0.0)이 생존-손실 셀(음수)을 이긴다** —
       골든 코퍼스의 `s2_utbot`(0.0 · -298%)이 `s4_hma_curvature`(-7.59 · -67%)를 이겼다.
       회귀 = `tests/optimizer/test_bankrupt_cell_not_ranked_best.py` (2026-08-30).

    ★⑵ 는 **sharpe 목적함수에만** 건다. `total_return`·`max_drawdown` 은 파산 셀에서도
    정직한 실측값이고, 거기까지 버리면 게이트가 과잉이다.

    LESSON-063: bayesian/genetic 1:1 통합 (sharpe_ratio / total_return / max_drawdown).
    """
    if metrics.num_trades == 0:
        return None
    if objective_metric == "sharpe_ratio" and sharpe_is_unavailable(metrics.sharpe_convention):
        return None
    return metric_value_for_objective(
        objective_metric=objective_metric,
        sharpe=metrics.sharpe_ratio,
        total_return=metrics.total_return,
        max_drawdown=metrics.max_drawdown,
    )


def _update_best_so_far(
    current_best: Decimal | None,
    new_value: Decimal | None,
    *,
    direction: str,
) -> Decimal | None:
    """cumulative best_so_far 갱신 (direction 적용). degenerate (None) → 무시."""
    if new_value is None:
        return current_best
    if current_best is None:
        return new_value
    if direction == "maximize":
        return max(current_best, new_value)
    return min(current_best, new_value)


class _HasIdxObjective(Protocol):
    """BayesianIteration / GeneticIndividual 공통 구조 (idx + objective_value).

    frozen dataclass(read-only) 호환 위해 property 선언 (writable attr Protocol 은 미충족).
    """

    @property
    def idx(self) -> int: ...

    @property
    def objective_value(self) -> Decimal | None: ...


def pick_best_index(scored: Sequence[tuple[int, Decimal | None]], *, direction: str) -> int | None:
    """(idx, objective) 쌍 → direction 적용 best idx (deepen N2 — 3엔진 공유 SSOT).

    None objective (degenerate) 제외, 전부 None 이면 None. stable sort 라 동점 시
    앞선 idx 우선 (기존 grid/_common 양쪽 동작과 동일).
    """
    candidates = [(idx, obj) for idx, obj in scored if obj is not None]
    if not candidates:
        return None
    candidates.sort(key=lambda t: t[1], reverse=direction == "maximize")
    return candidates[0][0]


def _pick_best_iteration_idx(
    iterations: Sequence[_HasIdxObjective], *, direction: str
) -> int | None:
    """direction 적용 best iteration idx 반환. 모든 iteration degenerate → None.

    LESSON-063: bayesian/genetic 통합 (iteration 타입만 달랐음 → Protocol 일반화).
    deepen N2: 정렬/선택 로직은 pick_best_index 위임 (grid 와 3-consumer 공유).
    """
    return pick_best_index([(it.idx, it.objective_value) for it in iterations], direction=direction)
