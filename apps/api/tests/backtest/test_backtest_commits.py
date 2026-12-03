"""Sprint 16 BL-010 — Backtest mutation commit-spy (LESSON-019 backfill).

Backtest service mutation 마다 repo.commit() 호출 강제. db_session false-positive
회피 — AsyncMock spy 가 Sprint 6 broken bug 패턴 직접 검증.
"""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from src.backtest.models import Backtest, BacktestStatus
from src.backtest.schemas import CreateBacktestRequest
from src.strategy.models import ParseStatus, PineVersion, Strategy, StrategyVersion


def _make_strategy() -> Strategy:
    return Strategy(
        id=uuid4(),
        user_id=uuid4(),
        name="t",
        pine_source="//@version=5\nstrategy('t')\n",
        pine_version=PineVersion.v5,
        parse_status=ParseStatus.ok,
    )


def _make_request(strategy_id):
    return CreateBacktestRequest(
        strategy_id=strategy_id,
        symbol="BTC/USDT",
        timeframe="1h",
        period_start=datetime(2024, 1, 1, tzinfo=UTC),
        period_end=datetime(2024, 1, 7, tzinfo=UTC),
        initial_capital=Decimal("10000"),
    )


@pytest.mark.asyncio
async def test_submit_calls_repo_commit() -> None:
    """LESSON-019 spy: submit() (no idempotency) 가 repo.commit() 호출 강제."""
    from src.backtest.service import BacktestService

    repo = AsyncMock()
    repo.create = AsyncMock(return_value=None)

    strategy = _make_strategy()
    strategy_version = StrategyVersion(
        id=uuid4(),
        strategy_id=strategy.id,
        pine_source=strategy.pine_source,
        source_hash="a" * 64,
    )
    strategy.strategy_version_id = strategy_version.id
    strategy_repo = AsyncMock()
    strategy_repo.find_by_id_and_owner = AsyncMock(return_value=strategy)
    strategy_repo.get_version_by_id = AsyncMock(return_value=strategy_version)

    ohlcv_provider = AsyncMock()

    dispatcher = AsyncMock()
    dispatcher.dispatch_backtest = lambda _: "task-id-123"  # sync method

    svc = BacktestService(
        repo=repo,
        strategy_repo=strategy_repo,
        ohlcv_provider=ohlcv_provider,
        dispatcher=dispatcher,
    )

    req = _make_request(strategy.id)
    await svc.submit(req, user_id=strategy.user_id, idempotency_key=None)

    repo.create.assert_awaited_once()
    assert repo.commit.await_count == 2  # create 확정 + celery_task_id 기록  # ← LESSON-019


@pytest.mark.asyncio
async def test_cancel_winner_calls_repo_commit() -> None:
    """LESSON-019 spy: cancel() winner (request_cancel rows=1) 가 repo.commit() 호출."""
    from src.backtest.service import BacktestService

    bt = Backtest(
        id=uuid4(),
        user_id=uuid4(),
        strategy_id=uuid4(),
        symbol="BTC/USDT",
        timeframe="1h",
        period_start=datetime(2024, 1, 1, tzinfo=UTC),
        period_end=datetime(2024, 1, 7, tzinfo=UTC),
        initial_capital=Decimal("10000"),
        status=BacktestStatus.RUNNING,
        celery_task_id=None,  # revoke 분기 skip — 더 단순
    )

    repo = AsyncMock()
    repo.get_by_id = AsyncMock(return_value=bt)
    repo.request_cancel = AsyncMock(return_value=1)  # winner

    svc = BacktestService(
        repo=repo,
        strategy_repo=AsyncMock(),
        ohlcv_provider=AsyncMock(),
        dispatcher=AsyncMock(),
    )

    await svc.cancel(bt.id, user_id=bt.user_id)

    repo.request_cancel.assert_awaited_once()
    repo.commit.assert_awaited_once()


def _running_bt_with_task_id(task_id: str) -> Backtest:
    return Backtest(
        id=uuid4(),
        user_id=uuid4(),
        strategy_id=uuid4(),
        symbol="BTC/USDT",
        timeframe="1h",
        period_start=datetime(2024, 1, 1, tzinfo=UTC),
        period_end=datetime(2024, 1, 7, tzinfo=UTC),
        initial_capital=Decimal("10000"),
        status=BacktestStatus.RUNNING,
        celery_task_id=task_id,
    )


@pytest.mark.asyncio
async def test_cancel_running_with_task_id_requests_revoke_once() -> None:
    """celery_task_id 가 있는 running cancel 은 dispatcher 에 그 id 로 revoke 를 1회 요청한다."""
    from src.backtest.dispatcher import FakeTaskDispatcher
    from src.backtest.service import BacktestService

    bt = _running_bt_with_task_id("celery-task-abc")
    repo = AsyncMock()
    repo.get_by_id = AsyncMock(return_value=bt)
    repo.request_cancel = AsyncMock(return_value=1)
    dispatcher = FakeTaskDispatcher()

    svc = BacktestService(
        repo=repo,
        strategy_repo=AsyncMock(),
        ohlcv_provider=AsyncMock(),
        dispatcher=dispatcher,
    )

    resp = await svc.cancel(bt.id, user_id=bt.user_id)

    assert dispatcher.revoked == ["celery-task-abc"]
    assert dispatcher.dispatched == []
    assert resp.status == BacktestStatus.CANCELLING
    repo.request_cancel.assert_awaited_once()
    repo.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_cancel_succeeds_when_revoke_raises() -> None:
    """revoke 는 best-effort — dispatcher 가 던져도 cancel 은 CANCELLING 으로 commit 한다."""
    from src.backtest.dispatcher import FakeTaskDispatcher
    from src.backtest.service import BacktestService

    class _RaisingRevokeDispatcher(FakeTaskDispatcher):
        def revoke_backtest(self, celery_task_id: str) -> None:
            self.revoked.append(celery_task_id)
            raise RuntimeError("broker down")

    bt = _running_bt_with_task_id("celery-task-boom")
    repo = AsyncMock()
    repo.get_by_id = AsyncMock(return_value=bt)
    repo.request_cancel = AsyncMock(return_value=1)
    dispatcher = _RaisingRevokeDispatcher()

    svc = BacktestService(
        repo=repo,
        strategy_repo=AsyncMock(),
        ohlcv_provider=AsyncMock(),
        dispatcher=dispatcher,
    )

    resp = await svc.cancel(bt.id, user_id=bt.user_id)

    assert dispatcher.revoked == ["celery-task-boom"]
    assert resp.status == BacktestStatus.CANCELLING
    repo.request_cancel.assert_awaited_once()
    repo.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_delete_terminal_calls_repo_commit() -> None:
    """LESSON-019 spy: delete() (terminal status) 가 repo.commit() 호출 강제."""
    from src.backtest.service import BacktestService

    bt = Backtest(
        id=uuid4(),
        user_id=uuid4(),
        strategy_id=uuid4(),
        symbol="BTC/USDT",
        timeframe="1h",
        period_start=datetime(2024, 1, 1, tzinfo=UTC),
        period_end=datetime(2024, 1, 7, tzinfo=UTC),
        initial_capital=Decimal("10000"),
        status=BacktestStatus.COMPLETED,
    )

    repo = AsyncMock()
    repo.get_by_id = AsyncMock(return_value=bt)
    repo.delete = AsyncMock(return_value=None)

    svc = BacktestService(
        repo=repo,
        strategy_repo=AsyncMock(),
        ohlcv_provider=AsyncMock(),
        dispatcher=AsyncMock(),
    )

    await svc.delete(bt.id, user_id=bt.user_id)

    repo.delete.assert_awaited_once()
    repo.commit.assert_awaited_once()


class _OrderRecordingDispatcher:
    """dispatch 시점에 이미 commit 이 끝났는지 기록하는 가짜 dispatcher."""

    def __init__(self, events: list[str], *, fail: bool = False) -> None:
        self.events = events
        self.fail = fail

    def dispatch_backtest(self, _backtest_id) -> str:
        self.events.append("dispatch")
        if self.fail:
            raise RuntimeError("broker down")
        return "task-id-123"


def _pine_submit_case(*, fail: bool):
    from src.backtest.service import BacktestService

    events: list[str] = []
    repo = AsyncMock()
    repo.create.side_effect = lambda _bt: events.append("create")
    repo.commit.side_effect = lambda: events.append("commit")
    repo.fail.side_effect = lambda *_a, **kw: events.append(f"fail:{kw['where_status']}")

    strategy = _make_strategy()
    strategy_version = StrategyVersion(
        id=uuid4(),
        strategy_id=strategy.id,
        pine_source=strategy.pine_source,
        source_hash="a" * 64,
    )
    strategy.strategy_version_id = strategy_version.id
    strategy_repo = AsyncMock()
    strategy_repo.find_by_id_and_owner = AsyncMock(return_value=strategy)
    strategy_repo.get_version_by_id = AsyncMock(return_value=strategy_version)

    svc = BacktestService(
        repo=repo,
        strategy_repo=strategy_repo,
        ohlcv_provider=AsyncMock(),
        dispatcher=_OrderRecordingDispatcher(events, fail=fail),
    )
    return svc, repo, strategy, events


@pytest.mark.asyncio
async def test_pine_submit_commits_queued_row_before_dispatch() -> None:
    """worker 가 즉시 시작해도 QUEUED 행을 읽도록 commit 뒤에 dispatch 한다."""
    svc, repo, strategy, events = _pine_submit_case(fail=False)

    await svc.submit(_make_request(strategy.id), user_id=strategy.user_id, idempotency_key=None)

    assert events == ["create", "commit", "dispatch", "commit"]
    repo.rollback.assert_not_called()


@pytest.mark.asyncio
async def test_pine_submit_dispatch_failure_marks_queued_row_failed() -> None:
    """commit 된 행은 rollback 으로 지울 수 없다 — dispatch 실패면 QUEUED→FAILED 로 닫는다."""
    from src.backtest.exceptions import TaskDispatchError

    svc, repo, strategy, events = _pine_submit_case(fail=True)

    with pytest.raises(TaskDispatchError):
        await svc.submit(_make_request(strategy.id), user_id=strategy.user_id, idempotency_key=None)

    assert events == [
        "create",
        "commit",
        "dispatch",
        f"fail:{BacktestStatus.QUEUED}",
        "commit",
    ]
    repo.rollback.assert_not_called()
