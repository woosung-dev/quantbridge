"""`POST /strategies/generate` 의 오류 → HTTP 매핑.

★요청이 고른 provider/model 검증 실패는 **입력 오류**다 — 해설(`/brief/narrative`)과 같이
  422 `llm_model_not_available` 로 나가야 한다. 서비스 안에서 검증하던 시절에는
  `ModelNotAvailableError(ValueError)` 가 `except Exception` 으로 떨어져 502 `generate_failed`
  (「잠시 후 다시 시도」)로 둔갑했다.
★provider 실패 응답은 [BL-772] 계약(SDK 문자열 제거 + `error_id`)을 지킨다.
"""

from __future__ import annotations

from collections.abc import Iterator

import httpx
import pytest
from fastapi.testclient import TestClient

_LEAK_MARKER = "https://api.example.test/v1 model=x req_id=req_0xDEADBEEF"


class _SdkBoomError(Exception):
    """SDK 예외를 대신하는 표지."""


@pytest.fixture(scope="module")
def app_client() -> Iterator[TestClient]:
    """DB 없이 도는 클라이언트 — 인증만 override 한다(서비스는 실제 `GenerateService`)."""
    from src.auth.dependencies import get_current_user
    from src.auth.schemas import CurrentUser
    from src.main import create_app

    app = create_app()

    async def _fake_user() -> CurrentUser:
        return CurrentUser(
            id="00000000-0000-0000-0000-000000000001",
            auth_subject="generate-error-test-subject",
            email=None,
            username=None,
            is_active=True,
        )

    app.dependency_overrides[get_current_user] = _fake_user
    client = TestClient(app, raise_server_exceptions=False)
    yield client
    app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def _reset_rate_limit() -> Iterator[None]:
    """`5/minute` 버킷을 테스트마다 비운다(`test_convert_error_leak.py` 와 같은 우회)."""
    from src.common.rate_limit import limiter

    limiter.reset()
    yield
    limiter.reset()


def _post(client: TestClient, **extra: str) -> httpx.Response:
    return client.post(
        "/api/v1/strategies/generate",
        json={"prompt": "RSI 30 아래에서 매수하는 전략", **extra},
    )


@pytest.mark.parametrize(
    "extra",
    [
        {"provider": "no-such-provider", "model": "x"},
        {"provider": "gemini"},  # 하나만 주면 안 된다
    ],
)
def test_invalid_provider_model_is_422(app_client: TestClient, extra: dict[str, str]) -> None:
    resp = _post(app_client, **extra)

    assert resp.status_code == 422, resp.text
    assert resp.json()["detail"]["code"] == "llm_model_not_available"


@pytest.mark.parametrize(
    ("exc", "expected_status", "expected_code"),
    [
        (_SdkBoomError(_LEAK_MARKER), 502, "generate_failed"),
        (
            RuntimeError(f"양쪽 provider 모두 실패 {_LEAK_MARKER}"),
            503,
            "generate_provider_unavailable",
        ),
    ],
)
def test_provider_failure_body_is_opaque(
    app_client: TestClient, exc: Exception, expected_status: int, expected_code: str
) -> None:
    from src.strategy.narrative.dependencies import get_generate_service

    class _Boom:
        def generate(self, _req: object, **_kw: object) -> object:
            raise exc

    app_client.app.dependency_overrides[get_generate_service] = _Boom  # type: ignore[attr-defined]
    try:
        resp = _post(app_client)
    finally:
        app_client.app.dependency_overrides.pop(get_generate_service)  # type: ignore[attr-defined]

    assert resp.status_code == expected_status
    assert _LEAK_MARKER not in resp.text
    assert type(exc).__name__ not in resp.text
    detail = resp.json()["detail"]
    assert detail["code"] == expected_code
    assert len(detail["error_id"]) == 12
