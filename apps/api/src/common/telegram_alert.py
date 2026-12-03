"""Telegram Bot API critical-alert sender (Wave 0 W2 — SlackAlertService 미러).

`common/alert.py` 의 `SlackAlertService` 와 같은 시그니처의 채널 어댑터다. 전송 규칙
(per-call client · timeout 15s · 재시도 · 503 · 비밀 안전 로깅)은 alert.py 의 ``_post_alert``
한 곳에 있고, 이 모듈은 payload 포맷과 설정 조회만 한다:
- module-level ``Semaphore(8)``: burst 시 fan-in 방지 (worker 별 8 상한). Slack 과 별도 인스턴스.
- ``_cap_context``: payload 보호 (alert.py 의 helper 재사용 — 중복 정의 회피).
- token / chat_id 미설정 → silent skip(False). raise X.

Slack 과 차이:
- Telegram Bot API ``sendMessage`` (chat_id + text). 색 필드가 없으므로 severity 는
  텍스트 prefix 이모지(🔴/🟠/🟢)로 표기.
- best-effort 정책 동일 — fan-out(Slack+Telegram 동시) 배선은 본 모듈 책임 아님
  (Orchestrator 후처리).
"""

from __future__ import annotations

import asyncio
from typing import Any, Literal

import httpx

from src.common.alert import _cap_context, _post_alert
from src.core.config import Settings

Severity = Literal["critical", "warning", "info"]
# Slack 의 _COLOR 미러 — Telegram 은 색 필드 부재라 텍스트 prefix 이모지로 표기.
_EMOJI: dict[Severity, str] = {
    "critical": "🔴",
    "warning": "🟠",
    "info": "🟢",
}

_TELEGRAM_API_BASE = "https://api.telegram.org"

# 동시 send burst 상한 — worker 프로세스별 8 (alert.py 의 _SEND_SEMAPHORE 와 별도 인스턴스).
_SEND_SEMAPHORE = asyncio.Semaphore(8)


def _format_text(
    severity: Severity,
    title: str,
    message: str,
    context: dict[str, str],
) -> str:
    """severity 이모지 + 제목 + 본문 + context k:v 를 plain text 로 조립."""
    lines = [f"{_EMOJI[severity]} [{severity}] {title}", message]
    lines.extend(f"{k}: {v}" for k, v in context.items())
    return "\n".join(lines)


class TelegramAlertService:
    """Telegram Bot API ``sendMessage`` 발송 service.

    test 시 ``client`` 주입 가능. 운영에서는 None → per-call client 생성/close.
    """

    def __init__(
        self,
        settings: Settings,
        *,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self._settings = settings
        self._client = client

    async def send(
        self,
        severity: Severity,
        title: str,
        message: str,
        context: dict[str, Any] | None = None,
    ) -> bool:
        """Telegram 메시지 발송.

        Returns True on 2xx (retry 1회 후 성공 포함), False on:
        - bot token / chat_id 미설정 (silent skip)
        - 15s timeout
        - retry 후에도 실패
        """
        token_secret = self._settings.telegram_bot_token
        chat_id = self._settings.telegram_chat_id
        if token_secret is None or not chat_id:
            return False
        token = token_secret.get_secret_value()
        if not token:  # 빈 문자열 안전망
            return False

        url = f"{_TELEGRAM_API_BASE}/bot{token}/sendMessage"
        capped_ctx = _cap_context(context)
        payload: dict[str, Any] = {
            "chat_id": chat_id,
            "text": _format_text(severity, title, message, capped_ctx),
        }

        return await _post_alert(
            self._client,
            url,
            payload,
            semaphore=_SEND_SEMAPHORE,
            channel="telegram",
            severity=severity,
            title=title,
        )


async def send_telegram_critical_alert(
    settings: Settings,
    title: str,
    message: str,
    context: dict[str, Any] | None = None,
    *,
    client: httpx.AsyncClient | None = None,
) -> bool:
    """편의 함수 — severity='critical' 고정 + client 주입 가능 (test 용)."""
    return await TelegramAlertService(settings, client=client).send(
        "critical", title, message, context
    )
