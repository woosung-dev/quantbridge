# stress_test 요청 스키마 계약 — 비용 grid 검증, WFO 최적화 방식별 schema_version, best_params 유한성.

from __future__ import annotations

from decimal import Decimal

import pytest
from pydantic import ValidationError

from src.optimizer.schemas import BayesianHyperparamsField, OptimizationKindOut
from src.stress_test.schemas import CostAssumptionParams, WalkForwardParams


def _wfo_params(
    kind: str, schema_version: int, parameters: dict[str, dict[str, object]]
) -> dict[str, object]:
    return {
        "train_bars": 100,
        "test_bars": 50,
        "optimizer_kind": kind,
        "optimizer_param_space": {
            "schema_version": schema_version,
            "objective_metric": "sharpe_ratio",
            "direction": "maximize",
            "max_evaluations": 9,
            "parameters": parameters,
        },
    }


def test_cost_grid_rejects_pine_input_key() -> None:
    """비용 가정 grid 는 fees·slippage 전용이다 — pine 입력은 Param Stability 가 받는다."""
    with pytest.raises(ValidationError, match="param_grid keys must be subset of"):
        CostAssumptionParams.model_validate(
            {"param_grid": {"fees": ["0.001"], "emaPeriod": ["10"]}}
        )


def test_cost_grid_limits_total_cells_not_axis_length() -> None:
    """상한은 축 길이가 아니라 곱이다 — 4x3 은 막고 9x1 은 받는다."""
    slippage = ["0.0001", "0.0002", "0.0003"]
    with pytest.raises(ValidationError, match="grid size 12 exceeds 9 cells"):
        CostAssumptionParams.model_validate(
            {"param_grid": {"fees": ["0.001", "0.002", "0.003", "0.004"], "slippage": slippage}}
        )

    nine_fees = [f"0.00{i}" for i in range(1, 10)]
    accepted = CostAssumptionParams.model_validate(
        {"param_grid": {"fees": nine_fees, "slippage": ["0.0001"]}}
    )
    assert accepted.param_grid == {
        "fees": [Decimal(v) for v in nine_fees],
        "slippage": [Decimal("0.0001")],
    }


def test_cost_grid_rejects_empty_axis() -> None:
    """빈 축은 cell 수가 0 이라 상한 검사를 통과한다 — 별도로 막아야 한다."""
    with pytest.raises(ValidationError, match="param_grid values must not be empty"):
        CostAssumptionParams.model_validate({"param_grid": {"fees": [], "slippage": ["0.0001"]}})


def test_genetic_wfo_rejects_schema_version_1() -> None:
    """worker 에서 실패하기 전에 제출 시점에 막는다 — bayesian 쪽만 검증돼 있었다."""
    params = _wfo_params(
        "genetic", 1, {"emaPeriod": {"kind": "integer", "min": 5, "max": 10, "step": 5}}
    )

    with pytest.raises(ValidationError, match="optimizer_kind=genetic requires"):
        WalkForwardParams.model_validate(params)


def test_bayesian_wfo_accepts_schema_version_2() -> None:
    """거부 케이스의 짝 — 유효한 조합까지 막으면 bayesian WFO 를 제출할 길이 없다."""
    params = WalkForwardParams.model_validate(
        _wfo_params("bayesian", 2, {"emaPeriod": {"kind": "bayesian", "min": "5", "max": "30"}})
    )

    assert params.optimizer_kind is OptimizationKindOut.BAYESIAN
    assert params.optimizer_param_space is not None
    assert params.optimizer_param_space.schema_version == 2
    assert params.optimizer_param_space.parameters == {
        "emaPeriod": BayesianHyperparamsField(min=Decimal("5"), max=Decimal("30"))
    }


def test_wfo_best_params_rejects_nan() -> None:
    """Decimal 은 "NaN" 문자열도 값으로 읽는다 — 유한성 검사가 빠지면 worker 까지 간다."""
    with pytest.raises(ValidationError) as exc_info:
        WalkForwardParams.model_validate(
            {"train_bars": 100, "test_bars": 50, "best_params": {"emaPeriod": "NaN"}}
        )

    errors = exc_info.value.errors()
    assert [(e["type"], e["loc"]) for e in errors] == [
        ("finite_number", ("best_params", "emaPeriod"))
    ]
