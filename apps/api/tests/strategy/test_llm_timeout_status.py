"""LLM 엔드포인트 세 곳의 provider timeout → 504.

★`/code/generate` 만 `ProviderCallError.category` 로 504 를 냈고, `/generate`·`/brief/narrative`·
  `/convert-indicator` 는 timeout 도 503(쓸 수 없음)으로 접었다. 「늦다」와 「없다」는 재시도
  판단이 다르다. timeout 이 아닌 provider 실패는 그대로 503 이다.
★504 도 [BL-772] 계약(SDK 문자열 제거 + `error_id`)을 지킨다.
★세 곳의 오류 사다리(504·503·502)는 code 와 문구만 다르다 — 원문을 여기서 고정한다.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from src.strategy.exceptions import StrategyNotFoundError
from src.strategy.narrative.providers import ProviderCallError

_STRATEGY_ID = "00000000-0000-0000-0000-0000000000aa"


class _UnexpectedError(Exception):
    """`RuntimeError` 도 `ValueError` 도 아닌 예외 — 사다리의 마지막 칸(502)으로 간다."""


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


_GENERATE, _NARRATIVE, _CONVERT = (endpoint[:3] for endpoint in _ENDPOINTS)


@pytest.mark.parametrize(
    ("endpoint", "exc", "expected_status", "expected_code", "expected_message"),
    [
        (
            _GENERATE,
            ProviderCallError("timeout"),
            504,
            "generate_provider_timeout",
            "전략 생성 provider 응답 시간이 초과됐습니다. 잠시 후 다시 시도해 주세요.",
        ),
        (
            _GENERATE,
            RuntimeError("provider 미설정"),
            503,
            "generate_provider_unavailable",
            "전략 생성 provider 를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.",
        ),
        (
            _GENERATE,
            _UnexpectedError(),
            502,
            "generate_failed",
            "전략 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.",
        ),
        (
            _NARRATIVE,
            ProviderCallError("timeout"),
            504,
            "narrative_provider_timeout",
            "전략 해설 provider 응답 시간이 초과됐습니다. 잠시 후 다시 시도해 주세요.",
        ),
        (
            _NARRATIVE,
            RuntimeError("provider 미설정"),
            503,
            "narrative_provider_unavailable",
            "전략 해설을 만들 수 없습니다. 잠시 후 다시 시도해 주세요.",
        ),
        (
            _NARRATIVE,
            _UnexpectedError(),
            502,
            "narrative_failed",
            "전략 해설 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.",
        ),
        (
            _CONVERT,
            ProviderCallError("timeout"),
            504,
            "llm_provider_timeout",
            "LLM 변환 provider 응답 시간이 초과됐습니다. 잠시 후 다시 시도해 주세요.",
        ),
        (
            _CONVERT,
            RuntimeError("provider 미설정"),
            503,
            "llm_provider_unavailable",
            "LLM 변환 provider 를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.",
        ),
        (
            _CONVERT,
            _UnexpectedError(),
            502,
            "llm_convert_failed",
            "LLM 변환에 실패했습니다. 잠시 후 다시 시도해 주세요.",
        ),
    ],
)
def test_error_body_is_verbatim(
    client: TestClient,
    endpoint: tuple[str, str, dict[str, Any] | None],
    exc: Exception,
    expected_status: int,
    expected_code: str,
    expected_message: str,
) -> None:
    client.boom.exc = exc  # type: ignore[attr-defined]

    resp = _call(client, *endpoint)

    assert resp.status_code == expected_status, resp.text
    detail = resp.json()["detail"]
    assert len(detail.pop("error_id")) == 12
    assert detail == {"code": expected_code, "detail": expected_message}


def test_narrative_not_found_passes_through_as_404(client: TestClient) -> None:
    """해설의 404 는 사다리에 먹혀 502 가 되면 안 된다."""
    client.boom.exc = StrategyNotFoundError()  # type: ignore[attr-defined]

    resp = _call(client, *_NARRATIVE)

    assert resp.status_code == 404, resp.text
    assert resp.json()["detail"]["code"] == "strategy_not_found"


def test_narrative_invalid_provider_is_422(client: TestClient) -> None:
    """provider/model 검증 실패는 서비스를 부르기 전에 422 로 나간다."""
    method, path, body = _NARRATIVE

    resp = _call(client, method, f"{path}?provider=no-such-provider&model=x", body)

    assert resp.status_code == 422, resp.text
    assert resp.json()["detail"]["code"] == "llm_model_not_available"
