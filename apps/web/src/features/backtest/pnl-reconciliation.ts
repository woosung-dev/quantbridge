// 총 수익률(기말 자산 기준)과 순손익(실현분)이 왜 다른지를 항목으로 풀어 준다.
//
// ★식이 실행기마다 다르다 (BE 코드 대조, 2026-12-25).
//   · Pine 백테스트(`engine/v2_adapter.py`)
//       기말 자산 = 초기 자본 + 실현 + 미청산 평가 − 펀딩누적
//       ⇒ total_return × 초기 자본 = net_profit_abs + open_pnl − total_funding
//   · Python/TS 전략(`code_runtime/backtest.py`)·swing 연구 실행기
//       펀딩을 거래 손익에서 이미 뺐고 open_pnl 은 잔차로 만든다
//       ⇒ total_return × 초기 자본 = net_profit_abs + open_pnl
//   한쪽 식을 고정해 인쇄하면 다른 쪽에서 펀딩만큼 틀린다. 그래서 응답 값으로 **맞는 식을
//   확인한 뒤에만** 등식으로 내고, 둘 다 안 맞으면 항목만 나열한다.
//   수수료·슬리피지는 net_profit_abs·open_pnl 양쪽에 이미 차감돼 있어 별도 항이 아니다.
//   total_funding 부호 = 양수가 지급(자산 감소), 음수가 수취.

import type { BacktestMetricsOut } from "./schemas";
import { formatCurrency } from "./utils";

/** 화면이 소수 둘째 자리까지 그리므로 그 한 눈금(0.01 USDT) 안이면 같은 값으로 본다. */
const MATCH_TOLERANCE = 0.01;

export interface PnlReconciliation {
  /**
   * funding-term = 펀딩을 따로 빼야 맞는다 · funding-inside = 펀딩이 이미 손익에 들어 있다 ·
   * unmatched = 기록된 항목만으로는 맞지 않는다(등식으로 인쇄 금지).
   */
  kind: "funding-term" | "funding-inside" | "unmatched";
  realized: number;
  open: number;
  /** 양수 = 지급. 기록이 없거나 화면에 0.00 으로 보이는 크기면 null. */
  funding: number | null;
  /** 기말 자산 − 초기 자본. */
  ending: number;
  /** 소수 둘째 자리로 반올림해 인쇄한 항들의 합이 인쇄된 결과와 같은가. */
  isExactAsPrinted: boolean;
}

/**
 * 화면에 인쇄되는 문자열을 그대로 정수 센트로 읽는다. `toFixed` 는 쓰지 않는다 — Intl 과
 * 반올림이 갈린다(1.005 → toFixed "1.00", Intl "1.01"). 갈리면 안 맞는 식에 등호가 붙는다.
 */
function toCents(value: number): number {
  return Math.round(Number(formatCurrency(value).replaceAll(",", "")) * 100);
}

/**
 * 보여 줄 차이가 없으면(두 카드가 같은 값이면) null.
 * net_profit_abs·open_pnl 이 없는 구 백테스트도 null — 없는 값을 역산해 채우지 않는다.
 */
export function reconcilePnl(
  m: Pick<BacktestMetricsOut, "total_return" | "net_profit_abs" | "open_pnl" | "total_funding">,
  initialCapital: number,
): PnlReconciliation | null {
  const realized = m.net_profit_abs;
  const open = m.open_pnl;
  if (realized == null || open == null) return null;

  const ending = m.total_return * initialCapital;
  if (toCents(ending) === toCents(realized)) return null;

  const rawFunding = m.total_funding ?? 0;
  const gapInside = Math.abs(ending - (realized + open));
  const gapTerm = Math.abs(ending - (realized + open - rawFunding));
  const kind =
    Math.min(gapInside, gapTerm) > MATCH_TOLERANCE
      ? "unmatched"
      : gapInside <= gapTerm
        ? "funding-inside"
        : "funding-term";

  const funding = toCents(rawFunding) === 0 ? null : rawFunding;
  const printedSum =
    toCents(realized) +
    toCents(open) -
    (kind === "funding-term" && funding !== null ? toCents(funding) : 0);

  return {
    kind,
    realized,
    open,
    funding,
    ending,
    isExactAsPrinted: printedSum === toCents(ending),
  };
}
