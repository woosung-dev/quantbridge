// 거래 한 행의 손익·수익률 칸에 무엇을 어떤 이름으로 적을지 정한다.
//
// 미청산 거래의 `pnl` 은 평가손익이 아니다 — 진입 때 낸 수수료·슬리피지만 적혀 있다
// (Python/TS 전략은 부분 청산 실현분과 펀딩도 섞인다). 거래 행에는 마지막 봉 종가도
// 평가손익도 실리지 않는다. 다만 미청산이 **정확히 1건**이면 실행 전체의 `open_pnl` 이
// 곧 그 거래의 몫이므로 그 값을 쓴다. 2건 이상이면 나눌 근거가 없어 나누지 않는다.
//
// ★`open_pnl` 의 뜻이 실행기마다 다르다 (BE 코드 대조, 2026-12-25).
//   · Pine(`engine/v2_adapter.py`) — 미청산 수량을 마지막 봉 종가로 평가하고 진입 비용을 뺀 값.
//   · Python/TS(`code_runtime/backtest.py`) — 기말 손익에서 청산 완료 거래를 뺀 **나머지**. 부분
//     청산으로 이미 확정된 손익·비용·펀딩이 섞여, 남은 수량의 평가와 부호까지 다를 수 있다.
//   그래서 「평가손익」이라는 이름은 Pine 으로 확인된 실행에만 붙인다.

import type { BacktestConfig, BacktestMetricsOut, TradeItem } from "./schemas";

/** pnl 이 비용뿐인지 가르는 폭 — 화면이 그리는 소수 둘째 자리의 절반. */
const COST_ONLY_TOLERANCE = 0.005;

export interface TradePnlView {
  pnl: number;
  returnPct: number;
  /** 숫자의 이름. 청산이 끝난 거래는 열 제목(손익)이 곧 이름이라 null. */
  label: string | null;
  title?: string;
}

export function isOpenTrade(t: Pick<TradeItem, "status" | "exit_time">): boolean {
  return t.status !== "closed" || t.exit_time === null;
}

/**
 * `open_pnl` 을 「종가 평가손익」이라 불러도 되는 실행인가. BE 는 저장된 엔진 식별자로 정한
 * `execution_policy` 를 모든 상세 응답에 싣고, Pine 이면 null 이다. 값이 아예 없으면 Pine 인지
 * 확인하지 못한 것이라 false 다 — 추측으로 「평가손익」이라 적지 않는다.
 */
export function isOpenPnlMarkedToClose(config: BacktestConfig | null | undefined): boolean {
  return config?.execution_policy === null;
}

/** 미청산이 정확히 1건일 때 그 거래의 몫인 `open_pnl`. 그 밖에는 null. */
export function deriveSingleOpenPnl(
  m: Pick<BacktestMetricsOut, "open_pnl" | "total_open_trades">,
): number | null {
  return m.total_open_trades === 1 ? (m.open_pnl ?? null) : null;
}

/** `isMarkedToClose` 는 이름만 바꾼다 — 숫자만 쓰는 정렬·필터는 넘기지 않아도 된다. */
export function viewTradePnl(
  t: TradeItem,
  singleOpenPnl: number | null,
  isMarkedToClose = false,
): TradePnlView {
  if (!isOpenTrade(t)) return { pnl: t.pnl, returnPct: t.return_pct, label: null };

  if (singleOpenPnl !== null) {
    // BE 의 return_pct 정의(손익 / 진입 명목가)를 그대로 따른다.
    const notional = t.entry_price * t.size;
    return {
      pnl: singleOpenPnl,
      returnPct: notional > 0 ? singleOpenPnl / notional : t.return_pct,
      label: isMarkedToClose ? "평가손익" : "확정분·비용 포함",
      title: isMarkedToClose
        ? "아직 청산하지 않은 거래를 마지막 봉 종가로 평가한 값입니다. 실현된 손익이 아닙니다."
        : "아직 청산하지 않은 거래의 지금까지 손익입니다. 부분 청산이 있었다면 그때 확정된 손익과 비용, 남은 수량의 손익을 모두 합친 값입니다.",
    };
  }

  const isCostOnly = Math.abs(t.pnl + t.fees) < COST_ONLY_TOLERANCE;
  return {
    pnl: t.pnl,
    returnPct: t.return_pct,
    label: isCostOnly ? "진입 비용" : "평가손익 제외",
    title: isCostOnly
      ? "아직 청산하지 않은 거래입니다. 진입할 때 낸 수수료와 슬리피지만 적은 값이고 평가손익은 들어 있지 않습니다."
      : "아직 청산하지 않은 거래입니다. 지금까지 확정된 손익과 비용만 적은 값이고 평가손익은 들어 있지 않습니다.",
  };
}
