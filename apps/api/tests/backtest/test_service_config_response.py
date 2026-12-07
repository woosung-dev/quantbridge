"""Sprint 31 BL-156: BacktestDetail.config 5 가정 응답 활성화 검증.

PRD `backtests.config` JSONB 5 가정 — leverage / fees / slippage /
include_funding (initial_capital 은 detail 최상위). FE AssumptionsCard 가
default 표시 (Sprint 30-α graceful degrade) → BE 응답 graceful upgrade
완성.

현재 Backtest 모델엔 config 컬럼이 없으므로 engine BacktestConfig default
값을 응답에 노출 (Sprint 32+ 모델 확장 hook).

DB 의존 없는 pure unit test — `_to_detail()` 은 Backtest dataclass 만
입력으로 받는 순수 함수.
"""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from unittest.mock import MagicMock
from uuid import uuid4

from src.backtest.engine.types import BacktestConfig as EngineBacktestConfig
from src.backtest.models import Backtest, BacktestStatus
from src.backtest.schemas import BacktestConfigOut
from src.backtest.service import BacktestService


def _make_service() -> BacktestService:
    """DB 의존 없는 BacktestService — mock repo / strategy_repo / provider / dispatcher."""
    return BacktestService(
        repo=MagicMock(),
        strategy_repo=MagicMock(),
        ohlcv_provider=MagicMock(),
        dispatcher=MagicMock(),
    )


def _make_completed_bt() -> Backtest:
    """COMPLETED 상태 minimal Backtest fixture — _to_detail 입력용."""
    return Backtest(
        id=uuid4(),
        user_id=uuid4(),
        strategy_id=uuid4(),
        symbol="BTCUSDT",
        timeframe="1h",
        period_start=datetime(2024, 1, 1, tzinfo=UTC),
        period_end=datetime(2024, 2, 1, tzinfo=UTC),
        initial_capital=Decimal("10000"),
        status=BacktestStatus.COMPLETED,
        metrics={
            "total_return": "0.15",
            "sharpe_ratio": "1.2",
            "max_drawdown": "-0.08",
            "win_rate": "0.55",
            "num_trades": 20,
        },
        equity_curve=None,
        created_at=datetime.now(UTC),
        completed_at=datetime.now(UTC),
    )


# --- Test 1: config 5 가정 응답 포함 ---------------------------------------


def test_to_detail_includes_config_5_fields() -> None:
    """BacktestDetail 응답에 config 5 가정 (leverage/fees/slippage/include_funding) 노출."""
    service = _make_service()
    bt = _make_completed_bt()
    detail = service._to_detail(bt)

    # config 필드 존재 + 모든 4 필드 채워짐 (initial_capital 은 detail 최상위)
    assert detail.config is not None
    assert isinstance(detail.config, BacktestConfigOut)
    # initial_capital 은 BacktestDetail 최상위 필드 — separate
    assert detail.initial_capital == Decimal("10000")


# --- Test 2: default 값 정합 (engine BacktestConfig 기본값과 일치) -------


def test_to_detail_config_defaults_match_engine_defaults() -> None:
    """현재 Backtest 모델엔 config 컬럼 없음 → engine default 노출."""
    service = _make_service()
    bt = _make_completed_bt()
    detail = service._to_detail(bt)

    assert detail.config is not None
    default_cfg = EngineBacktestConfig()

    # leverage default = 1.0 (현물 가정)
    assert detail.config.leverage == default_cfg.leverage == 1.0
    # fees default = 0.00055 (0.055% — BL-603 라이브 원장 실측)
    assert detail.config.fees == default_cfg.fees == 0.00055
    # slippage default = 0.00014 (0.014% — BL-603 진입가 잔차 중앙)
    assert detail.config.slippage == default_cfg.slippage == 0.00014
    # include_funding default = False
    assert detail.config.include_funding == default_cfg.include_funding is False


# --- Test 3: config 응답 직렬화 정합 (FE BacktestConfigSchema 정합) -----


def test_to_detail_config_serialization_matches_fe_schema() -> None:
    """FE BacktestConfigSchema의 비용·실행 정책 응답 키와 기본값 정합."""
    service = _make_service()
    bt = _make_completed_bt()
    detail = service._to_detail(bt)

    assert detail.config is not None
    dumped = detail.config.model_dump()
    assert set(dumped.keys()) == {
        "leverage",
        "fees",
        "maker_fee",
        "slippage",
        "include_funding",
        "fill_timing",
        "execution_policy",
        "research_execution",
        "default_qty_type",
        "default_qty_value",
        "sizing",
    }
    # 타입 정합 — number / boolean
    assert isinstance(dumped["leverage"], float)
    assert isinstance(dumped["fees"], float)
    assert dumped["maker_fee"] is None
    assert dumped["research_execution"] is None
    assert isinstance(dumped["slippage"], float)
    assert isinstance(dumped["include_funding"], bool)


# --- Test 4: non-COMPLETED 상태에도 config 응답 (FE는 항상 표시) -------


def test_to_detail_config_present_for_queued_status() -> None:
    """QUEUED / RUNNING 상태도 config 노출 (가정 박스는 진행 중에도 표시)."""
    service = _make_service()
    bt = _make_completed_bt()
    bt.status = BacktestStatus.QUEUED
    bt.metrics = None
    bt.equity_curve = None
    detail = service._to_detail(bt)
    # metrics 는 None 이지만 config 는 채워짐
    assert detail.metrics is None
    assert detail.config is not None
    assert detail.config.leverage == 1.0


def test_code_result_policy_and_sizing_survive_response_roundtrip() -> None:
    """엔진 식별자가 응답 정책을 정하며 저장 수량은 재실행까지 보존한다."""
    from src.backtest.schemas import BacktestDetail

    bt = _make_completed_bt()
    bt.engine_version = "code_v1"
    # config에 정책 키가 없어도 코드 실행을 레거시로 오인하지 않는다.
    bt.config = {
        "default_qty_type": "strategy.percent_of_equity",
        "default_qty_value": 17.0,
        "fill_timing": "next_bar_open",
    }
    detail = _make_service()._to_detail(bt)
    restored = BacktestDetail.model_validate_json(detail.model_dump_json())
    assert restored.config is not None
    assert restored.config.execution_policy == "code_v1"
    assert restored.config.default_qty_type == "strategy.percent_of_equity"
    assert restored.config.default_qty_value == 17.0
    assert restored.config.fill_timing == "next_bar_open"


def test_legacy_result_does_not_invent_code_policy() -> None:
    bt = _make_completed_bt()
    bt.config = {"default_qty_type": "strategy.fixed", "default_qty_value": 0.0}
    detail = _make_service()._to_detail(bt)
    assert detail.config is not None
    assert detail.config.execution_policy is None
    assert detail.config.default_qty_type is None
    assert detail.config.default_qty_value is None


# --- [BL-887] 사이징 출처 — 가정 표 「주문 크기」 행의 데이터 -----------------


def test_pine_sizing_source_is_served_with_declared_value() -> None:
    """Pine 선언으로 돈 실행은 그 사실과 값을 응답에 싣는다."""
    bt = _make_completed_bt()
    bt.config = {
        "sizing_source": "pine",
        "default_qty_type": "strategy.percent_of_equity",
        "default_qty_value": 20.0,
        "live_position_size_pct": None,
    }
    detail = _make_service()._to_detail(bt)
    assert detail.config is not None
    assert detail.config.sizing is not None
    assert detail.config.sizing.model_dump() == {
        "source": "pine",
        "qty_type": "strategy.percent_of_equity",
        "qty_value": 20.0,
        "live_position_size_pct": None,
    }
    # 기존 `default_qty_*` 게이트(코드 정책 전용)는 그대로다 — 새 필드만 더했다.
    assert detail.config.default_qty_type is None
    assert detail.config.default_qty_value is None


def test_live_sizing_source_carries_position_size_pct() -> None:
    bt = _make_completed_bt()
    bt.config = {
        "sizing_source": "live",
        "default_qty_type": "strategy.percent_of_equity",
        "default_qty_value": 30.0,
        "live_position_size_pct": 30.0,
    }
    detail = _make_service()._to_detail(bt)
    assert detail.config is not None
    assert detail.config.sizing is not None
    assert detail.config.sizing.source == "live"
    assert detail.config.sizing.live_position_size_pct == 30.0


def test_run_without_sizing_source_serves_none_not_fallback() -> None:
    """키가 없는 옛 실행은 「기록 없음」(None)이다 — fallback 이라고 지어내지 않는다."""
    bt = _make_completed_bt()
    bt.config = {"default_qty_type": "strategy.fixed", "default_qty_value": 0.0}
    detail = _make_service()._to_detail(bt)
    assert detail.config is not None
    assert detail.config.sizing is None

    bt.config = None
    detail = _make_service()._to_detail(bt)
    assert detail.config is not None
    assert detail.config.sizing is None


def test_odd_stored_sizing_values_never_break_the_detail_response() -> None:
    """표시용 한 행 때문에 상세 조회가 죽으면 안 된다."""
    bt = _make_completed_bt()
    bt.config = {
        "sizing_source": "pine",
        "default_qty_type": "strategy.something_new",
        "default_qty_value": "not-a-number",
        "live_position_size_pct": float("nan"),
    }
    detail = _make_service()._to_detail(bt)
    assert detail.config is not None
    assert detail.config.sizing is not None
    assert detail.config.sizing.qty_type == "strategy.something_new"
    assert detail.config.sizing.qty_value is None
    assert detail.config.sizing.live_position_size_pct is None

    bt.config = {"sizing_source": "who-knows"}
    detail = _make_service()._to_detail(bt)
    assert detail.config is not None
    assert detail.config.sizing is None
