"""Backtest JSONB 직렬화 helpers.

metrics/equity_curve는 PostgreSQL JSONB 컬럼에 저장.
Decimal → str, datetime → ISO 8601 Z.
tz-aware UTC datetime 전제 (AwareDateTime TypeDecorator, Sprint 5 Stage B).
_utc_iso()는 방어적으로 naive 입력도 처리하지만, 신규 코드는 tz-aware 사용.

메트릭 필드 수의 SSOT 는 `BacktestMetrics` dataclass +
`tests/backtest/test_metrics_field_parity.py` tripwire 이다.
"""

from __future__ import annotations

import dataclasses
import types as _types
import typing
from collections.abc import Sequence
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
from typing import Any

import pandas as pd

from src.backtest.engine.types import (
    BacktestMetrics,
    ExcursionStats,
    PerSideMetrics,
    SideMetrics,
)
from src.backtest.schemas import BacktestMetricsSummary

# TV parity 팩 flat Decimal 필드 — `metrics_from_jsonb` 의 복원 전용 목록이다.
# 추가/누락 drift 는 test_metrics_field_parity round-trip tripwire 가 차단.
_TV_FLAT_DECIMAL_FIELDS: tuple[str, ...] = (
    "net_profit_abs",
    "gross_profit_abs",
    "gross_loss_abs",
    "open_pnl",
    "largest_win_abs",
    "largest_loss_abs",
    "avg_trade_abs",
    "avg_win_abs",
    "avg_loss_abs",
    "ratio_avg_win_loss",
    "avg_bars_in_trade",
    "avg_bars_in_winning_trades",
    "avg_bars_in_losing_trades",
)


def _flat_dataclass_to_jsonb(obj: Any) -> dict[str, Any]:
    """Decimal/int/str flat dataclass → JSONB dict (Decimal → str, None 키 생략)."""
    out: dict[str, Any] = {}
    for f in dataclasses.fields(obj):
        v = getattr(obj, f.name)
        if v is None:
            continue
        out[f.name] = str(v) if isinstance(v, Decimal) else v
    return out


def _strip_optional(tp: Any) -> Any:
    if typing.get_origin(tp) in (typing.Union, _types.UnionType):
        args = [a for a in typing.get_args(tp) if a is not type(None)]
        if len(args) == 1:
            return args[0]
    return tp


def _flat_dataclass_from_jsonb(cls: type[Any], data: dict[str, Any]) -> Any:
    """JSONB dict → flat dataclass (type hint 기반 Decimal 복원, 누락 키 None)."""
    hints = typing.get_type_hints(cls)
    kwargs: dict[str, Any] = {}
    for f in dataclasses.fields(cls):
        raw = data.get(f.name)
        if raw is None:
            kwargs[f.name] = None
        elif _strip_optional(hints[f.name]) is Decimal:
            kwargs[f.name] = Decimal(str(raw))
        else:
            kwargs[f.name] = raw
    return cls(**kwargs)


def _utc_iso(dt: datetime) -> str:
    """naive UTC datetime → ISO 8601 with Z suffix."""
    if dt.tzinfo is not None:
        # tz-aware → UTC 변환 후 naive화 (방어적)
        dt = dt.astimezone(UTC).replace(tzinfo=None)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse_utc_iso(s: str) -> datetime:
    """'2024-01-01T00:00:00Z' → tz-aware UTC datetime.

    EquityPoint 스키마는 AwareDatetime이므로 tzinfo=UTC 필수.
    """
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


# --- metrics ---


def metrics_summary_from_jsonb(
    metrics: dict[str, Any] | None,
) -> BacktestMetricsSummary | None:
    """JSONB metrics를 목록용 경량 성과 지표로 투영한다."""
    if metrics is None:
        return None

    # 값이 손상/NaN/list 여도 목록 응답 전체가 500 되지 않도록 필드별 방어 (한 행이 전체를 오염하지 않게).
    def _opt_decimal(key: str) -> Decimal | None:
        raw = metrics.get(key)
        if raw is None:
            return None
        try:
            value = Decimal(str(raw))
        except InvalidOperation, ValueError, TypeError:
            return None
        return value if value.is_finite() else None

    def _opt_int(key: str) -> int | None:
        raw = metrics.get(key)
        if raw is None:
            return None
        try:
            return int(raw)
        except ValueError, TypeError:
            return None

    def _opt_str(key: str) -> str | None:
        raw = metrics.get(key)
        return raw if isinstance(raw, str) else None

    return BacktestMetricsSummary(
        total_return=_opt_decimal("total_return"),
        net_profit_abs=_opt_decimal("net_profit_abs"),
        sharpe_ratio=_opt_decimal("sharpe_ratio"),
        sharpe_convention=_opt_str("sharpe_convention"),
        max_drawdown=_opt_decimal("max_drawdown"),
        num_trades=_opt_int("num_trades"),
        total_open_trades=_opt_int("total_open_trades"),
    )


# 선언 순서와 다른 자리에 저장돼 온 키 (필드, 바로 앞 필드). 새 필드는 선언 순서를 따르므로 늘리지 않는다.
_KEY_ORDER_EXCEPTIONS: tuple[tuple[str, str], ...] = (
    ("sharpe_convention", "sortino_ratio"),
    ("liquidation_occurred", "sharpe_convention"),
    ("liquidation_count", "liquidation_occurred"),
    ("total_open_trades", "avg_bars_in_losing_trades"),
)


def _metric_to_jsonb(tp: Any, v: Any) -> Any:
    """지표 값 하나 → JSONB 표현. 값이 아니라 필드의 선언 타입으로 가른다."""
    if tp is Decimal:
        return str(v)
    if tp in (int, bool, str):
        return v
    if tp == list[tuple[str, Decimal]]:
        return [[k, str(x)] for k, x in v]
    if tp is PerSideMetrics:
        # 거래가 없는 방향은 키를 생략하지 않고 명시적 null 로 남긴다.
        return {
            "long": _flat_dataclass_to_jsonb(v.long) if v.long else None,
            "short": _flat_dataclass_to_jsonb(v.short) if v.short else None,
        }
    if tp is ExcursionStats:
        return _flat_dataclass_to_jsonb(v)
    raise TypeError(f"JSONB 표현이 정해지지 않은 지표 타입: {tp!r}")


def metrics_to_jsonb(m: BacktestMetrics) -> dict[str, Any]:
    """BacktestMetrics → JSONB dict (Decimal → str, None 필드는 키 생략).

    필드 이름이 곧 저장 키다 — 개명하면 구 행의 값을 못 읽는다. None 키 생략은 그 필드가
    생기기 전 행과의 하위 호환 규약이다. `funding_data_incomplete` 의 키 부재는
    미검증/미계산이고, 계산 여부는 total_funding/config 으로 구분한다.
    """
    hints = typing.get_type_hints(BacktestMetrics)
    names = [f.name for f in dataclasses.fields(m)]
    for name, previous in _KEY_ORDER_EXCEPTIONS:
        names.remove(name)
        names.insert(names.index(previous) + 1, name)
    return {
        name: _metric_to_jsonb(_strip_optional(hints[name]), v)
        for name in names
        if (v := getattr(m, name)) is not None
    }


def metrics_from_jsonb(data: dict[str, Any]) -> BacktestMetrics:
    """JSONB dict → BacktestMetrics (신규 Optional 필드는 .get()으로 하위 호환).

    필드 수의 SSOT 는 dataclass + `tests/backtest/test_metrics_field_parity.py`
    tripwire 이다. 과거 JSONB 에 없는 선택 필드는 None 으로 복원한다.
    """

    def _opt_decimal(key: str) -> Decimal | None:
        raw = data.get(key)
        return Decimal(raw) if raw is not None else None

    monthly_raw = data.get("monthly_returns")
    monthly_returns: list[tuple[str, Decimal]] | None = None
    if monthly_raw is not None:
        monthly_returns = [(str(k), Decimal(str(v))) for k, v in monthly_raw]

    dd_curve_raw = data.get("drawdown_curve")
    drawdown_curve: list[tuple[str, Decimal]] | None = None
    if dd_curve_raw is not None:
        drawdown_curve = [(str(ts), Decimal(str(v))) for ts, v in dd_curve_raw]

    # Sprint 34 BL-175: Buy & Hold curve round-trip — drawdown_curve 와 동일 패턴.
    bh_curve_raw = data.get("buy_and_hold_curve")
    buy_and_hold_curve: list[tuple[str, Decimal]] | None = None
    if bh_curve_raw is not None:
        buy_and_hold_curve = [(str(ts), Decimal(str(v))) for ts, v in bh_curve_raw]

    return BacktestMetrics(
        total_return=Decimal(data["total_return"]),
        sharpe_ratio=Decimal(data["sharpe_ratio"]),
        max_drawdown=Decimal(data["max_drawdown"]),
        win_rate=Decimal(data["win_rate"]),
        num_trades=int(data["num_trades"]),
        sortino_ratio=_opt_decimal("sortino_ratio"),
        calmar_ratio=_opt_decimal("calmar_ratio"),
        profit_factor=_opt_decimal("profit_factor"),
        avg_win=_opt_decimal("avg_win"),
        avg_loss=_opt_decimal("avg_loss"),
        long_count=data.get("long_count"),
        short_count=data.get("short_count"),
        # Sprint 30 gamma-BE 신규 12
        avg_holding_hours=_opt_decimal("avg_holding_hours"),
        consecutive_wins_max=data.get("consecutive_wins_max"),
        consecutive_losses_max=data.get("consecutive_losses_max"),
        long_win_rate_pct=_opt_decimal("long_win_rate_pct"),
        short_win_rate_pct=_opt_decimal("short_win_rate_pct"),
        monthly_returns=monthly_returns,
        drawdown_duration=data.get("drawdown_duration"),
        annual_return_pct=_opt_decimal("annual_return_pct"),
        total_trades=data.get("total_trades"),
        avg_trade_pct=_opt_decimal("avg_trade_pct"),
        best_trade_pct=_opt_decimal("best_trade_pct"),
        worst_trade_pct=_opt_decimal("worst_trade_pct"),
        drawdown_curve=drawdown_curve,
        # Sprint 32-D BL-156 — Optional, .get() 으로 누락 시 None.
        mdd_unit=data.get("mdd_unit"),
        mdd_exceeds_capital=data.get("mdd_exceeds_capital"),
        # Sprint 34 BL-175 — Buy & Hold curve. 누락 시 None (backward-compat).
        buy_and_hold_curve=buy_and_hold_curve,
        # C14 (정직성): total_fees / total_slippage. 누락 시 None (backward-compat).
        total_fees=_opt_decimal("total_fees"),
        total_slippage=_opt_decimal("total_slippage"),
        # 누락 시 미검증/미계산(None)을 유지한다. 완전한 데이터(False)로 승격하지 않는다.
        funding_data_incomplete=data.get("funding_data_incomplete"),
        total_funding=_opt_decimal("total_funding"),
        # TV parity 팩 (누락 키 None — backward-compat).
        **{name: _opt_decimal(name) for name in _TV_FLAT_DECIMAL_FIELDS},
        total_open_trades=data.get("total_open_trades"),
        per_side=_per_side_from_jsonb(data.get("per_side")),
        excursion_stats=(
            _flat_dataclass_from_jsonb(ExcursionStats, data["excursion_stats"])
            if data.get("excursion_stats") is not None
            else None
        ),
        sharpe_convention=data.get("sharpe_convention"),
        liquidation_occurred=data.get("liquidation_occurred"),
        liquidation_count=data.get("liquidation_count"),
    )


def _per_side_from_jsonb(raw: dict[str, Any] | None) -> PerSideMetrics | None:
    if raw is None:
        return None
    long_raw = raw.get("long")
    short_raw = raw.get("short")
    return PerSideMetrics(
        long=_flat_dataclass_from_jsonb(SideMetrics, long_raw) if long_raw else None,
        short=_flat_dataclass_from_jsonb(SideMetrics, short_raw) if short_raw else None,
    )


# --- equity_curve ---


def equity_curve_to_jsonb(series: pd.Series) -> list[list[str]]:
    """pd.Series(DatetimeIndex, Decimal or float values) → [[ISO str, Decimal str], ...]."""
    result: list[list[str]] = []
    for ts, value in series.items():
        if not isinstance(ts, datetime):
            # pandas Timestamp → datetime (mypy: Hashable → str로 명시적 변환)
            ts = pd.Timestamp(str(ts)).to_pydatetime()
        result.append([_utc_iso(ts), str(value)])
    return result


def equity_curve_from_jsonb(data: list[list[str]]) -> list[tuple[datetime, Decimal]]:
    """JSONB list → [(datetime, Decimal), ...]."""
    return [(_parse_utc_iso(ts), Decimal(v)) for ts, v in data]


# --- warnings ---

# 원장에 실을 경고의 상한. 초과분은 한 줄로 접는다.
# ★엔진 경고는 **bar 마다** append 된다(`strategy_state.entry` 계열이 그렇다). 매 bar 진입을
#   내는 전략이면 같은 문장이 수천 줄 쌓이고, 그것이 그대로 JSONB 로 들어가면 원장·응답·화면이
#   함께 부푼다. 종전에는 이 값이 **어디에도 저장되지 않아서** 문제가 드러나지 않았을 뿐이다.
_WARNINGS_LIMIT = 50


def dedupe_engine_warnings(warnings: Sequence[str]) -> list[str]:
    """엔진 경고를 **첫 등장 순서를 지키며** 중복 제거하고 상한을 씌운다.

    ★정렬하지 않는다 — 경고의 순서는 「전략이 무엇을 먼저 했는가」이고 그 자체가 정보다.
    ★잘린 사실을 **말한다**. 조용히 자르면 화면이 「이게 전부」라고 거짓말한다 — 이 회차가
      고치는 병이 정확히 그 침묵이다.
    """
    seen: set[str] = set()
    unique: list[str] = []
    for warning in warnings:
        if warning in seen:
            continue
        seen.add(warning)
        unique.append(warning)
    if len(unique) <= _WARNINGS_LIMIT:
        return unique
    hidden = len(unique) - _WARNINGS_LIMIT
    return [
        *unique[:_WARNINGS_LIMIT],
        f"… 서로 다른 경고 {hidden}건이 더 있습니다 (표시 상한 {_WARNINGS_LIMIT}건)",
    ]
