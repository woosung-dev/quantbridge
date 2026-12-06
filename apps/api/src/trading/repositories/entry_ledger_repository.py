"""오프라인 진입 완결성 CLI(scripts/entry_completeness_report.py) 전용 원장 조회 — 운영 경로는 쓰지 않는다."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Any, cast
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import col

from src.trading.models import Order, OrderSide, OrderState
from src.trading.repositories.order_repository import SessionScope, _session_scope_where


@dataclass(frozen=True, slots=True)
class EntryAttemptRow:
    """진입 **발주 시도** 1건의 원장 사실 (BL-536).

    ★`LedgerFill` 과 다른 타입인 이유 — 저쪽은 "무엇이 체결됐나" 만 묻고 체결되지 않은
    행을 구조적으로 못 본다. 진입 완결성은 정반대로 **체결되지 않은 것**이 답이라,
    같은 타입을 재사용하면 분모가 조용히 틀린다.

    ★`terminal_at` 은 `Order.filled_at` 컬럼이다. 이름과 달리 체결 시각이 아니라
    **terminal 시각**이고 `rejected`/`cancelled` 전이도 여기에 쓴다. 창(`created_at`)
    밖의 terminal 을 "판정 유예" 로 세기 위해 싣는다.

    ★`error_message` 는 거래소 retCode 원문을 담는다. 거절 사유를 라벨이 아니라 원문에서
    읽어야 하는 이유는 `metrics._normalize_exchange_order_response_reason` 이 이미
    저카디널리티로 뭉갠 값만 metric 에 남기기 때문이다 — 원장이 원문의 유일한 보관처다.
    """

    order_id: UUID
    idempotency_key: str | None
    state: OrderState
    side: OrderSide
    quantity: Decimal
    filled_quantity: Decimal | None
    created_at: datetime
    terminal_at: datetime | None
    error_message: str | None


@dataclass(frozen=True, slots=True)
class RestingIntervalRow:
    """조건부 진입 주문이 resting 상태로 존재한 시간 구간의 원장 사실."""

    strategy_id: UUID
    exchange_account_id: UUID
    created_at: datetime
    closed_at: datetime | None


@dataclass(frozen=True, slots=True)
class LiveEntryKeyRow:
    """전 세션 라이브 진입 key 후보와 생성 시각."""

    idempotency_key: str
    created_at: datetime


@dataclass(frozen=True, slots=True)
class EntryRejectionRow:
    """진입 거절 1건의 Python 판정 입력."""

    order_id: UUID
    idempotency_key: str | None
    error_message: str | None
    created_at: datetime


# 한 창에서 훑을 진입 시도 상한. 체결 조회와 같은 이유로 `limit + 1` 을 가져와 호출부가
# **절단을 감지**한다 — 조용히 잘린 원장은 분모를 작게 만들어 유실률을 낙관적으로 왜곡한다.
ENTRY_ATTEMPT_SCAN_LIMIT = 5000


class EntryLedgerRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_live_entry_keys_in_window(
        self, *, since: datetime, until: datetime, limit: int
    ) -> Sequence[LiveEntryKeyRow]:
        """이 조회는 SessionScope를 걸지 않는다. 이 질문의 모집단이 전 세션이기 때문이다.

        key 형식의 정확한 판정은 호출부가 `parse_live_entry_key`로 한다. SQL은 라이브 key
        후보와 시간 창만 좁힌다.
        """
        from src.trading.services.conditional_entry_planner import LIVE_ENTRY_KEY_PREFIX

        stmt = (
            select(
                cast(Any, Order.idempotency_key),
                cast(Any, Order.created_at),
            )
            .where(col(Order.reduce_only).is_(False))
            .where(col(Order.idempotency_key).like(f"{LIVE_ENTRY_KEY_PREFIX}%"))
            .where(col(Order.created_at) >= since)
            .where(col(Order.created_at) < until)
            .order_by(
                cast(Any, Order.created_at).asc(),
                cast(Any, Order.id).asc(),
            )
            .limit(limit + 1)
        )
        rows = (await self.session.execute(stmt)).all()
        return [LiveEntryKeyRow(idempotency_key=row[0], created_at=row[1]) for row in rows]

    async def list_resting_intervals(
        self, *, since: datetime, until: datetime, limit: int
    ) -> Sequence[RestingIntervalRow]:
        """창과 겹치는 조건부 진입 주문의 resting 시간 구간을 준다.

        창 시작 전에 만들어져 창 안에도 살아 있던 주문을 포함하려면 `created_at >= since`가
        아니라 종결 시각과의 겹침으로 판정해야 한다.
        """
        stmt = (
            select(
                cast(Any, Order.strategy_id),
                cast(Any, Order.exchange_account_id),
                cast(Any, Order.created_at),
                cast(Any, Order.filled_at),
            )
            .where(col(Order.trigger_price).is_not(None))
            .where(col(Order.reduce_only).is_(False))
            .where(col(Order.created_at) < until)
            .where(func.coalesce(Order.filled_at, func.now()) >= since)
            .order_by(
                cast(Any, Order.created_at).asc(),
                cast(Any, Order.id).asc(),
            )
            .limit(limit + 1)
        )
        rows = (await self.session.execute(stmt)).all()
        return [
            RestingIntervalRow(
                strategy_id=row[0],
                exchange_account_id=row[1],
                created_at=row[2],
                closed_at=row[3],
            )
            for row in rows
        ]

    async def list_entry_rejections_in_window(
        self, *, since: datetime, until: datetime, limit: int
    ) -> Sequence[EntryRejectionRow]:
        """창 안에 생성된 비 reduce-only 거절 주문의 Python 판정 입력을 준다."""
        stmt = (
            select(
                cast(Any, Order.id),
                cast(Any, Order.idempotency_key),
                cast(Any, Order.error_message),
                cast(Any, Order.created_at),
            )
            .where(col(Order.reduce_only).is_(False))
            .where(col(Order.state) == OrderState.rejected)
            .where(col(Order.created_at) >= since)
            .where(col(Order.created_at) < until)
            .order_by(
                cast(Any, Order.created_at).asc(),
                cast(Any, Order.id).asc(),
            )
            .limit(limit + 1)
        )
        rows = (await self.session.execute(stmt)).all()
        return [
            EntryRejectionRow(
                order_id=row[0],
                idempotency_key=row[1],
                error_message=row[2],
                created_at=row[3],
            )
            for row in rows
        ]

    async def list_entry_attempts(
        self,
        scope: SessionScope,
        *,
        since: datetime,
        until: datetime | None = None,
        limit: int = ENTRY_ATTEMPT_SCAN_LIMIT,
    ) -> Sequence[EntryAttemptRow]:
        """세션 스코프 안에서 `[since, until)` 에 **생성된** 진입 주문 전량 (BL-536).

        진입 유실의 크기를 재는 조회다. 기존 조회 넷과 술어가 다른 지점이 셋이고, 셋 다
        틀리면 분모가 조용히 거짓말한다.

        1. **창이 `created_at`** 이다. `filled_at`(terminal) 창으로 잡으면 아직 종결되지
           않은 시도가 전부 사라져 "이미 끝난 것" 만 분모에 남는다 — 유실을 재려는데
           유실 후보를 먼저 지우는 셈이다.
        2. **상태를 좁히지 않는다.** `pending`/`submitted` 도 시도다.
        3. **`reduce_only = false`.** 청산은 진입이 아니다. 이 술어를 뒤집으면 진입/청산이
           통째로 뒤바뀌므로 대조군 테스트가 이 축을 직접 겨눈다.

        ★스코프 술어는 `_session_scope_where` 를 그대로 재사용한다 — 복사하면 BL-444/445 가
        고친 그 병이 다시 두 벌이 된다. 세션 창(`[created, deactivated)`)과 `since/until`
        은 **둘 다** 걸린다. 세션이 생기기 전에 만들어진 주문은 그 세션 것일 수 없으므로
        세션 하한은 제약이 아니라 정의다.

        ★`limit + 1` 을 가져온다. 호출부가 `len(rows) > limit` 으로 절단을 감지해야 한다.
        """
        stmt = (
            select(
                cast(Any, Order.id),
                cast(Any, Order.idempotency_key),
                cast(Any, Order.state),
                cast(Any, Order.side),
                cast(Any, Order.quantity),
                cast(Any, Order.filled_quantity),
                cast(Any, Order.created_at),
                cast(Any, Order.filled_at),
                cast(Any, Order.error_message),
            )
            .where(*_session_scope_where(scope, states=None, window="created"))
            .where(col(Order.reduce_only).is_(False))
            .where(col(Order.created_at) >= since)
        )
        if until is not None:
            stmt = stmt.where(col(Order.created_at) < until)
        stmt = stmt.order_by(
            cast(Any, Order.created_at).asc(),
            cast(Any, Order.id).asc(),
        ).limit(limit + 1)
        rows = (await self.session.execute(stmt)).all()
        return [
            EntryAttemptRow(
                order_id=row[0],
                idempotency_key=row[1],
                state=row[2],
                side=row[3],
                quantity=row[4],
                filled_quantity=row[5],
                created_at=row[6],
                terminal_at=row[7],
                error_message=row[8],
            )
            for row in rows
        ]
