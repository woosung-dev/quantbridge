"""LLM 엔드포인트 세 곳의 provider timeout → 504.

★`/code/generate` 만 `ProviderCallError.category` 로 504 를 냈고, `/generate`·`/brief/narrative`·
  `/convert-indicator` 는 timeout 도 503(쓸 수 없음)으로 접었다. 「늦다」와 「없다」는 재시도
  판단이 다르다. timeout 이 아닌 provider 실패는 그대로 503 이다.
★504 도 [BL-772] 계약(SDK 문자열 제거 + `error_id`)을 지킨다.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from src.strategy.narrative.providers import ProviderCallError

_STRATEGY_ID = "00000000-0000-0000-0000-0000000000aa"


class _Boom:
    """세 서비스의 진입 메서드를 모두 갖는 대역 — 주어진 예외를 던진다."""

    exc: Exception = ProviderCallError("timeout")

    def generate(self, *_a: object, **_kw: object) -> object:
        raise self.exc

    def convert(self, *_a: object, **_kw: object) -> object:
        raise self.exc

    async def brief_narrative(self, **_kw: object) -> object:
        raise self.exc


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    from src.auth.dependencies import get_current_user
    from src.auth.schemas import CurrentUser
    from src.main import create_app
    from src.strategy.convert.dependencies import get_convert_service
    from src.strategy.dependencies import get_strategy_service
    from src.strategy.narrative.dependencies import get_generate_service

    app = create_app()

    async def _fake_user() -> CurrentUser:
        return CurrentUser(
            id="00000000-0000-0000-0000-000000000001",
            auth_subject="llm-timeout-test-subject",
            email=None,
            username=None,
            is_active=True,
        )

    boom = _Boom()
    app.dependency_overrides[get_current_user] = _fake_user
    for dep in (get_convert_service, get_strategy_service, get_generate_service):
        app.dependency_overrides[dep] = lambda: boom
    c = TestClient(app, raise_server_exceptions=False)
    c.boom = boom  # type: ignore[attr-defined]
    yield c
    app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def _reset_rate_limit() -> Iterator[None]:
    from src.common.rate_limit import limiter

    limiter.reset()
    yield
    limiter.reset()


_ENDPOINTS: list[tuple[str, str, dict[str, Any] | None, str]] = [
    ("post", "/api/v1/strategies/generate", {"prompt": "RSI 30 아래에서 매수"}, "generate"),
    ("get", f"/api/v1/strategies/{_STRATEGY_ID}/brief/narrative", None, "narrative"),
    (
        "post",
        "/api/v1/strategies/convert-indicator",
        {"code": '//@version=5\nindicator("T")\nplot(close)'},
        "llm",
    ),
]


def _call(client: TestClient, method: str, path: str, body: dict[str, Any] | None) -> Any:
    return client.post(path, json=body) if method == "post" else client.get(path)


@pytest.mark.parametrize(("method", "path", "body", "prefix"), _ENDPOINTS)
@pytest.mark.parametrize(
    ("category", "expected_status", "suffix"),
    [("timeout", 504, "provider_timeout"), ("unavailable", 503, "provider_unavailable")],
)
def test_provider_timeout_maps_to_504(
    client: TestClient,
    method: str,
    path: str,
    body: dict[str, Any] | None,
    prefix: str,
    category: str,
    expected_status: int,
    suffix: str,
) -> None:
    client.boom.exc = ProviderCallError(category, 504 if category == "timeout" else None)  # type: ignore[arg-type,attr-defined]

    resp = _call(client, method, path, body)

    assert resp.status_code == expected_status, resp.text
    detail = resp.json()["detail"]
    assert detail["code"] == f"{prefix}_{suffix}"
    assert len(detail["error_id"]) == 12
    assert "ProviderCallError" not in resp.text
