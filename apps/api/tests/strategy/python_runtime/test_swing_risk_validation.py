"""고정 R 계획과 청산 이벤트가 잘못된 입력을 거부하는 경계 계약."""

from __future__ import annotations

from decimal import Decimal

import pytest

from src.strategy.python_runtime.swing_risk import (
    Direction,
    RiskEvent,
    RiskPlan,
    apply_event,
    create_plan,
    initial_state,
)

D = Decimal


def _plan(*, direction: Direction = "long", low: str = "90", high: str = "110") -> RiskPlan:
    return create_plan(
        entry_price=D("100"),
        qty=D("1"),
        direction=direction,
        previous_bars=[{"low": D(low), "high": D(high)}] * 2,
        generation=1,
    )


def test_long_plan_with_negative_stop_is_rejected() -> None:
    """손실폭 95 에 버퍼 10% 를 더하면 SL 이 -4.5 라 거래소에 걸 수 없다."""
    with pytest.raises(ValueError, match=r"^SL 는 유한한 양수"):
        _plan(low="5")


def test_short_plan_with_negative_trailing_activation_is_rejected() -> None:
    """SL 155 와 반익절 17.5 는 양수지만 2R 활성가가 -10 이라 영영 도달할 수 없다."""
    with pytest.raises(ValueError, match=r"^트레일링 활성가 는 유한한 양수"):
        _plan(direction="short", high="150")


def test_previous_bar_with_low_above_high_is_rejected() -> None:
    """뒤집힌 봉을 받으면 스윙 극값이 반대쪽 가격에서 나온다."""
    with pytest.raises(ValueError, match="저가가 고가보다"):
        _plan(low="110", high="90")


def test_partial_tp_other_than_half_is_rejected() -> None:
    """첫 반익절이라도 수량이 계획의 절반이 아니면 체결로 인정하지 않는다."""
    state = initial_state(_plan())

    with pytest.raises(ValueError, match="절반"):
        apply_event(state, RiskEvent(1, "partial_tp", D("116.5"), D("0.4")))


def test_stop_loss_below_remaining_quantity_is_rejected_without_state_change() -> None:
    """부분 손절을 받아 주면 보호 없는 잔량이 남는다."""
    state = initial_state(_plan())

    with pytest.raises(ValueError, match="잔량 전체"):
        apply_event(state, RiskEvent(1, "stop_loss", D("89"), D("0.5")))

    assert state == initial_state(_plan())
    assert state.remaining_qty == D("1")
