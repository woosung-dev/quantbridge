"""Bybit attached SL 관측 주문의 판별 정본 — 리터럴과 술어를 한 곳에 둔다."""

from src.trading.models import Order

NATIVE_SL_ORIGIN = "bybit_attached_sl"


def is_native_sl(order: Order) -> bool:
    return (order.risk_context or {}).get("native_origin") == NATIVE_SL_ORIGIN
