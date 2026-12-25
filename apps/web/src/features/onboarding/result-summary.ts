// 온보딩 4단계의 결과 풀이 문장 — LLM 없이 백테스트 응답 값만으로 만든다.
// 카드와 문장이 같은 수를 말하도록 수익률 포매터도 여기 한 벌만 둔다.

import type { BacktestDetail } from "@/features/backtest/schemas";
import { EMPTY_CELL } from "@/lib/labels";
import { formatPercent } from "@/lib/format";

// 화면에 찍히는 값(소수점 2자리 %) 기준 ±0.05% 미만만 「거의 본전」이다. 샘플은 한 번에 자본의 10% 만
// 쓰므로 초기 자본 대비 -0.42% 도 투입 금액으로는 눈에 띄는 손실이다 — 넓히면 손실을 본전이라 부른다.
const BREAK_EVEN_PCT = 0.05;
const DAY_MS = 24 * 60 * 60 * 1000;

const SAMPLE_NOTE = "샘플 전략은 사용법을 보여 주기 위한 것이라 성과가 좋도록 고른 것이 아닙니다.";

export interface ResultSummaryInput {
  /** 0.1 = +10%. */
  totalReturn: number | null;
  /** 0~1 분수. 분모는 완료 거래다. */
  winRate: number | null;
  /** 응답의 completed_trades 원값. 없으면 null — num_trades 로 접은 값을 넣지 않는다(미청산이 섞인다). */
  completedTrades: number | null;
  openTrades: number;
  /** 모르면 null — 기간 문구를 넣지 않는다. */
  periodDays: number | null;
}

/** 수익률은 부호를 붙인다("+127.40%"). 손실은 toFixed 가 이미 - 를 준다. */
export function formatSignedPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return EMPTY_CELL;
  return `${value >= 0 ? "+" : ""}${formatPercent(value)}`;
}

/** 백테스트 기간을 일수로 바꾼다. 값이 없거나 하루 미만이면 null. */
export function toPeriodDays(
  start: string | null | undefined,
  end: string | null | undefined,
): number | null {
  if (!start || !end) return null;
  const days = Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS);
  return days >= 1 ? days : null;
}

/**
 * 실제로 계산한 구간이 요청 구간과 같다고 확인될 때만 일수를 준다. 아니면 null.
 * 캔들이 비어도 백테스트는 완료되므로 요청 기간만으로는 「N일 동안」이라고 말할 수 없다.
 * ★요청 시각은 봉 경계에 안 맞아 시각을 그대로 비교하면 늘 어긋난다 — 일수로 비교한다.
 * ★종료 시각이 「지금」이면 아직 안 닫힌 마지막 봉이 누락 1개로 잡혀 null 이다.
 */
export function toCalculatedDays(
  detail: Pick<BacktestDetail, "period_start" | "period_end" | "data_coverage"> | null | undefined,
): number | null {
  if (!detail?.data_coverage) return null;
  const { actual_start, actual_end, missing_bars } = detail.data_coverage;
  if (missing_bars !== 0) return null;
  const requested = toPeriodDays(detail.period_start, detail.period_end);
  const actual = toPeriodDays(actual_start, actual_end);
  return requested === actual ? requested : null;
}

function describeReturn(totalReturn: number): string {
  const shown = formatSignedPercent(totalReturn);
  const shownPct = Number((totalReturn * 100).toFixed(2));
  if (Math.abs(shownPct) < BREAK_EVEN_PCT) return `초기 자본 대비 거의 본전(${shown})입니다.`;
  return `초기 자본 대비 ${shown} ${shownPct > 0 ? "이익" : "손실"}입니다.`;
}

function describeWins(completed: number, winRate: number | null): string {
  if (winRate === null) return `거래를 ${completed}번 마쳤고`;
  const wins = winRate * completed;
  const rounded = Math.round(wins);
  // 승률과 완료 거래 수가 서로 안 맞는 응답이면 승수를 말하지 않는다. 우연히 정수가 되는 조합은 못
  // 거르므로 분모를 모르는 응답은 여기까지 오면 안 된다(buildResultSummary 가 null 로 끊는다).
  if (Math.abs(wins - rounded) > 0.01) {
    return `거래를 ${completed}번 마쳐 승률은 ${formatPercent(winRate)}이고`;
  }
  if (rounded === 0) return `거래를 ${completed}번 마쳐 한 번도 이기지 못했고`;
  return `거래를 ${completed}번 마쳐 ${rounded}번 이겼고`;
}

export function buildResultSummary({
  totalReturn,
  winRate,
  completedTrades,
  openTrades,
  periodDays,
}: ResultSummaryInput): string | null {
  if (totalReturn === null || completedTrades === null) return null;
  const period = periodDays === null ? "" : `${periodDays}일 동안 `;

  // BE 는 완료 거래가 0건이어도 win_rate 를 null 이 아니라 0 으로 준다 — 승패를 말하기 전에 가른다.
  if (completedTrades === 0 && openTrades === 0) {
    return `${period}거래가 한 번도 없어 성과를 판단할 수 없습니다. ${SAMPLE_NOTE}`;
  }

  const outcome =
    completedTrades === 0
      ? `${period}끝난 거래가 아직 없고`
      : `${period}${describeWins(completedTrades, winRate)}`;
  const sentences = [`${outcome}, ${describeReturn(totalReturn)}`];
  if (openTrades > 0) {
    sentences.push(
      `총 수익률에는 아직 끝나지 않은(미청산) 거래 ${openTrades}건의 평가손익도 들어 있습니다.`,
    );
  }
  sentences.push(SAMPLE_NOTE);
  return sentences.join(" ");
}
