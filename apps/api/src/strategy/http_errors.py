"""strategy 라우터 공용 HTTP 오류 — LLM 엔드포인트의 [BL-772] 불투명 오류 계약."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from uuid import uuid4

from fastapi import HTTPException

from src.strategy.narrative.providers import ProviderCallError


def opaque_http_error(
    logger: logging.Logger, status_code: int, code: str, message: str, exc: Exception
) -> HTTPException:
    """[BL-772] 예외 상세를 응답에서 지우고 **로그와 잇는 상관 ID** 만 남긴다.

    ★지우기만 하면 사용자 문의를 추적할 수 없다 — `error_id` 가 그 대가를 상쇄한다.
    본문 모양은 레포 관례(`common/exceptions.AppException`)와 같은 `{"code", "detail"}` 이다.
    ★`logger` 는 호출한 라우터의 것이다 — 로그 레코드의 logger 이름을 옮기기 전과 같게 둔다.
    """
    error_id = uuid4().hex[:12]
    logger.exception("%s error_id=%s exc_type=%s", code, error_id, type(exc).__name__)
    return HTTPException(
        status_code=status_code,
        detail={"code": code, "detail": message, "error_id": error_id},
    )


def is_provider_timeout(exc: Exception) -> bool:
    """provider 가 시간 안에 답하지 않았는가 — 503(쓸 수 없음)과 504(늦음)를 가른다.

    ★`complete_json` 은 마지막 provider 의 실패 분류를 던진다. 앞 provider 가 timeout 이어도
    마지막이 `unavailable` 이면 503 이다.
    """
    return isinstance(exc, ProviderCallError) and exc.category == "timeout"


@dataclass(frozen=True)
class LlmErrorBodies:
    """LLM 엔드포인트 하나의 오류별 `(code, 문구)`."""

    timeout: tuple[str, str]
    unavailable: tuple[str, str]
    failed: tuple[str, str]


def llm_http_error(logger: logging.Logger, bodies: LlmErrorBodies, exc: Exception) -> HTTPException:
    """LLM 왕복 예외 → 504(늦음) · 503(쓸 수 없음 = 그 밖의 `RuntimeError`) · 502(나머지).

    ★`logger.exception` 이 활성 예외를 읽으므로 `except` 블록 안에서 부른다.
    """
    if is_provider_timeout(exc):
        return opaque_http_error(logger, 504, *bodies.timeout, exc)
    if isinstance(exc, RuntimeError):
        return opaque_http_error(logger, 503, *bodies.unavailable, exc)
    return opaque_http_error(logger, 502, *bodies.failed, exc)
