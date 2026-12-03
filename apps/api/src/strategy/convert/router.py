# POST /api/v1/strategies/convert-indicator — indicator → strategy 변환
from __future__ import annotations

import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from src.auth.dependencies import CurrentUserDep
from src.common.rate_limit import limiter
from src.strategy.convert.dependencies import get_convert_service
from src.strategy.convert.schemas import ConvertIndicatorRequest, ConvertIndicatorResponse
from src.strategy.convert.service import ConvertService
from src.strategy.http_errors import is_provider_timeout, opaque_http_error

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/strategies", tags=["indicator-convert"])


@router.post("/convert-indicator")
@limiter.limit("5/minute")
def convert_indicator(
    request: Request,
    req: ConvertIndicatorRequest,
    response: Response,
    _: CurrentUserDep,
    svc: Annotated[ConvertService, Depends(get_convert_service)],
) -> ConvertIndicatorResponse:
    try:
        return svc.convert(req)
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail={"code": "convert_invalid_strategy", "detail": str(exc)},
        ) from exc
    except RuntimeError as exc:
        if is_provider_timeout(exc):
            raise opaque_http_error(
                logger,
                504,
                "llm_provider_timeout",
                "LLM 변환 provider 응답 시간이 초과됐습니다. 잠시 후 다시 시도해 주세요.",
                exc,
            ) from exc
        raise opaque_http_error(
            logger,
            503,
            "llm_provider_unavailable",
            "LLM 변환 provider 를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.",
            exc,
        ) from exc
    except Exception as exc:
        raise opaque_http_error(
            logger,
            502,
            "llm_convert_failed",
            "LLM 변환에 실패했습니다. 잠시 후 다시 시도해 주세요.",
            exc,
        ) from exc
