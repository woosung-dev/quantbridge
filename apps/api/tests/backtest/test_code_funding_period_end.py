"""코드 백테스트의 펀딩 조회 끝을 실제 FundingRateRepository(양 끝 포함) 위에서 검증한다.

`test_code_execution_commits.py` 의 펀딩 대역은 요청 구간을 보지 않는다. 엔진이 반영하지 않는
정산이 조회에 섞이는 문제는 실제 repository 를 지나야만 보인다.
"""

from datetime import timedelta
from decimal import Decimal

import pytest

from src.backtest.models import BacktestStatus
from src.trading.models import ExchangeName, FundingRate
from src.trading.repositories.funding_rate_repository import FundingRateRepository
from tests.backtest.test_code_execution_commits import ExecutionCase
from tests.backtest.test_service import (
    _request,
    _seed_user_and_strategy,
    _service_with_funding,
)

NO_DATA = "펀딩 반영에는 실제 펀딩 데이터가 필요합니다"
INTRABAR = "봉 내부 펀딩 선후를 확정할 수 없습니다"


class HeldToEnd(ExecutionCase):
    """첫 평가 봉에서 매수해 끝까지 보유한다 — 01:00 이후 정산마다 100 x 1 x 0.001 을 낸다."""

    def exchange(self, message):
        if message["type"] == "init":
            return {"ready": 1}
        return {"intent": {"action": "long" if message["bar"]["index"] == 2 else "hold"}}


async def _seed_funding(db_session, timestamps):
    db_session.add_all(
        FundingRate(
            exchange=ExchangeName.bybit,
            symbol="BTC/USDT:USDT",
            funding_rate=Decimal("0.001"),
            funding_timestamp=timestamp,
        )
        for timestamp in timestamps
    )
    await db_session.commit()


async def _run(monkeypatch, db_session, *, short_of_boundary, funding_offsets):
    case = HeldToEnd(monkeypatch, funding=True)
    boundary = case.bt.period_end
    case.bt.period_end = boundary - short_of_boundary
    case.service.funding_repo = FundingRateRepository(db_session)
    await _seed_funding(db_session, [boundary + offset for offset in funding_offsets])
    await case.service.run(case.bt.id)
    return case


BOUNDARY = timedelta(0)
INSIDE = -timedelta(hours=1)
LAST_MINUTE = -timedelta(minutes=1)

ENDS = pytest.mark.parametrize(
    "short_of_boundary",
    [timedelta(0), timedelta(seconds=1), timedelta(minutes=1)],
    ids=["end_on_boundary", "end_one_second_before", "end_on_last_minute"],
)


@pytest.mark.asyncio
@ENDS
@pytest.mark.parametrize("funding_offsets", [[], [BOUNDARY]], ids=["none", "only_at_boundary"])
async def test_settlement_outside_the_evaluated_minutes_is_not_funding_data(
    db_session, monkeypatch, short_of_boundary, funding_offsets
):
    """엔진이 반영할 수 없는 정산만 있으면 펀딩 0 으로 완료하지 않고 데이터 부족으로 실패한다."""
    case = await _run(
        monkeypatch,
        db_session,
        short_of_boundary=short_of_boundary,
        funding_offsets=funding_offsets,
    )

    assert case.bt.status == BacktestStatus.FAILED
    assert case.bt.error == NO_DATA
    case.repo.complete.assert_not_awaited()


@pytest.mark.asyncio
@ENDS
@pytest.mark.parametrize(
    ("funding_offsets", "total"),
    [
        ([INSIDE], "0.1"),
        ([INSIDE, BOUNDARY], "0.1"),
        ([LAST_MINUTE], "0.1"),
        ([INSIDE, LAST_MINUTE, BOUNDARY], "0.2"),
    ],
    ids=["inside", "inside_and_boundary", "last_minute", "all"],
)
async def test_settlements_on_evaluated_minutes_are_charged(
    db_session, monkeypatch, short_of_boundary, funding_offsets, total
):
    """마지막 실행 1분봉의 정산은 period_end 가 그 시각이어도 반영한다."""
    case = await _run(
        monkeypatch,
        db_session,
        short_of_boundary=short_of_boundary,
        funding_offsets=funding_offsets,
    )

    assert case.bt.status == BacktestStatus.COMPLETED
    metrics = case.repo.complete.call_args.kwargs["metrics"]
    assert Decimal(metrics["total_funding"]) == Decimal(total)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "short_of_boundary",
    [timedelta(0), timedelta(seconds=1)],
    ids=["end_on_boundary", "end_one_second_before"],
)
async def test_settlement_inside_the_last_minute_is_still_rejected(
    db_session, monkeypatch, short_of_boundary
):
    """마지막 1분봉 내부의 정산은 조용히 버리지 않고 엔진의 봉 내부 검사까지 보낸다."""
    case = await _run(
        monkeypatch,
        db_session,
        short_of_boundary=short_of_boundary,
        funding_offsets=[INSIDE, -timedelta(seconds=30)],
    )

    assert case.bt.status == BacktestStatus.FAILED
    assert INTRABAR in case.bt.error


@pytest.mark.asyncio
async def test_settlement_after_period_end_inside_the_last_minute_is_not_read(
    db_session, monkeypatch
):
    """종료가 마지막 1분봉의 시각이면 그 뒤 60초 안의 정산은 읽지 않으므로 완료를 막지 않는다."""
    case = await _run(
        monkeypatch,
        db_session,
        short_of_boundary=timedelta(minutes=1),
        funding_offsets=[INSIDE, -timedelta(seconds=30)],
    )

    assert case.bt.status == BacktestStatus.COMPLETED
    metrics = case.repo.complete.call_args.kwargs["metrics"]
    assert Decimal(metrics["total_funding"]) == Decimal("0.1")


@pytest.mark.asyncio
async def test_pine_backtest_still_reads_the_settlement_at_period_end(
    db_session, tmp_path, monkeypatch
):
    """Pine 경로는 양 끝 포함이라 period_end 정산을 그대로 엔진에 넘긴다."""
    from src.backtest import service as service_mod

    captured = {}
    real_run = service_mod.run_backtest

    def spy(*args, **kwargs):
        captured.update(kwargs)
        return real_run(*args, **kwargs)

    monkeypatch.setattr(service_mod, "run_backtest", spy)
    service = _service_with_funding(db_session, tmp_path, FundingRateRepository(db_session))
    user, strategy = await _seed_user_and_strategy(db_session)
    request = _request(strategy.id)
    await _seed_funding(db_session, [request.period_end])
    created = await service.submit(request, user_id=user.id)

    await service.run(created.backtest_id)

    assert list(captured["funding_rates"].index) == [request.period_end]
    detail = await service.get(created.backtest_id, user_id=user.id)
    assert detail.status == BacktestStatus.COMPLETED
