"""[BL-887] 전략 상세 응답의 `pine_declared_qty` — 백테스트 폼이 「Pine 지정」 분기를 고르는 근거.

실행은 Pine 선언 > 폼 수동 > Live > fallback 순으로 사이징한다
(`backtest/service.py` `_resolve_sizing_canonical`). 폼이 그 1순위를 알 길이 없어
「수동 입력 (폼 우선)」 10% 라고 말하면서 실제로는 Pine 선언값으로 돌았다.

네 경우를 **엔드포인트**로 잰다 — 정상 / 미선언 / 부분 선언 / 깨진 소스.
★깨진 소스 케이스는 `_pine_declared_qty` 의 `except` 를 지우면 죽어야 한다
(추출기가 pynescript `SyntaxError` 를 던져 `GET /strategies/{id}` 가 500 이 된다).
"""

from __future__ import annotations

import pytest
from pynescript.ast.error import SyntaxError as PineSyntaxError

from src.strategy.pine_v2.sizing import extract_pine_default_qty

_DECLARED = """//@version=5
strategy("declared", default_qty_type=strategy.percent_of_equity, default_qty_value=20)
if ta.crossover(close, ta.sma(close, 5))
    strategy.entry("L", strategy.long)
"""

_UNDECLARED = """//@version=5
strategy("undeclared")
if ta.crossover(close, ta.sma(close, 5))
    strategy.entry("L", strategy.long)
"""

# type 만 선언 — 제출은 422(`PinePartialDeclaration`)로 거부한다.
_PARTIAL_TYPE_ONLY = """//@version=5
strategy("partial", default_qty_type=strategy.cash)
if ta.crossover(close, ta.sma(close, 5))
    strategy.entry("L", strategy.long)
"""

# 선언은 멀쩡한데 본문 문법이 깨졌다 — 추출기가 던지는 입력.
_BROKEN = """//@version=5
strategy("broken", default_qty_type=strategy.percent_of_equity, default_qty_value=20)
if if if
"""

_EXPECTED = {"type": "strategy.percent_of_equity", "value": 20.0}


async def _create(client, source: str) -> dict:
    res = await client.post("/api/v1/strategies", json={"name": "s", "pine_source": source})
    assert res.status_code == 201, res.text
    return res.json()


async def _get(client, strategy_id: str) -> dict:
    res = await client.get(f"/api/v1/strategies/{strategy_id}")
    assert res.status_code == 200, res.text
    return res.json()


@pytest.mark.asyncio
async def test_declared_qty_is_served_as_json_number(client, mock_authed_user):
    created = await _create(client, _DECLARED)
    body = await _get(client, created["id"])

    assert body["pine_declared_qty"] == _EXPECTED
    # ★문자열 Decimal("20") 이면 FE zod(`z.number()`)가 상세 응답 전체를 실패시킨다.
    assert isinstance(body["pine_declared_qty"]["value"], float)
    # 생성 응답도 같은 모양 — FE 가 생성·수정 응답을 상세 캐시에 그대로 쓴다.
    assert created["pine_declared_qty"] == _EXPECTED


@pytest.mark.asyncio
async def test_undeclared_source_serves_null(client, mock_authed_user):
    created = await _create(client, _UNDECLARED)
    body = await _get(client, created["id"])

    assert "pine_declared_qty" in body
    assert body["pine_declared_qty"] is None


@pytest.mark.asyncio
async def test_partial_declaration_serves_null(client, mock_authed_user):
    # 입력이 정말 부분 선언 경로를 지나는지 먼저 고정한다 (아니면 이 테스트는 미선언과 같다).
    assert extract_pine_default_qty(_PARTIAL_TYPE_ONLY) == ("strategy.cash", None)

    created = await _create(client, _PARTIAL_TYPE_ONLY)
    body = await _get(client, created["id"])

    assert body["pine_declared_qty"] is None


@pytest.mark.asyncio
async def test_broken_source_serves_null_not_500(client, mock_authed_user):
    # 입력이 정말 추출기를 던지게 하는지 먼저 고정한다 (아니면 방어를 재지 못한다).
    with pytest.raises(PineSyntaxError):
        extract_pine_default_qty(_BROKEN)

    created = await _create(client, _BROKEN)
    assert created["parse_status"] == "error"
    assert created["pine_declared_qty"] is None

    body = await _get(client, created["id"])
    assert body["pine_declared_qty"] is None


@pytest.mark.asyncio
async def test_update_and_settings_responses_carry_the_same_field(client, mock_authed_user):
    created = await _create(client, _UNDECLARED)
    sid = created["id"]

    updated = await client.put(f"/api/v1/strategies/{sid}", json={"pine_source": _DECLARED})
    assert updated.status_code == 200, updated.text
    assert updated.json()["pine_declared_qty"] == _EXPECTED

    settings = await client.put(
        f"/api/v1/strategies/{sid}/settings",
        json={"leverage": 1, "margin_mode": "cross", "position_size_pct": 30},
    )
    assert settings.status_code == 200, settings.text
    assert settings.json()["pine_declared_qty"] == _EXPECTED


@pytest.mark.asyncio
async def test_list_items_do_not_carry_declared_qty(client, mock_authed_user):
    """목록 경로에는 AST 파스를 얹지 않는다 — 필드 자체가 없다."""
    await _create(client, _DECLARED)
    res = await client.get("/api/v1/strategies")
    assert res.status_code == 200, res.text
    items = res.json()["items"]
    assert items
    assert all("pine_declared_qty" not in item for item in items)
