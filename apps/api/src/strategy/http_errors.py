"""strategy 라우터 공용 HTTP 오류 — LLM 엔드포인트의 [BL-772] 불투명 오류 계약."""

from __future__ import annotations

import logging
from uuid import uuid4

from fastapi import HTTPException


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
