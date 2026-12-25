# ParamSpace 계약 — JSONB 저장 왕복, 유전 비율 상한, v1 금지 필드, 미지 키 거부.

from __future__ import annotations

from decimal import Decimal

import pytest
from pydantic import ValidationError

from src.optimizer.schemas import DecimalField, ParamSpace


def _param_space(**overrides: object) -> dict[str, object]:
    return {
        "schema_version": 1,
        "objective_metric": "sharpe_ratio",
        "direction": "maximize",
        "max_evaluations": 9,
        "parameters": {"emaPeriod": {"kind": "integer", "min": 10, "max": 30, "step": 5}},
        **overrides,
    }


def test_decimal_field_survives_jsonb_round_trip() -> None:
    """service 는 dump 를 JSONB 에 저장하고 worker 가 다시 검증한다 — 표기까지 보존돼야 한다."""
    field = DecimalField.model_validate(
        {"kind": "decimal", "min": "0.5", "max": "2.0", "step": "0.5"}
    )

    dumped = field.model_dump(mode="json")

    # Decimal 비교는 2 와 2.0 을 같다고 보므로 문자열로 자릿수를 잰다.
    assert dumped["max"] == "2.0"
    assert DecimalField.model_validate(dumped) == field


def test_genetic_rates_accept_inclusive_upper_bound() -> None:
    """범위는 (0, 1] 이다 — 상한 1 은 정상 입력이다."""
    space = ParamSpace.model_validate(
        _param_space(schema_version=2, mutation_rate="1", crossover_rate="1")
    )

    assert space.mutation_rate == Decimal("1")
    assert space.crossover_rate == Decimal("1")


def test_crossover_rate_above_one_rejected() -> None:
    """mutation_rate 쪽 상한만 검증돼 있었다 — 형제 필드의 상한도 막혀야 한다."""
    with pytest.raises(ValidationError, match="crossover_rate must be in"):
        ParamSpace.model_validate(_param_space(schema_version=2, crossover_rate="1.01"))


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("bayesian_n_initial_random", 10),
        ("bayesian_acquisition", "EI"),
        ("population_size", 5),
        ("n_generations", 4),
        ("mutation_rate", "0.1"),
        ("crossover_rate", "0.8"),
        ("genetic_selection_method", "tournament"),
    ],
)
def test_schema_v1_names_the_forbidden_v2_field(name: str, value: object) -> None:
    """어느 필드가 문제인지 오류가 말해야 한다 — 검사 목록에서 하나가 빠지면 여기서 드러난다."""
    with pytest.raises(ValidationError) as exc_info:
        ParamSpace.model_validate(_param_space(**{name: value}))

    assert f"schema_version=1 forbids v2-only fields ['{name}']" in str(exc_info.value)


def test_unknown_param_space_key_rejected() -> None:
    """무시하고 받으면 사용자는 적용되지 않은 설정을 적용됐다고 믿는다."""
    with pytest.raises(ValidationError) as exc_info:
        ParamSpace.model_validate(_param_space(max_concurrent_evaluations=4))

    errors = exc_info.value.errors()
    assert [(e["type"], e["loc"]) for e in errors] == [
        ("extra_forbidden", ("max_concurrent_evaluations",))
    ]
