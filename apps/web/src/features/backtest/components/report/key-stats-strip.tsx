"use client";

// 01 요약 — variant-c "성과 요약" 이식. 공용 .kpi-row/.kpi 를 소비한다.
// 프로토타입 variant-c.html:1142-1170 의 4 KPI(총 수익률/순손익/최대 낙폭/샤프 지수) 구조.
// 미터 바(.meter)는 정규화 기준이 스키마로 뒷받침되지 않아 그리지 않는다(S6~S8 kpi-row 선례,
// LESSON-039 Surface Trust). foot 문구는 전부 스키마가 받치는 값(연환산·수수료·회복일)만 쓴다.

import type { ReactNode } from "react";

import type { BacktestConfig, BacktestMetricsOut } from "@/features/backtest/schemas";
import { describeSharpe } from "@/features/backtest/sharpe-convention";
import { formatCurrency, formatPercent } from "@/features/backtest/utils";

import { buildMddCaption } from "@/features/backtest/components/charts/mdd-caption";

interface KeyStatsStripProps {
  metrics: BacktestMetricsOut;
  config?: BacktestConfig | null;
}

type Tone = "pos" | "neg" | "neutral";

function toneClass(tone: Tone): string {
  return tone === "pos"
    ? "kpi-value mono pos"
    : tone === "neg"
      ? "kpi-value mono neg"
      : "kpi-value mono";
}

/** 부호는 인쇄된 숫자를 따른다 — 0 으로 찍히는 값에 「-0.00」「+0.00」을 붙이지 않는다. */
function withSign(v: number, printed: string): string {
  if (!/[1-9]/.test(printed)) return printed.replace("-", "");
  return v > 0 ? `+${printed}` : printed;
}

export function signedPct(v: number, digits = 2): string {
  return withSign(v, formatPercent(v, digits));
}

export function signedCurrency(v: number): string {
  return withSign(v, formatCurrency(v));
}

function KpiCard({
  label,
  value,
  tone = "neutral",
  foot,
  testId,
}: {
  label: string;
  value: string;
  tone?: Tone;
  foot?: ReactNode;
  testId?: string;
}) {
  return (
    <li className="card kpi">
      <p className="kpi-label">{label}</p>
      <p className={toneClass(tone)} data-testid={testId}>
        {value}
      </p>
      {foot ? <p className="kpi-foot">{foot}</p> : null}
    </li>
  );
}

export function KeyStatsStrip({ metrics: m, config }: KeyStatsStripProps) {
  const totalReturn = m.total_return;
  const returnTone: Tone = totalReturn > 0 ? "pos" : totalReturn < 0 ? "neg" : "neutral";

  const netAbs = m.net_profit_abs ?? null;
  const totalFees = m.total_fees ?? null;

  const recoveryDays = m.excursion_stats?.max_drawdown_recovery_days ?? null;
  const sharpe = describeSharpe(m.sharpe_convention, m.sharpe_ratio);
  // [BL-862] 색 규칙 하나 — 「부호가 의미를 갖는 값에만」 색을 싣는다. 최대 낙폭은 항상 음수라
  // 빨강이 정보를 0 나르고(중립), 샤프의 부호는 이 실행의 가장 중요한 신호다(부호색).
  const sharpeTone: Tone =
    sharpe.isUnavailable || m.sharpe_ratio == null
      ? "neutral"
      : m.sharpe_ratio > 0
        ? "pos"
        : m.sharpe_ratio < 0
          ? "neg"
          : "neutral";

  const mddCaption = buildMddCaption({
    leverage: config?.leverage ?? 1,
    mddBelowCapital: m.max_drawdown < -1,
    mddExceedsCapital: m.mdd_exceeds_capital ?? null,
    liquidationOccurred: m.liquidation_occurred ?? null,
  });

  return (
    <ul className="kpi-row m-0 list-none p-0" aria-label="성과 요약" data-testid="key-stats-strip">
      <KpiCard
        label="총 수익률"
        value={signedPct(totalReturn)}
        tone={returnTone}
        testId="kpi-total-return"
        foot={
          m.annual_return_pct != null ? (
            <>
              연환산 <span className="mono">{signedPct(m.annual_return_pct)}</span>
            </>
          ) : (
            "수수료·슬리피지 반영 후"
          )
        }
      />
      <KpiCard
        label="순손익"
        value={netAbs != null ? `${signedCurrency(netAbs)}` : signedPct(totalReturn)}
        tone={netAbs != null ? (netAbs >= 0 ? "pos" : "neg") : returnTone}
        testId="kpi-net-profit"
        foot={
          totalFees != null ? (
            <>
              USDT · 수수료 <span className="mono neg">{signedCurrency(-Math.abs(totalFees))}</span>{" "}
              반영
            </>
          ) : (
            "USDT · 순(net) 기준"
          )
        }
      />
      <KpiCard
        label="최대 낙폭"
        value={signedPct(m.max_drawdown)}
        tone="neutral"
        testId="kpi-max-drawdown"
        foot={
          recoveryDays != null ? (
            <>
              회복 <span className="mono">{Math.round(recoveryDays)}일</span>
            </>
          ) : (
            (mddCaption ?? "종가 기준")
          )
        }
      />
      <KpiCard
        label="샤프 지수"
        value={sharpe.display}
        tone={sharpeTone}
        testId="kpi-sharpe"
        foot={sharpe.foot}
      />
    </ul>
  );
}
