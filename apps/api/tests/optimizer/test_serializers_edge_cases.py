# optimizer serializer 경계값 — 손상된 best_cell_index, 0 과 「없음」 구분, 전건 degenerate 왕복.

from __future__ import annotations

from decimal import Decimal

from src.optimizer.engine import BayesianIteration, BayesianSearchResult
from src.optimizer.serializers import (
    bayesian_search_result_from_jsonb,
    bayesian_search_result_to_jsonb,
    best_metrics_from_jsonb,
)


def _grid_jsonb(best_cell_index: int, cells: list[object] | None = None) -> dict[str, object]:
    return {
        "kind": "grid_search",
        "best_cell_index": best_cell_index,
        "cells": cells
        if cells is not None
        else [
            {"total_return": "0.10", "max_drawdown": "-0.50"},
            {"total_return": "0.99", "max_drawdown": "-0.01"},
        ],
    }


def test_negative_best_cell_index_is_not_the_last_cell() -> None:
    """파이썬 음수 인덱스는 예외 없이 마지막 cell 을 best 라 부른다."""
    assert best_metrics_from_jsonb(_grid_jsonb(-1)) == (None, None)


def test_best_cell_index_equal_to_length_is_none() -> None:
    """off-by-one — 손상 row 하나의 IndexError 가 목록 전체를 깨면 안 된다."""
    assert best_metrics_from_jsonb(_grid_jsonb(2)) == (None, None)


def test_zero_metrics_are_kept_as_zero() -> None:
    """「0」은 측정된 값이다 — falsy 검사로 바꾸면 「없음」으로 사라진다."""
    jsonb = _grid_jsonb(0, [{"total_return": "0", "max_drawdown": "0"}])

    assert best_metrics_from_jsonb(jsonb) == (Decimal("0"), Decimal("0"))


def test_null_best_cell_is_none() -> None:
    """cell 자리가 null 인 손상 row — AttributeError 대신 「없음」이다."""
    assert best_metrics_from_jsonb(_grid_jsonb(0, [None])) == (None, None)


def test_all_degenerate_bayesian_result_round_trips_with_explicit_nulls() -> None:
    """FE 스키마는 best_params 등을 필수 nullable 로 읽는다 — null 대신 키를 빼면 파싱이 깨진다."""
    result = BayesianSearchResult(
        param_names=("ema",),
        iterations=(
            BayesianIteration(
                idx=0,
                params={"ema": Decimal("14")},
                objective_value=None,
                best_so_far=None,
                is_degenerate=True,
                phase="random",
            ),
        ),
        best_params=None,
        best_objective_value=None,
        best_iteration_idx=None,
        best_total_return=None,
        best_max_drawdown=None,
        objective_metric="sharpe_ratio",
        direction="maximize",
        bayesian_acquisition="EI",
        bayesian_n_initial_random=1,
        max_evaluations=1,
        degenerate_count=1,
        total_iterations=1,
    )

    jsonb = bayesian_search_result_to_jsonb(result)

    assert {k: v for k, v in jsonb.items() if k.startswith("best_")} == {
        "best_params": None,
        "best_objective_value": None,
        "best_iteration_idx": None,
        "best_total_return": None,
        "best_max_drawdown": None,
    }
    assert bayesian_search_result_from_jsonb(jsonb) == result
