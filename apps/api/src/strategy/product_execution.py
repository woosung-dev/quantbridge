"""제품 코드 전략의 두 단계 입력 준비와 격리 실행을 소유한다."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Self

import pandas as pd

from src.backtest.config_mapper import timeframe_to_freq
from src.strategy.code_contract import read_code_version
from src.strategy.code_runtime.backtest import run_code_backtest
from src.strategy.exceptions import CodeStrategyPolicyError

if TYPE_CHECKING:
    from datetime import datetime

    from src.backtest.engine.types import BacktestConfig, BacktestResult
    from src.backtest.models import Backtest
    from src.market_data.providers import OHLCVProvider
    from src.strategy.models import StrategyVersion


def expected_parent_bars(backtest: Backtest, *, warmup_bars: int = 0) -> pd.DatetimeIndex:
    """평가 구간(period_start 포함·period_end 제외)의 부모 봉. 마지막 원소가 마지막 평가 봉이다."""
    width = pd.Timedelta(timeframe_to_freq(backtest.timeframe))
    return pd.date_range(
        backtest.period_start - warmup_bars * width,
        backtest.period_end,
        freq=width,
        inclusive="left",
    )


class CodeBacktestExecution:
    """prepare 성공 후 사용한다. 상태 전이와 commit은 caller가 소유한다."""

    def __init__(
        self,
        backtest: Backtest,
        version: StrategyVersion,
        provider: OHLCVProvider,
        signal_ohlcv: pd.DataFrame,
    ) -> None:
        self._backtest = backtest
        self._version = version
        self._provider = provider
        self._signal_ohlcv = signal_ohlcv

    @classmethod
    async def prepare(
        cls,
        backtest: Backtest,
        version: StrategyVersion,
        *,
        provider: OHLCVProvider,
    ) -> Self:
        """QUEUED에서 부모 봉을 준비하고 조회 전·후의 버전 검증을 유지한다."""
        width = pd.Timedelta(timeframe_to_freq(backtest.timeframe))
        warmup = read_code_version(version).warmup_bars
        expected = expected_parent_bars(backtest, warmup_bars=warmup)
        signal_ohlcv = await provider.get_ohlcv(
            backtest.symbol,
            backtest.timeframe,
            backtest.period_start - warmup * width.to_pytimedelta(),
            # provider 는 양 끝 포함으로 돌려준다. 평가 구간은 period_end 미포함이라
            # 마지막 평가 봉까지만 요청한다 — period_end 봉이 닫혀 있으면 그 봉이 딸려 온다.
            expected[-1].to_pydatetime(),
        )
        read_code_version(version)  # 조회하는 동안 바뀐 버전을 거부한다
        if not signal_ohlcv.index.equals(expected):
            raise CodeStrategyPolicyError("워밍업과 평가 봉의 연속된 전체 범위가 필요합니다")
        return cls(backtest, version, provider, signal_ohlcv)

    @property
    def signal_ohlcv(self) -> pd.DataFrame:
        return self._signal_ohlcv

    @property
    def _evaluation_close(self) -> pd.Timestamp:
        """마지막 부모 봉이 닫히는 시각. 엔진은 이 시각 직전까지만 재생한다."""
        width = pd.Timedelta(timeframe_to_freq(self._backtest.timeframe))
        close: pd.Timestamp = self._signal_ohlcv.index[-1] + width
        return close

    @property
    def funding_end(self) -> datetime:
        """펀딩 조회의 끝(포함). 마지막 봉이 닫힌 뒤의 정산은 엔진이 반영하지 않아 읽지 않는다.

        마지막 1분봉의 시가가 아니라 그 봉이 닫히기 직전(DB 시각 해상도 1µs)까지 읽는다.
        `period_end` 까지의 봉 내부 정산은 버리지 않고 엔진의 봉 내부 검사가 거부해야 한다.
        `period_end` 가 더 이르면 거기서 끊는다. 그 뒤 60초 안의 정산은 읽지 않는다.
        """
        last = self._evaluation_close - pd.Timedelta(microseconds=1)
        return min(self._backtest.period_end, last.to_pydatetime())

    async def run(
        self, config: BacktestConfig, *, funding_rates: pd.Series | None
    ) -> BacktestResult:
        """caller의 RUNNING 전환·취소 확인 뒤에 버전과 실행 입력을 다시 검증한다."""
        snapshot = read_code_version(self._version, strategy_id=self._backtest.strategy_id)
        if (self._backtest.config or {}).get("execution_hash") != snapshot.execution_hash:
            raise CodeStrategyPolicyError()
        last_minute = self._evaluation_close - pd.Timedelta(minutes=1)
        execution_ohlcv = await self._provider.get_ohlcv(
            self._backtest.symbol,
            "1m",
            self._backtest.period_start,
            # prepare 와 같은 이유로 마지막 부모 봉의 마지막 1분봉까지만 요청한다.
            # period_end 가 그보다 이르면 넘겨 읽지 않는다 — 그 구간은 1분봉 검사가 거부한다.
            min(self._backtest.period_end, last_minute.to_pydatetime()),
        )
        return await asyncio.to_thread(
            run_code_backtest,
            snapshot.source_code,
            snapshot.language,
            self._signal_ohlcv,
            config,
            funding_rates=funding_rates,
            params=snapshot.params,
            warmup_bars=snapshot.warmup_bars,
            execution_ohlcv=execution_ohlcv,
            research_policy=snapshot.research_execution,
        )
