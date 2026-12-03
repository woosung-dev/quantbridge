"""strategy HTTP 라우터.

T19: rotate-webhook-secret endpoint 추가 (ownership은 StrategyService.get으로 검증).
"""

from __future__ import annotations

import asyncio
import logging
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, Response

from src.auth.dependencies import CurrentUserDep
from src.common.rate_limit import limiter
from src.core.config import settings
from src.strategy.code_generate_service import CodeGenerateService
from src.strategy.code_schemas import (
    CodeStrategyListResponse,
    CodeStrategyResponse,
    GenerateCodeStrategyRequest,
    GenerateCodeStrategyResponse,
    SaveCodeStrategyRequest,
)
from src.strategy.dependencies import (
    CodeStrategyServiceDep,
    StrategyServiceDep,
    get_code_generate_service,
)
from src.strategy.exceptions import StrategyNotFoundError
from src.strategy.http_errors import is_provider_timeout, opaque_http_error
from src.strategy.models import ParseStatus
from src.strategy.narrative.catalog import ModelNotAvailableError, resolve_override
from src.strategy.narrative.dependencies import get_generate_service
from src.strategy.narrative.generate_service import GenerateService
from src.strategy.narrative.providers import ProviderCallError
from src.strategy.narrative.schemas import (
    GenerateStrategyRequest,
    GenerateStrategyResponse,
    StrategyNarrativeResponse,
)
from src.strategy.schemas import (
    CreateStrategyRequest,
    ParsePreviewResponse,
    ParseRequest,
    StrategyBriefResponse,
    StrategyCreateResponse,
    StrategyListResponse,
    StrategyResponse,
    StrategySettings,
    UpdateStrategyRequest,
    UpdateStrategySettingsRequest,
)
from src.trading.dependencies import get_webhook_secret_service
from src.trading.schemas import WebhookRotateResponse
from src.trading.services.webhook_secret_service import WebhookSecretService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/strategies", tags=["strategies"])


@router.post("/parse")
async def parse_preview(
    data: ParseRequest,
    _current_user: CurrentUserDep,
    service: StrategyServiceDep,
) -> ParsePreviewResponse:
    return await service.parse_preview(data.pine_source)


@router.post("", status_code=201)
@limiter.limit("30/minute")
async def create_strategy(
    request: Request,  # slowapi 가 IP/key 추출에 사용
    data: CreateStrategyRequest,
    response: Response,
    current_user: CurrentUserDep,
    service: StrategyServiceDep,
) -> StrategyCreateResponse:
    """Sprint 13 Phase A.1.4: response 에 webhook_secret plaintext 1회 포함.

    Frontend 가 sessionStorage 캐시 (TTL 30분) 로 후속 Test Order Dialog 에서 재사용.
    GET / list 응답은 StrategyResponse 유지 — webhook_secret 노출 X.
    """
    return await service.create(data, owner_id=current_user.id)


@router.get("")
async def list_strategies(
    current_user: CurrentUserDep,
    service: StrategyServiceDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
    page: Annotated[
        int | None,
        Query(
            ge=1,
            deprecated=True,
            description="Deprecated: use offset (= (page-1)*limit). Sprint 6+ 제거 예정.",
        ),
    ] = None,
    parse_status: Annotated[ParseStatus | None, Query()] = None,
    is_archived: Annotated[bool, Query()] = False,
    order_by: Annotated[
        Literal["updated_at", "name", "total_return", "sharpe_ratio"], Query()
    ] = "updated_at",
    order: Annotated[Literal["asc", "desc"], Query()] = "desc",
) -> StrategyListResponse:
    # legacy 호환: page가 들어오면 offset으로 변환
    effective_offset = (page - 1) * limit if page is not None else offset
    return await service.list(
        owner_id=current_user.id,
        limit=limit,
        offset=effective_offset,
        parse_status=parse_status,
        is_archived=is_archived,
        order_by=order_by,
        order=order,
    )


@router.post("/generate")
@limiter.limit("5/minute")
async def generate_strategy(
    request: Request,
    response: Response,
    req: GenerateStrategyRequest,
    _: CurrentUserDep,
    svc: Annotated[GenerateService, Depends(get_generate_service)],
) -> GenerateStrategyResponse:
    """[ADR-041] 자연어 → 전략 생성. **저장하지 않는다.**

    ★산출물만 돌려주고 사용자가 검토한 뒤 기존 생성 흐름으로 저장한다(`convert` 선례) —
    이 엔드포인트가 DB 를 안 쥐는 이유이고, 검토 없이 저장되는 경로를 만들지 않는 이유다.
    ★판정(`is_runnable`·`unsupported`)은 LLM 이 아니라 `analyze_coverage` 가 낸다.
    """
    # ★provider/model 검증은 해설과 같이 **왕복 전에 라우터가** 한다 — 서비스 안에서 하면
    #   입력 오류(`ModelNotAvailableError`)가 `except Exception` 으로 떨어져 502 로 둔갑한다.
    try:
        effective = await asyncio.to_thread(
            resolve_override, settings, provider=req.provider, model=req.model
        )
    except ModelNotAvailableError as exc:
        raise HTTPException(
            status_code=422,
            detail={"code": "llm_model_not_available", "detail": str(exc)},
        ) from exc
    try:
        return await asyncio.to_thread(svc.generate, req, settings_override=effective)
    except RuntimeError as exc:
        if is_provider_timeout(exc):
            raise opaque_http_error(
                logger,
                504,
                "generate_provider_timeout",
                "전략 생성 provider 응답 시간이 초과됐습니다. 잠시 후 다시 시도해 주세요.",
                exc,
            ) from exc
        raise opaque_http_error(
            logger,
            503,
            "generate_provider_unavailable",
            "전략 생성 provider 를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.",
            exc,
        ) from exc
    except Exception as exc:
        raise opaque_http_error(
            logger,
            502,
            "generate_failed",
            "전략 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.",
            exc,
        ) from exc


@router.post("/code/generate")
@limiter.limit("4/minute")
async def generate_code_strategy(
    request: Request,
    response: Response,
    data: GenerateCodeStrategyRequest,
    _: CurrentUserDep,
    service: Annotated[CodeGenerateService, Depends(get_code_generate_service)],
) -> GenerateCodeStrategyResponse:
    """Python preview만 반환한다. 검토·저장·백테스트는 별도 사용자 동작이다."""
    try:
        return await asyncio.to_thread(service.generate, data)
    except ProviderCallError as exc:
        status = 502 if exc.category == "validation" else 504 if exc.category == "timeout" else 503
        raise HTTPException(
            status_code=status,
            detail={
                "code": f"code_generate_{exc.category}",
                "detail": "Python 전략 생성에 실패했습니다. 입력과 무료 API 상태를 확인해 주세요.",
                "provider_status": exc.status_code,
            },
        ) from None


@router.post("/code", status_code=201)
async def create_code_strategy(
    data: SaveCodeStrategyRequest,
    current_user: CurrentUserDep,
    service: CodeStrategyServiceDep,
) -> CodeStrategyResponse:
    return await service.create(data, owner_id=current_user.id)


@router.get("/code")
async def list_code_strategies(
    current_user: CurrentUserDep,
    service: CodeStrategyServiceDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> CodeStrategyListResponse:
    return await service.list(owner_id=current_user.id, limit=limit, offset=offset)


@router.get("/code/{strategy_id}")
async def get_code_strategy(
    strategy_id: UUID,
    current_user: CurrentUserDep,
    service: CodeStrategyServiceDep,
) -> CodeStrategyResponse:
    return await service.get(strategy_id, owner_id=current_user.id)


@router.put("/code/{strategy_id}")
async def update_code_strategy(
    strategy_id: UUID,
    data: SaveCodeStrategyRequest,
    current_user: CurrentUserDep,
    service: CodeStrategyServiceDep,
) -> CodeStrategyResponse:
    return await service.update(strategy_id, data, owner_id=current_user.id)


@router.get("/{strategy_id}")
async def get_strategy(
    strategy_id: Annotated[UUID, Path()],
    current_user: CurrentUserDep,
    service: StrategyServiceDep,
) -> StrategyResponse:
    return await service.get(strategy_id=strategy_id, owner_id=current_user.id)


@router.get("/{strategy_id}/brief")
async def get_strategy_brief(
    strategy_id: Annotated[UUID, Path()],
    current_user: CurrentUserDep,
    service: StrategyServiceDep,
) -> StrategyBriefResponse:
    """[ADR-040] 백테스트 제출 전 결정론 브리핑 — LLM 이 만든 값이 하나도 없다."""
    return await service.brief(strategy_id=strategy_id, owner_id=current_user.id)


@router.get("/{strategy_id}/brief/narrative")
@limiter.limit("10/minute")
async def get_strategy_brief_narrative(
    request: Request,
    response: Response,
    strategy_id: Annotated[UUID, Path()],
    current_user: CurrentUserDep,
    service: StrategyServiceDep,
    provider: Annotated[str | None, Query(max_length=32)] = None,
    model: Annotated[str | None, Query(max_length=128)] = None,
) -> StrategyNarrativeResponse:
    """[ADR-040] 해설 층 — **판정하지 않는다.** 실패해도 `/brief` 로 화면이 완결된다.

    ★`provider`+`model` 은 **함께** 주는 선택 파라미터다(`GET /api/v1/llm/models` 의 목록에서 고른다).
      안 주면 `LLM_PROVIDER_ORDER` 가 정한 기본이 돈다.
    ★검증은 **왕복 전에** 한다 — 폐기·오타 모델을 그대로 보내면 404 가 503 으로 둔갑해 원인이 지워진다.
    """
    try:
        effective = await asyncio.to_thread(
            resolve_override, settings, provider=provider, model=model
        )
    except ModelNotAvailableError as exc:
        raise HTTPException(
            status_code=422,
            detail={"code": "llm_model_not_available", "detail": str(exc)},
        ) from exc
    try:
        return await service.brief_narrative(
            strategy_id=strategy_id, owner_id=current_user.id, settings_override=effective
        )
    except StrategyNotFoundError:
        raise
    except RuntimeError as exc:
        # ★[BL-772] 계약 — SDK 예외 문자열을 응답에 싣지 않고 상관 ID 만 남긴다.
        if is_provider_timeout(exc):
            raise opaque_http_error(
                logger,
                504,
                "narrative_provider_timeout",
                "전략 해설 provider 응답 시간이 초과됐습니다. 잠시 후 다시 시도해 주세요.",
                exc,
            ) from exc
        raise opaque_http_error(
            logger,
            503,
            "narrative_provider_unavailable",
            "전략 해설을 만들 수 없습니다. 잠시 후 다시 시도해 주세요.",
            exc,
        ) from exc
    except Exception as exc:
        raise opaque_http_error(
            logger,
            502,
            "narrative_failed",
            "전략 해설 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.",
            exc,
        ) from exc


@router.put("/{strategy_id}")
async def update_strategy(
    data: UpdateStrategyRequest,
    strategy_id: Annotated[UUID, Path()],
    current_user: CurrentUserDep,
    service: StrategyServiceDep,
) -> StrategyResponse:
    return await service.update(strategy_id=strategy_id, owner_id=current_user.id, data=data)


@router.delete("/{strategy_id}", status_code=204)
async def delete_strategy(
    strategy_id: Annotated[UUID, Path()],
    current_user: CurrentUserDep,
    service: StrategyServiceDep,
) -> None:
    await service.delete(strategy_id=strategy_id, owner_id=current_user.id)


@router.put("/{strategy_id}/settings")
async def update_strategy_settings(
    data: UpdateStrategySettingsRequest,
    strategy_id: Annotated[UUID, Path()],
    current_user: CurrentUserDep,
    service: StrategyServiceDep,
) -> StrategyResponse:
    """Sprint 26 — Live Signal Auto-Trading prereq.

    leverage / margin_mode / position_size_pct 저장. Live Session register 시
    StrategySettings.model_validate 가 read path validation (codex G.0 P2 #4).
    """
    settings = StrategySettings(**data.model_dump())
    return await service.update_settings(
        strategy_id=strategy_id, owner_id=current_user.id, settings=settings
    )


# ── Webhook Secret Rotation (T19) ────────────────────────────────────


@router.post("/{strategy_id}/rotate-webhook-secret")
async def rotate_webhook_secret(
    strategy_id: Annotated[UUID, Path()],
    current_user: CurrentUserDep,
    strategy_svc: StrategyServiceDep,
    secret_svc: Annotated[WebhookSecretService, Depends(get_webhook_secret_service)],
) -> WebhookRotateResponse:
    """Rotate the webhook secret for a strategy.

    Ownership check via StrategyService.get (raises 404 if not owner).
    """
    # Ownership check — raises StrategyNotFoundError (404) if not owner
    await strategy_svc.get(strategy_id=strategy_id, owner_id=current_user.id)

    plaintext = await secret_svc.rotate(
        strategy_id,
        grace_period_seconds=settings.webhook_secret_grace_seconds,
    )
    webhook_url = f"/api/v1/webhooks/{strategy_id}?token={{HMAC}}"
    return WebhookRotateResponse(secret=plaintext, webhook_url=webhook_url)
