"""`providers.complete_json` — **어느 provider 를 쓸지는 설정이 정한다**.

★왜 이 파일이 생겼나 — 종전에는 「anthropic 우선 → gemini fallback」이 `narrative/service.py` 와
`generate_service.py` **양쪽에 복제**돼 있었다. 환경마다 가진 키가 달라서(2026-08-28 실측:
로컬 openai 200 · gemini 400 · anthropic 401 · 서버는 셋 다 비어 있음) 순서를 설정으로 뺐다.

여기서 잠그는 것 넷.
 ⑴ 순서를 **설정이** 정한다. 하나만 적으면 그 provider 만 쓴다.
 ⑵ **키 없는 provider 는 건너뛴다** — 설정에 적혀 있어도 시도조차 안 한다.
 ⑶ 세 provider 가 **전부 스키마를 강제**한다(빠지면 조용히 「프롬프트로 부탁하기」로 후퇴).
 ⑷ [BL-772] — provider 예외 문자열이 호출자에게 **안 샌다**.
"""

from __future__ import annotations

import json
from types import SimpleNamespace
from typing import Any
from unittest.mock import Mock

import pytest
from pydantic import SecretStr

from src.strategy.narrative import providers as P

SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {"summary": {"type": "string"}, "n": {"type": "integer"}},
    "required": ["summary", "n"],
}
PAYLOAD = {"summary": "ok", "n": 1}


def settings(order: str, **keys: str | None) -> Any:
    return SimpleNamespace(
        llm_provider_order=order,
        anthropic_api_key=SecretStr(keys["anthropic"]) if keys.get("anthropic") else None,
        openai_api_key=SecretStr(keys["openai"]) if keys.get("openai") else None,
        gemini_api_key=SecretStr(keys["gemini"]) if keys.get("gemini") else None,
        anthropic_model="claude-sonnet-4-6",
        openai_model="gpt-4.1-mini",
        gemini_model="gemini-3.7-flash",
    )


# ── 스텁 ─────────────────────────────────────────────────────────────────────
def stub_anthropic(monkeypatch, captured: dict, *, fail: str | None = None, tool: bool = True):
    class _M:
        def create(self, **kw):
            captured.update(kw)
            if fail:
                raise RuntimeError(fail)
            block = (
                SimpleNamespace(type="tool_use", name=kw["tools"][0]["name"], input=PAYLOAD)
                if tool
                else SimpleNamespace(type="text", text="설명드리자면...")
            )
            return SimpleNamespace(content=[block])

    monkeypatch.setattr(P.anthropic, "Anthropic", lambda api_key: SimpleNamespace(messages=_M()))


def stub_openai(monkeypatch, captured: dict, *, fail: str | None = None, finish: str = "stop"):
    class _C:
        def create(self, **kw):
            captured.update(kw)
            if fail:
                raise RuntimeError(fail)
            msg = SimpleNamespace(content=json.dumps(PAYLOAD))
            return SimpleNamespace(
                choices=[SimpleNamespace(message=msg, finish_reason=finish)],
                usage=SimpleNamespace(prompt_tokens=11, completion_tokens=7),
            )

    monkeypatch.setattr(
        P, "OpenAI", lambda api_key: SimpleNamespace(chat=SimpleNamespace(completions=_C()))
    )


def stub_gemini(monkeypatch, captured: dict, *, fail: str | None = None):
    class _M:
        def generate_content(self, **kw):
            captured.update(kw)
            if fail:
                raise RuntimeError(fail)
            return SimpleNamespace(text=json.dumps(PAYLOAD))

    monkeypatch.setattr(P.genai, "Client", lambda **kwargs: SimpleNamespace(models=_M()))


def call(st) -> P.JsonCompletion:
    return P.complete_json(st, system="s", user="u", schema=SCHEMA, tool_name="t")


# ── ⑴ 순서를 설정이 정한다 ───────────────────────────────────────────────────
@pytest.mark.parametrize(
    ("order", "expected"),
    [
        ("openai", "openai"),
        ("gemini", "gemini"),
        ("anthropic", "anthropic"),
        ("gemini,openai", "gemini"),
        ("openai,anthropic", "openai"),
    ],
)
def test_configured_order_decides_which_provider_answers(monkeypatch, order, expected):
    cap: dict[str, Any] = {}
    stub_anthropic(monkeypatch, cap)
    stub_openai(monkeypatch, cap)
    stub_gemini(monkeypatch, cap)
    assert call(settings(order, anthropic="k", openai="k", gemini="k")).provider == expected


def test_single_entry_means_no_fallback(monkeypatch):
    """★하나만 적으면 그것만 쓴다 — 실패해도 다른 provider 로 안 넘어간다."""
    cap: dict[str, Any] = {}
    stub_openai(monkeypatch, cap, fail="boom")
    stub_anthropic(monkeypatch, cap)  # 살아 있지만 순서에 없다
    with pytest.raises(RuntimeError):
        call(settings("openai", openai="k", anthropic="k"))


def test_unknown_names_are_ignored_not_fatal(monkeypatch):
    """오타가 전체를 막으면 안 된다."""
    cap: dict[str, Any] = {}
    stub_openai(monkeypatch, cap)
    assert P.provider_order(settings("opnai,openai")) == ["openai"]
    assert call(settings("opnai,openai", openai="k")).provider == "openai"


@pytest.mark.parametrize("order", ["", " , ", "opnai,claud"])
@pytest.mark.parametrize("consumer", ["completion", "generate", "narrative", "convert"])
def test_disabled_order_never_constructs_provider_clients(monkeypatch, order, consumer):
    """키가 남아 있어도 빈 설정·오타만 있는 설정은 모든 LLM 소비자에서 호출 0회다."""
    from src.strategy.convert.schemas import ConvertIndicatorRequest
    from src.strategy.convert.service import ConvertService
    from src.strategy.narrative.generate_service import GenerateService
    from src.strategy.narrative.schemas import GenerateStrategyRequest
    from src.strategy.narrative.service import NarrativeService

    client = Mock(side_effect=AssertionError("비활성화된 provider 를 생성했습니다"))
    monkeypatch.setattr(P.anthropic, "Anthropic", client)
    monkeypatch.setattr(P, "OpenAI", client)
    monkeypatch.setattr(P.genai, "Client", client)
    st = settings(order, anthropic="k", openai="k", gemini="k")
    assert P.provider_order(st) == []
    assert P.available_providers(st) == []

    with pytest.raises(RuntimeError, match="사용 가능한 LLM provider"):
        if consumer == "completion":
            call(st)
        elif consumer == "generate":
            GenerateService(st).generate(
                GenerateStrategyRequest(prompt="RSI 과매도 반전 전략을 만드세요")
            )
        elif consumer == "narrative":
            NarrativeService(st).explain(source='strategy("A")', facts={}, source_hash="h" * 64)
        else:
            ConvertService(st).convert(ConvertIndicatorRequest(code='indicator("A")'))

    client.assert_not_called()


# ── ⑵ 키 없는 provider 는 건너뛴다 ───────────────────────────────────────────
def test_provider_without_key_is_skipped_entirely(monkeypatch):
    """★설정에 적혀 있어도 **시도조차 안 한다**. 시도하면 무의미한 401 지연이 붙는다."""
    cap: dict[str, Any] = {}
    tried: list[str] = []
    monkeypatch.setattr(P.anthropic, "Anthropic", lambda api_key: tried.append("anthropic"))
    stub_openai(monkeypatch, cap)

    st = settings("anthropic,openai", openai="k")  # anthropic 키 없음
    assert P.available_providers(st) == ["openai"]
    assert call(st).provider == "openai"
    assert tried == [], "키 없는 provider 를 시도했다"


def test_no_key_anywhere_names_what_to_set():
    with pytest.raises(RuntimeError, match="LLM_PROVIDER_ORDER"):
        call(settings("anthropic,openai,gemini"))


# ── ⑶ 세 provider 전부 스키마를 강제한다 ─────────────────────────────────────
def test_anthropic_pins_tool_choice(monkeypatch):
    cap: dict[str, Any] = {}
    stub_anthropic(monkeypatch, cap)
    call(settings("anthropic", anthropic="k"))
    assert cap["tool_choice"] == {"type": "tool", "name": "t"}
    assert cap["tools"][0]["input_schema"]["required"] == ["summary", "n"]


def test_openai_uses_structured_outputs_strict(monkeypatch):
    cap: dict[str, Any] = {}
    stub_openai(monkeypatch, cap)
    call(settings("openai", openai="k"))
    rf = cap["response_format"]
    assert rf["type"] == "json_schema"
    assert rf["json_schema"]["strict"] is True
    # ★strict 는 모든 object 에 additionalProperties:false 와 전체 required 를 요구한다.
    assert rf["json_schema"]["schema"]["additionalProperties"] is False


def test_gemini_uses_json_schema_without_openapi_schema_conversion(monkeypatch):
    cap: dict[str, Any] = {}
    stub_gemini(monkeypatch, cap)
    call(settings("gemini", gemini="k"))
    assert cap["config"].response_mime_type == "application/json"
    assert cap["config"].response_json_schema == SCHEMA
    assert cap["config"].response_schema is None


def test_gemini_json_schema_wire_preserves_strict_properties_without_network(monkeypatch):
    """실제 SDK 직렬화를 MockTransport로 검사한다. 외부 HTTP는 발생하지 않는다."""
    import httpx

    from src.strategy.code_generate_prompt import CODE_GENERATION_SCHEMA

    captured = []

    def handle(request):
        captured.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {"parts": [{"text": json.dumps(PAYLOAD)}], "role": "model"},
                        "finishReason": "STOP",
                    }
                ],
                "modelVersion": "offline-gemini-version",
            },
        )

    transport = httpx.MockTransport(handle)
    create_client = P.genai.Client

    def offline_client(**kwargs):
        options = kwargs["http_options"]
        kwargs["http_options"] = options.model_copy(
            update={"client_args": {"transport": transport}}
        )
        return create_client(**kwargs)

    monkeypatch.setattr(P.genai, "Client", offline_client)
    result = P.complete_json(
        settings("gemini", gemini="offline-test-only-key"),
        system="공개 실행 계약",
        user="실행 Python을 생성하세요",
        schema=CODE_GENERATION_SCHEMA,
        tool_name="emit_python_code_strategy",
        max_output_tokens=16384,
        timeout_seconds=180,
    )
    assert result.payload == PAYLOAD
    assert result.actual_model == "offline-gemini-version"
    assert len(captured) == 1
    generation = captured[0]["generationConfig"]
    assert generation["responseJsonSchema"] == CODE_GENERATION_SCHEMA
    assert generation["responseJsonSchema"]["additionalProperties"] is False
    assert generation["responseMimeType"] == "application/json"
    assert "responseSchema" not in generation
    assert "additional_properties" not in json.dumps(captured[0])
    assert "property_ordering" not in json.dumps(captured[0])


def test_gemini_quota_failure_does_not_call_paid_providers(monkeypatch):
    """Gemini 단일 설정의 429는 한 번 실패하며 남은 키로 우회하지 않는다."""
    from google.genai.errors import ClientError

    monkeypatch.setenv("GOOGLE_GENAI_USE_ENTERPRISE", "true")
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "true")
    generate = Mock(
        side_effect=ClientError(
            429, {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "message": "quota"}}
        )
    )
    client = Mock(return_value=SimpleNamespace(models=SimpleNamespace(generate_content=generate)))
    paid = Mock(side_effect=AssertionError("Gemini 실패 뒤 유료 provider를 호출했습니다"))
    monkeypatch.setattr(P.genai, "Client", client)
    monkeypatch.setattr(P, "OpenAI", paid)
    monkeypatch.setattr(P.anthropic, "Anthropic", paid)

    with pytest.raises(RuntimeError):
        call(settings("gemini", gemini="k", openai="k", anthropic="k"))

    generate.assert_called_once()
    client.assert_called_once()
    kwargs = client.call_args.kwargs
    assert kwargs["enterprise"] is False
    assert kwargs["vertexai"] is False
    assert kwargs["http_options"].retry_options.attempts == 1
    paid.assert_not_called()


def test_gemini_reports_actual_model_thinking_usage_and_explicit_request_budget(monkeypatch):
    response = SimpleNamespace(
        text=json.dumps(PAYLOAD),
        model_version="actual-gemini-model",
        usage_metadata=SimpleNamespace(
            prompt_token_count=23,
            candidates_token_count=11,
            thoughts_token_count=9,
            total_token_count=43,
        ),
    )
    generate = Mock(return_value=response)
    client = Mock(return_value=SimpleNamespace(models=SimpleNamespace(generate_content=generate)))
    monkeypatch.setattr(P.genai, "Client", client)
    result = P.complete_json(
        settings("gemini", gemini="k"),
        system="s",
        user="u",
        schema=SCHEMA,
        tool_name="t",
        max_output_tokens=16384,
        timeout_seconds=180,
    )
    assert result.actual_model == "actual-gemini-model"
    assert result.usage_known is True
    assert (result.reported_input_tokens, result.reported_output_tokens) == (23, 11)
    assert (
        result.input_tokens,
        result.output_tokens,
        result.thinking_tokens,
        result.total_tokens,
    ) == (23, 11, 9, 43)
    assert client.call_args.kwargs["http_options"].timeout == 180000
    assert client.call_args.kwargs["http_options"].retry_options.attempts == 1
    assert generate.call_args.kwargs["config"].max_output_tokens == 16384
    assert generate.call_args.kwargs["config"].temperature is None
    assert generate.call_args.kwargs["config"].thinking_config is None
    generate.assert_called_once()


def test_missing_gemini_usage_is_not_claimed_as_reported_zero(monkeypatch):
    cap: dict[str, Any] = {}
    stub_gemini(monkeypatch, cap)
    result = call(settings("gemini", gemini="k"))
    assert result.usage_known is False
    assert result.actual_model is None
    assert result.thinking_tokens is None and result.total_tokens is None


@pytest.mark.parametrize("reason", ["MAX_TOKENS", "SAFETY", "BLOCKLIST"])
def test_incomplete_finish_preserves_safe_usage_and_closes_client(monkeypatch, reason):
    response = SimpleNamespace(
        text=json.dumps(PAYLOAD),
        model_version="actual-gemini-model",
        candidates=[SimpleNamespace(finish_reason=reason)],
        usage_metadata=SimpleNamespace(
            prompt_token_count=23,
            candidates_token_count=11,
            thoughts_token_count=9,
            total_token_count=43,
        ),
    )
    close = Mock()
    client = SimpleNamespace(
        models=SimpleNamespace(generate_content=Mock(return_value=response)), close=close
    )
    monkeypatch.setattr(P.genai, "Client", lambda **kw: client)
    with pytest.raises(P.ProviderCallError) as error:
        call(settings("gemini", gemini="k"))
    assert error.value.category == "validation"
    assert error.value.metadata == {
        "actual_model": "actual-gemini-model",
        "finish_reason": reason,
        "input_tokens": 23,
        "output_tokens": 11,
        "reported_input_tokens": 23,
        "reported_output_tokens": 11,
        "thinking_tokens": 9,
        "total_tokens": 43,
        "usage_known": True,
    }
    assert "payload" not in error.value.metadata and "response" not in error.value.metadata
    close.assert_called_once()


@pytest.mark.parametrize("text", ["", "invalid JSON", "[]"])
def test_invalid_response_preserves_reported_usage_and_closes_client(monkeypatch, text):
    close = Mock()
    response = SimpleNamespace(
        text=text,
        model_version="actual-gemini-model",
        candidates=[SimpleNamespace(finish_reason="STOP")],
        usage_metadata=SimpleNamespace(prompt_token_count=23, candidates_token_count=11),
    )
    client = SimpleNamespace(
        models=SimpleNamespace(generate_content=Mock(return_value=response)), close=close
    )
    monkeypatch.setattr(P.genai, "Client", lambda **kw: client)
    with pytest.raises(P.ProviderCallError) as error:
        call(settings("gemini", gemini="k"))
    assert error.value.metadata["usage_known"] is True
    assert error.value.metadata["input_tokens"] == 23
    assert error.value.metadata["output_tokens"] == 11
    close.assert_called_once()


def test_gemini_client_closes_after_sdk_error(monkeypatch):
    close = Mock()
    generate = Mock(side_effect=TimeoutError("test-secret-must-not-appear"))
    client = SimpleNamespace(models=SimpleNamespace(generate_content=generate), close=close)
    monkeypatch.setattr(P.genai, "Client", lambda **kw: client)
    with pytest.raises(P.ProviderCallError):
        call(settings("gemini", gemini="k"))
    close.assert_called_once()


@pytest.mark.parametrize("finish", ["STOP", "MAX_TOKENS"])
def test_partial_gemini_usage_preserves_each_reported_field(monkeypatch, finish):
    response = SimpleNamespace(
        text=json.dumps(PAYLOAD),
        candidates=[SimpleNamespace(finish_reason=finish)],
        usage_metadata=SimpleNamespace(
            prompt_token_count=23, candidates_token_count=None, total_token_count=23
        ),
    )
    monkeypatch.setattr(
        P.genai,
        "Client",
        lambda **kw: SimpleNamespace(
            models=SimpleNamespace(generate_content=lambda **kw: response)
        ),
    )
    if finish == "STOP":
        result = call(settings("gemini", gemini="k"))
        assert result.usage_known is False
        assert (result.input_tokens, result.output_tokens) == (23, 0)
        assert (result.reported_input_tokens, result.reported_output_tokens) == (23, None)
    else:
        with pytest.raises(P.ProviderCallError) as error:
            call(settings("gemini", gemini="k"))
        assert error.value.metadata["usage_known"] is False
        assert error.value.metadata["reported_input_tokens"] == 23
        assert error.value.metadata["reported_output_tokens"] is None
        assert error.value.metadata["total_tokens"] == 23


@pytest.mark.parametrize(
    "code,category",
    [
        (403, "forbidden"),
        (404, "not_found"),
        (429, "rate_limited"),
        (400, "validation"),
        (408, "timeout"),
        (504, "timeout"),
    ],
)
def test_sdk_failure_metadata_is_safe_and_preserves_status(monkeypatch, caplog, code, category):
    from google.genai.errors import ClientError

    leaked = "temporary-test-secret-must-not-appear"
    generate = Mock(side_effect=ClientError(code, {"error": {"code": code, "message": leaked}}))
    monkeypatch.setattr(
        P.genai,
        "Client",
        Mock(return_value=SimpleNamespace(models=SimpleNamespace(generate_content=generate))),
    )
    with pytest.raises(P.ProviderCallError) as error:
        call(settings("gemini", gemini="k"))
    assert (error.value.category, error.value.status_code) == (category, code)
    assert leaked not in str(error.value) + caplog.text
    assert all(record.exc_info is None for record in caplog.records)
    generate.assert_called_once()


@pytest.mark.parametrize(
    "message,diagnostic,reason",
    [
        ("API key not valid: private-test-value", "api_key_invalid", "API_KEY_INVALID"),
        (
            "Invalid responseSchema additional_properties: private-test-value",
            "schema_invalid",
            None,
        ),
        ("Billing must be enabled for private-test-value", "billing_required", "BILLING_DISABLED"),
        ("Model private-test-value is not supported", "model_unsupported", None),
        ("Private details private-test-value", "unknown_validation", None),
    ],
)
def test_sdk_diagnostic_only_preserves_allowlisted_enums(
    monkeypatch, caplog, message, diagnostic, reason
):
    from google.genai.errors import ClientError

    exc = ClientError(
        400,
        {
            "error": {
                "code": 400,
                "message": message,
                "details": [
                    {
                        "@type": "type.googleapis.com/google.rpc.ErrorInfo",
                        "reason": reason or "private-test-value",
                        "metadata": {
                            "key": "private-test-value",
                            "consumer": "projects/private-test-value",
                        },
                    }
                ],
            }
        },
    )
    client = SimpleNamespace(models=SimpleNamespace(generate_content=Mock(side_effect=exc)))
    monkeypatch.setattr(P.genai, "Client", lambda **kw: client)
    with pytest.raises(P.ProviderCallError) as error:
        call(settings("gemini", gemini="offline-test-only-key"))
    assert error.value.metadata == {"diagnostic": diagnostic, "error_reason": reason}
    observed = json.dumps(error.value.metadata) + str(error.value) + caplog.text
    assert "private-test-value" not in observed
    assert all(record.exc_info is None for record in caplog.records)


def test_timeout_is_separate_from_provider_unavailability(monkeypatch, caplog):
    import httpx

    generate = Mock(side_effect=httpx.ReadTimeout("temporary-test-secret-must-not-appear"))
    monkeypatch.setattr(
        P.genai,
        "Client",
        Mock(return_value=SimpleNamespace(models=SimpleNamespace(generate_content=generate))),
    )
    with pytest.raises(P.ProviderCallError) as error:
        call(settings("gemini", gemini="k"))
    assert error.value.category == "timeout"
    assert "temporary-test-secret" not in caplog.text + str(error.value)


@pytest.mark.parametrize("sdk", ["anthropic", "openai"])
def test_sdk_api_timeout_is_classified_as_timeout(sdk):
    """Anthropic·OpenAI 의 `APITimeoutError` 는 httpx 하위가 아니고 상태 코드도 없다.

    명시 분류가 없으면 「unavailable」로 접혀 라우터가 504 대신 503 을 낸다.
    """
    import anthropic
    import httpx
    import openai

    module = anthropic if sdk == "anthropic" else openai
    exc = module.APITimeoutError(request=httpx.Request("POST", "https://example.test"))
    assert P._safe_failure(exc).category == "timeout"


def test_strict_helper_fills_nested_objects():
    """중첩 object/array 까지 채워야 한다 — 하나라도 빠지면 OpenAI 가 400 을 준다."""
    nested = {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "items": {"type": "object", "properties": {"a": {"type": "string"}}},
            }
        },
    }
    out = P._strict(nested)
    assert out["additionalProperties"] is False
    assert out["properties"]["items"]["items"]["additionalProperties"] is False
    assert out["properties"]["items"]["items"]["required"] == ["a"]
    # 원본을 훼손하지 않는다 — 같은 스키마를 다른 provider 도 쓴다.
    assert "additionalProperties" not in nested


# ── ⑷ [BL-772] 예외 문자열 미반사 ────────────────────────────────────────────
def test_provider_exception_strings_do_not_reach_the_caller(monkeypatch):
    leak = "https://api.openai.com/v1/chat request_id=req_LEAK sk-proj-SECRET"
    cap: dict[str, Any] = {}
    stub_openai(monkeypatch, cap, fail=leak)
    stub_gemini(monkeypatch, cap, fail=leak)

    with pytest.raises(RuntimeError) as ei:
        call(settings("openai,gemini", openai="k", gemini="k"))
    msg = str(ei.value)
    for frag in ("api.openai.com", "request_id", "req_LEAK", "sk-proj"):
        assert frag not in msg, f"{frag} 가 샜다"


def test_fallback_moves_on_after_failure(monkeypatch):
    """앞이 죽으면 뒤로 넘어간다 (양성 대조 — 위 단언이 「항상 실패해서」가 아님을 증명)."""
    cap: dict[str, Any] = {}
    stub_openai(monkeypatch, cap, fail="boom")
    stub_gemini(monkeypatch, cap)
    assert call(settings("openai,gemini", openai="k", gemini="k")).provider == "gemini"


def test_completion_preserves_actual_provider_usage(monkeypatch) -> None:
    cap: dict[str, Any] = {}
    stub_openai(monkeypatch, cap)

    completion = call(settings("openai", openai="k"))

    assert completion.provider == "openai"
    assert (completion.input_tokens, completion.output_tokens) == (11, 7)


def test_truncated_openai_response_is_a_failure_not_partial_json(monkeypatch):
    """★길이 상한에서 잘린 응답을 성공으로 내면 화면이 반쪽 해설을 진짜로 그린다."""
    cap: dict[str, Any] = {}
    stub_openai(monkeypatch, cap, finish="length")
    with pytest.raises(RuntimeError):
        call(settings("openai", openai="k"))


def test_anthropic_without_tool_block_is_a_failure(monkeypatch):
    cap: dict[str, Any] = {}
    stub_anthropic(monkeypatch, cap, tool=False)
    with pytest.raises(RuntimeError):
        call(settings("anthropic", anthropic="k"))


def test_empty_openai_content_is_a_failure_and_falls_back(monkeypatch):
    """거절로 빈 본문을 받으면 실패하고 다음 provider를 시도한다."""

    class _C:
        def create(self, **kw):
            msg = SimpleNamespace(content=None, refusal="I can't help with that")
            return SimpleNamespace(choices=[SimpleNamespace(message=msg, finish_reason="stop")])

    monkeypatch.setattr(
        P, "OpenAI", lambda api_key: SimpleNamespace(chat=SimpleNamespace(completions=_C()))
    )
    with pytest.raises(RuntimeError):
        call(settings("openai", openai="k"))

    cap: dict[str, Any] = {}
    stub_gemini(monkeypatch, cap)
    assert call(settings("openai,gemini", openai="k", gemini="k")).provider == "gemini"


def test_empty_gemini_text_is_a_failure(monkeypatch):
    """안전 필터 등으로 본문이 비어 있으면 빈 객체를 성공으로 반환하지 않는다."""

    class _M:
        def generate_content(self, **kw):
            return SimpleNamespace(text=None)

    monkeypatch.setattr(P.genai, "Client", lambda **kwargs: SimpleNamespace(models=_M()))
    with pytest.raises(RuntimeError):
        call(settings("gemini", gemini="k"))


# ── ⑸ 기본값은 모든 외부 LLM 호출을 끈다 (2026-10-20 사용자 결정) ────────────
def test_default_provider_order_disables_all_external_clients(monkeypatch) -> None:
    """★`Settings()` 를 만들지 않고 **Field 기본값**을 직접 읽는다.

    인스턴스를 만들면 그 결과가 `.env`·환경변수에 따라 달라져 **주변 환경이 판정을 정한다**
    (같은 병으로 이 회차에 CI 가 한 번 빨갛게 됐다). 재려는 것은 「레포가 선언한 기본」이다.
    키가 남아 있어도 기본값에서는 SDK를 생성하지 않는다.
    """
    from src.core.config import Settings

    default = Settings.model_fields["llm_provider_order"].default
    assert default == ""
    client = Mock(side_effect=AssertionError("기본 설정에서 외부 SDK를 생성했습니다"))
    monkeypatch.setattr(P.anthropic, "Anthropic", client)
    monkeypatch.setattr(P, "OpenAI", client)
    monkeypatch.setattr(P.genai, "Client", client)
    with pytest.raises(RuntimeError, match="LLM_PROVIDER_ORDER"):
        call(settings(default, anthropic="k", openai="k", gemini="k"))
    client.assert_not_called()
