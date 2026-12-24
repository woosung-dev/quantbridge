# 진입·청산 체결 위상별로 보유 봉과 봉 시가 보유 여부를 판정하는 경계 테스트.
from __future__ import annotations

from src.backtest.engine.holding_period import HoldingPeriod


def test_holds_at_around_intrabar_unknown_exit() -> None:
    """봉 내부 청산은 그 봉의 보유 여부를 모른다(None). 앞뒤 봉은 확정이다."""
    period = HoldingPeriod(2, 5, "bar_open", "intrabar_unknown")

    assert period.holds_at(4) is True
    assert period.holds_at(5) is None
    assert period.holds_at(6) is False


def test_full_bars_excludes_intrabar_unknown_exit_bar() -> None:
    """청산 봉은 부분 보유라 빠지고, 마지막 봉 번호가 커도 늘어나지 않는다."""
    period = HoldingPeriod(2, 5, "bar_open", "intrabar_unknown")

    assert list(period.full_bars(9)) == [2, 3, 4]


def test_same_bar_open_to_close_is_fully_held() -> None:
    """같은 봉 시가 진입·종가 청산은 그 봉 하나를 전부 보유한 것이다."""
    period = HoldingPeriod(3, 3, "bar_open", "bar_close")

    assert list(period.full_bars(9)) == [3]
    assert period.holds_at(3) is True


def test_same_bar_open_to_open_is_never_held() -> None:
    """같은 봉 시가에 들어가 시가에 나오면 보유 시간이 없다."""
    period = HoldingPeriod(3, 3, "bar_open", "bar_open")

    assert list(period.full_bars(9)) == []
    assert period.holds_at(3) is False


def test_close_entry_on_last_bar_has_no_full_bar() -> None:
    """마지막 봉 종가에 진입한 미청산 포지션은 온전히 보유한 봉이 아직 없다."""
    period = HoldingPeriod(5, None, "bar_close", "bar_close")

    assert list(period.full_bars(5)) == []
