# 백테스트 생성 요청이 짝이 안 맞는 입력과 경계값을 거부하는지 검증한다.
from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from uuid import uuid4

import pytest
from pydantic import ValidationError

from src.backtest.schemas import CreateBacktestRequest


def _make_request(**overrides: object) -> CreateBacktestRequest:
    """유효한 기본 요청. 검증할 필드만 overrides 로 바꾼다."""
    base: dict[str, object] = {
        "strategy_id": uuid4(),
        "symbol": "BTC/USDT",
        "timeframe": "1h",
        "period_start": datetime(2024, 1, 1, tzinfo=UTC),
        "period_end": datetime(2024, 1, 7, tzinfo=UTC),
        "initial_capital": Decimal("10000"),
    }
    base.update(overrides)
    return CreateBacktestRequest.model_validate(base)


@pytest.mark.parametrize(
    "half",
    [
        {"default_qty_type": "strategy.percent_of_equity"},
        {"default_qty_value": Decimal("10")},
    ],
    ids=["type_only", "value_only"],
)
def test_default_qty_half_pair_is_rejected(half: dict[str, object]) -> None:
    """수량 방식과 값 중 하나만 오면 조용히 기본 수량으로 돌지 않고 거부한다."""
    with pytest.raises(ValidationError) as excinfo:
        _make_request(**half)

    errors = excinfo.value.errors()
    assert len(errors) == 1
    assert "함께 명시" in errors[0]["msg"]


def test_period_end_equal_to_start_is_rejected() -> None:
    """길이 0 인 기간은 거부한다. 역전만 막으면 봉 0개짜리 실행이 통과한다."""
    same = datetime(2024, 1, 1, tzinfo=UTC)

    with pytest.raises(ValidationError) as excinfo:
        _make_request(period_start=same, period_end=same)

    errors = excinfo.value.errors()
    assert len(errors) == 1
    assert "period_end must be after period_start" in errors[0]["msg"]


def test_naive_period_start_is_rejected() -> None:
    """시간대 없는 시작 시각은 UTC 로 추측하지 않고 거부한다."""
    with pytest.raises(ValidationError) as excinfo:
        _make_request(period_start="2024-01-01T00:00:00")

    errors = excinfo.value.errors()
    assert [(e["loc"], e["type"]) for e in errors] == [(("period_start",), "timezone_aware")]


@pytest.mark.parametrize("capital", [Decimal("0"), Decimal("-1")])
def test_non_positive_initial_capital_is_rejected(capital: Decimal) -> None:
    """초기 자본은 수익률의 분모라 0 과 음수를 받지 않는다."""
    with pytest.raises(ValidationError) as excinfo:
        _make_request(initial_capital=capital)

    errors = excinfo.value.errors()
    assert [(e["loc"], e["type"]) for e in errors] == [(("initial_capital",), "greater_than")]
