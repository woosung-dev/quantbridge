"""코드 백테스트의 종료 미포함 구간을 실제 TimescaleProvider(양 끝 포함) 위에서 검증한다.

`test_product_execution.py` 는 provider 를 종료 미포함 인덱스로 목 처리한다. 실제 provider 는
`period_end` 봉이 닫혀 있으면 그 봉까지 돌려주므로, 그 어긋남은 여기서만 보인다.
"""

from datetime import timedelta
from unittest.mock import AsyncMock, Mock

import pandas as pd
import pytest

from src.market_data.providers.ccxt import CCXTProvider
from src.market_data.providers.timescale import TimescaleProvider
from src.market_data.repository import OHLCVRepository
from src.strategy.product_execution import CodeBacktestExecution
from src.strategy.python_runtime.protocol import PythonRuntimeError
from tests.strategy.code_runtime.test_backtest import Tape
from tests.strategy.test_product_execution import config, inputs


def _rows(index: pd.DatetimeIndex, timeframe: str) -> list[dict[str, object]]:
    # 저장 키는 상품 표기다(BL-535). 부모봉과 1분봉 집계가 같도록 값은 고정한다.
    return [
        {
            "time": ts.to_pydatetime(),
            "symbol": "BTC/USDT:USDT",
            "timeframe": timeframe,
            "exchange": "bybit",
            "open": 100,
            "high": 101,
            "low": 99,
            "close": 100,
            "volume": 1,
        }
        for ts in index
    ]


async def _provider(db_session, boundary, parent, child, *, closed_end: set[str]):
    """평가 구간을 캐시에 심는다. closed_end 에 든 주기는 평가 구간 다음 봉(boundary)까지 닫힌 상태다."""
    end = pd.DatetimeIndex([boundary])
    repo = OHLCVRepository(db_session)
    for timeframe, index in (("1h", parent.index), ("1m", child.index)):
        if timeframe in closed_end:
            index = index.append(end)
        await repo.insert_bulk(_rows(index, timeframe))
    await repo.commit()
    ccxt = AsyncMock(spec=CCXTProvider)
    ccxt.fetch_ohlcv.return_value = []  # 닫히지 않은 봉은 거래소 조회에서 빠진다
    return TimescaleProvider(repo, ccxt, exchange_name="bybit"), ccxt


async def test_timescale_provider_returns_the_closed_period_end_bar(db_session):
    backtest, _, parent, child = inputs()
    provider, ccxt = await _provider(
        db_session, backtest.period_end, parent, child, closed_end={"1h"}
    )

    frame = await provider.get_ohlcv(
        backtest.symbol, "1h", parent.index[0].to_pydatetime(), backtest.period_end
    )

    assert list(frame.index.difference(parent.index)) == [pd.Timestamp(backtest.period_end)]
    assert parent.index.difference(frame.index).empty
    ccxt.fetch_ohlcv.assert_not_called()


@pytest.mark.parametrize(
    "short_of_boundary",
    [pd.Timedelta(0), pd.Timedelta(seconds=1), pd.Timedelta(minutes=1)],
    ids=["end_on_boundary", "end_one_second_before", "end_on_last_minute"],
)
@pytest.mark.parametrize(
    "closed_end",
    [{"1h", "1m"}, {"1m"}, set()],
    ids=["closed_parent_and_minute", "closed_minute_only", "unclosed"],
)
async def test_code_backtest_evaluates_exactly_the_bars_before_period_end(
    db_session, monkeypatch, closed_end, short_of_boundary
):
    """종료가 봉 경계든 그 직전 1분 안이든 평가 구간은 같은 봉들이다."""
    backtest, version, parent, child = inputs()
    boundary = backtest.period_end
    backtest.period_end = boundary - short_of_boundary.to_pytimedelta()
    provider, ccxt = await _provider(db_session, boundary, parent, child, closed_end=closed_end)
    tape = Tape({})
    monkeypatch.setattr(
        "src.strategy.code_runtime.session.create_code_transport", Mock(return_value=tape)
    )

    execution = await CodeBacktestExecution.prepare(backtest, version, provider=provider)
    result = await execution.run(config(), funding_rates=None)

    assert execution.signal_ohlcv.index.equals(parent.index)
    assert result.equity_curve.index.equals(child.index)
    assert len(tape.messages) == 1 + len(parent)
    assert tape.closed
    if closed_end:
        ccxt.fetch_ohlcv.assert_not_called()


async def test_code_backtest_does_not_read_minutes_past_a_mid_bar_period_end(
    db_session, monkeypatch
):
    """종료가 봉 중간이면 마지막 봉의 나머지 1분봉을 넘겨 읽지 않고 기존처럼 실패한다."""
    backtest, version, parent, child = inputs()
    boundary = backtest.period_end
    backtest.period_end = boundary - timedelta(minutes=30)
    provider, _ = await _provider(db_session, boundary, parent, child, closed_end={"1h", "1m"})
    transport = Mock(side_effect=AssertionError("실행기까지 가면 안 된다"))
    monkeypatch.setattr("src.strategy.code_runtime.session.create_code_transport", transport)

    execution = await CodeBacktestExecution.prepare(backtest, version, provider=provider)
    with pytest.raises(PythonRuntimeError, match="실행 1분봉"):
        await execution.run(config(), funding_rates=None)

    transport.assert_not_called()
