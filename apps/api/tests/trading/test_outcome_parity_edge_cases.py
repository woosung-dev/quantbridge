"""Outcome parity 비용 부호·0 손익·표본 배수의 경계 회귀 테스트."""

from __future__ import annotations

from decimal import Decimal

from src.trading.outcome_parity import (
    ParityBuckets,
    ParityObservation,
    summarize_parity,
)


def _empty_buckets() -> ParityBuckets:
    return ParityBuckets(
        expected_only_count=0,
        expected_only_gross=Decimal("0"),
        expected_only_pending_count=0,
        expected_only_failed_count=0,
        expected_only_dispatched_count=0,
        actual_only_count=0,
        actual_only_net=Decimal("0"),
        ledger_only_count=0,
        ledger_only_net=Decimal("0"),
        inferred_attribution_count=0,
    )


def test_rebate_keeps_its_sign_in_cost_rates() -> None:
    """리베이트로 net 이 gross 보다 크면 비용률은 음수다. 절댓값이면 수수료로 읽힌다."""
    summary = summarize_parity(
        [
            ParityObservation(
                expected_gross=Decimal("10"),
                actual_gross=Decimal("10"),
                actual_net=Decimal("11"),
                round_trip_notional=Decimal("1000"),
            )
        ],
        _empty_buckets(),
    )

    assert summary.cost == Decimal("1")
    assert summary.effective_cost_pct_per_leg == Decimal("-0.1")
    assert summary.effective_cost_pct_round_trip == Decimal("-0.2")


def test_zero_net_has_zero_edge_and_no_cost_to_edge_ratio() -> None:
    """비용이 gross 를 전부 먹으면 edge 는 측정된 0 이고, 비율은 분모가 없어 None 이다."""
    summary = summarize_parity(
        [
            ParityObservation(
                expected_gross=Decimal("5"),
                actual_gross=Decimal("5"),
                actual_net=Decimal("0"),
                round_trip_notional=Decimal("1000"),
            )
        ],
        _empty_buckets(),
    )

    assert summary.cost == Decimal("-5")
    assert summary.effective_cost_pct_per_leg == Decimal("0.5")
    assert summary.edge_pct_round_trip == Decimal("0")
    assert summary.cost_to_edge_ratio is None


def test_se_multiplier_scales_required_sample_size() -> None:
    """배수 3 이면 (3 * 4.0943 / 1.0238)^2 = 143.94 를 올림한 144건이 필요하다."""
    mean_net = Decimal("-1.0238")
    sd_net = Decimal("4.0943")
    nets = [mean_net + sd_net] * 13 + [mean_net - sd_net] * 13 + [mean_net]
    observations = [
        ParityObservation(
            expected_gross=Decimal("0"),
            actual_gross=Decimal("0"),
            actual_net=net,
            round_trip_notional=Decimal("0"),
        )
        for net in nets
    ]

    summary = summarize_parity(observations, _empty_buckets(), se_multiplier=Decimal("3"))

    assert summary.sample.n == 27
    assert summary.sample.required_n == 144
    assert summary.sample.sufficient is False
    # 비율 표본도 같은 관측이라 같은 배수를 받아야 한다. 한쪽만 기본값 2 로 돌면 64 가 된다.
    assert summary.ratio_sample.required_n == 144
