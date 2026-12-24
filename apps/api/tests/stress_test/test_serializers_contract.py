# stress_test serializer 계약 — Monte Carlo 표기 보존, 대표 지표 파생, fold 시각 UTC, 곡선 Decimal 변환.

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta, timezone
from decimal import Decimal

import pytest

from src.stress_test.engine import MonteCarloResult, WalkForwardFold, WalkForwardResult
from src.stress_test.models import StressTestKind, StressTestStatus
from src.stress_test.schemas import MonteCarloResultOut
from src.stress_test.serializers import (
    equity_curve_values,
    headline_metric_from,
    mc_result_from_jsonb,
    mc_result_to_jsonb,
    wf_result_from_jsonb,
    wf_result_to_jsonb,
)


def _mc_result() -> MonteCarloResult:
    return MonteCarloResult(
        samples=1000,
        ci_lower_95=Decimal("9500.10"),
        ci_upper_95=Decimal("12000.5"),
        median_final_equity=Decimal("10400"),
        max_drawdown_mean=Decimal("-0.250"),
        max_drawdown_p95=Decimal("-0.4"),
        equity_percentiles={"5": [Decimal("10000"), Decimal("-250.5")]},
    )


def test_monte_carlo_decimals_keep_exact_strings_through_api_path() -> None:
    """Decimal 비교는 끝자리 0 이 사라져도 같다고 본다 — 단계마다 문자열로 잰다."""
    jsonb = mc_result_to_jsonb(_mc_result())
    assert jsonb["ci_lower_95"] == "9500.10"
    assert jsonb["max_drawdown_mean"] == "-0.250"

    restored = mc_result_from_jsonb(jsonb)
    assert str(restored["ci_lower_95"]) == "9500.10"
    assert str(restored["max_drawdown_mean"]) == "-0.250"

    body = json.loads(MonteCarloResultOut.model_validate(restored).model_dump_json())
    assert body["ci_lower_95"] == "9500.10"
    assert body["max_drawdown_mean"] == "-0.250"


def test_monte_carlo_percentiles_keep_series_order_and_sign() -> None:
    """시계열이라 순서가 곧 시간축이다 — 정렬되거나 음수 부호를 잃으면 fan chart 가 거짓이 된다."""
    jsonb = mc_result_to_jsonb(_mc_result())
    assert jsonb["equity_percentiles"] == {"5": ["10000", "-250.5"]}

    restored = mc_result_from_jsonb(jsonb)
    assert restored["equity_percentiles"] == {"5": [Decimal("10000"), Decimal("-250.5")]}

    body = json.loads(MonteCarloResultOut.model_validate(restored).model_dump_json())
    assert body["equity_percentiles"] == {"5": ["10000", "-250.5"]}


@pytest.mark.parametrize(
    ("sharpes", "worst"),
    [
        pytest.param(("10.5", "9.1"), "9.1", id="two_digits_vs_one"),
        pytest.param(("-0.5", "-1.5"), "-1.5", id="both_negative"),
    ],
)
def test_worst_sharpe_is_numeric_minimum(sharpes: tuple[str, str], worst: str) -> None:
    """저장값이 문자열이라 사전순 비교로 바뀌면 두 경우 모두 반대 cell 을 고른다."""
    hm = headline_metric_from(
        StressTestKind.PARAM_STABILITY,
        StressTestStatus.COMPLETED,
        {"cells": [{"sharpe": s, "is_degenerate": False} for s in sharpes]},
    )

    assert hm is not None
    assert hm.key == "worst_cell_sharpe"
    assert hm.value == worst


def test_zero_drawdown_headline_is_zero_not_missing() -> None:
    """낙폭 0 은 측정된 결과다 — 「없음」으로 접으면 화면이 빈칸이 된다."""
    hm = headline_metric_from(
        StressTestKind.MONTE_CARLO, StressTestStatus.COMPLETED, {"max_drawdown_p95": "0"}
    )

    assert hm is not None
    assert hm.key == "max_drawdown_p95"
    assert hm.value == "0"


def test_completed_result_without_metric_key_has_no_headline() -> None:
    """키가 없는 row 에서 문자열 "None" 이나 KeyError 가 나오면 안 된다."""
    monte_carlo = headline_metric_from(
        StressTestKind.MONTE_CARLO, StressTestStatus.COMPLETED, {"samples": 1000}
    )
    walk_forward = headline_metric_from(
        StressTestKind.WALK_FORWARD, StressTestStatus.COMPLETED, {"folds": []}
    )

    assert monte_carlo is None
    assert walk_forward is None


def test_fold_start_in_kst_is_stored_as_utc() -> None:
    """오프셋을 버리고 Z 만 붙이면 fold 경계가 9시간 밀린다."""
    kst = timezone(timedelta(hours=9))
    fold = WalkForwardFold(
        fold_index=0,
        train_start=datetime(2024, 1, 1, 9, 0, tzinfo=kst),
        train_end=datetime(2024, 1, 2, tzinfo=UTC),
        test_start=datetime(2024, 1, 2, tzinfo=UTC),
        test_end=datetime(2024, 1, 3, tzinfo=UTC),
        in_sample_return=Decimal("0.1"),
        out_of_sample_return=Decimal("0.05"),
        oos_sharpe=None,
        num_trades_oos=1,
    )
    result = WalkForwardResult(
        folds=[fold],
        aggregate_oos_return=Decimal("0.05"),
        degradation_ratio=Decimal("2"),
        valid_positive_regime=True,
        total_possible_folds=1,
        was_truncated=False,
    )

    jsonb = wf_result_to_jsonb(result)
    assert jsonb["folds"][0]["train_start"] == "2024-01-01T00:00:00Z"

    restored = wf_result_from_jsonb(jsonb)["folds"][0]["train_start"]
    assert restored == datetime(2024, 1, 1, 0, 0, tzinfo=UTC)
    assert restored.utcoffset() == timedelta(0)


def test_equity_curve_json_number_avoids_binary_expansion() -> None:
    """Decimal(float) 는 2진 오차를 그대로 펼친다 — str 을 거쳐야 원래 숫자가 남는다."""
    assert equity_curve_values([["2024-01-01T00:00:00Z", 10000.1]]) == [Decimal("10000.1")]
