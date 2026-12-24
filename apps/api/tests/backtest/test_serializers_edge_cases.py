# 손상된 값·0·상한 경계에서 백테스트 직렬화가 사실을 바꾸지 않는지 검증한다.
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from src.backtest.engine.types import BacktestMetrics, PerSideMetrics, SideMetrics
from src.backtest.serializers import (
    _utc_iso,
    dedupe_engine_warnings,
    metrics_from_jsonb,
    metrics_summary_from_jsonb,
    metrics_to_jsonb,
)


def _metrics(**extra: object) -> BacktestMetrics:
    """필수 5필드만 채운 metrics. 검증할 선택 필드는 extra 로 넣는다."""
    return BacktestMetrics(
        total_return=Decimal("0.1"),
        sharpe_ratio=Decimal("1.5"),
        max_drawdown=Decimal("-0.05"),
        win_rate=Decimal("0.6"),
        num_trades=10,
        **extra,  # type: ignore[arg-type]
    )


def test_summary_drops_non_finite_decimals_only() -> None:
    """NaN·Infinity 는 None 이 되고 같은 행의 정상 값은 남는다."""
    summary = metrics_summary_from_jsonb(
        {"total_return": "NaN", "sharpe_ratio": "Infinity", "max_drawdown": "-0.12"}
    )

    assert summary is not None
    assert summary.total_return is None
    assert summary.sharpe_ratio is None
    assert summary.max_drawdown == Decimal("-0.12")


def test_summary_drops_unparsable_decimals_only() -> None:
    """숫자가 아닌 문자열과 list 는 None 이 되고 목록 응답은 죽지 않는다."""
    summary = metrics_summary_from_jsonb(
        {"net_profit_abs": "n/a", "max_drawdown": ["-0.1"], "total_return": "0.15"}
    )

    assert summary is not None
    assert summary.net_profit_abs is None
    assert summary.max_drawdown is None
    assert summary.total_return == Decimal("0.15")


def test_summary_drops_unparsable_counts() -> None:
    """정수로 못 읽는 거래 수는 예외가 아니라 None 이다."""
    summary = metrics_summary_from_jsonb(
        {"num_trades": "abc", "total_open_trades": [1], "total_return": "0.15"}
    )

    assert summary is not None
    assert summary.num_trades is None
    assert summary.total_open_trades is None
    assert summary.total_return == Decimal("0.15")


def test_summary_keeps_measured_zero() -> None:
    """잰 결과가 0 인 것과 값이 없는 것은 다르다."""
    summary = metrics_summary_from_jsonb({"total_return": "0", "num_trades": 0})

    assert summary is not None
    assert summary.total_return is not None
    assert summary.total_return == Decimal("0")
    assert summary.num_trades is not None
    assert summary.num_trades == 0


def test_utc_iso_converts_offset_before_adding_z() -> None:
    """KST 09시는 UTC 00시다. 변환 없이 Z 만 붙이면 9시간 어긋난다."""
    kst = timezone(timedelta(hours=9))

    assert _utc_iso(datetime(2024, 1, 1, 9, 0, tzinfo=kst)) == "2024-01-01T00:00:00Z"


def test_per_side_round_trip_with_one_empty_side() -> None:
    """숏 거래가 없고 롱 손실도 없는 결과가 저장을 거쳐 그대로 돌아온다."""
    metrics = _metrics(
        per_side=PerSideMetrics(
            long=SideMetrics(
                net_profit_abs=Decimal("120.5"),
                gross_profit_abs=Decimal("120.5"),
                gross_loss_abs=Decimal("0"),
                profit_factor=None,
                avg_trade_abs=Decimal("60.25"),
            ),
            short=None,
        )
    )

    data = metrics_to_jsonb(metrics)

    # None 필드는 키를 생략하지만 빈 방향은 null 로 남긴다.
    assert data["per_side"] == {
        "long": {
            "net_profit_abs": "120.5",
            "gross_profit_abs": "120.5",
            "gross_loss_abs": "0",
            "avg_trade_abs": "60.25",
        },
        "short": None,
    }
    assert metrics_from_jsonb(data) == metrics


def test_falsy_metrics_are_written_and_restored() -> None:
    """수수료 0·롱 0건·청산 없음은 잰 값이다. 미계산(None)으로 접히면 안 된다."""
    data = metrics_to_jsonb(
        _metrics(total_fees=Decimal("0"), long_count=0, liquidation_occurred=False)
    )

    assert data["total_fees"] == "0"
    assert data["long_count"] == 0
    assert data["liquidation_occurred"] is False

    restored = metrics_from_jsonb(data)
    assert restored.total_fees == Decimal("0")
    assert restored.long_count == 0
    assert restored.liquidation_occurred is False


def test_dedupe_warnings_at_limit_and_one_over() -> None:
    """상한 50건은 그대로 두고 51건째부터 접으며 몇 건을 숨겼는지 말한다."""
    warnings = [f"경고 #{i}" for i in range(51)]

    assert dedupe_engine_warnings(warnings[:50]) == warnings[:50]

    capped = dedupe_engine_warnings(warnings)
    assert len(capped) == 51
    assert capped[:50] == warnings[:50]
    # 51번째 원문이 아니라 안내 줄이어야 한다. 길이만으로는 둘을 못 가른다.
    assert warnings[50] not in capped
    assert "경고 1건이 더" in capped[-1]
