import { signedCurrency, signedPct } from "@/features/backtest/components/report/key-stats-strip";
import { reconcilePnl } from "@/features/backtest/pnl-reconciliation";
import type { BacktestMetricsOut } from "@/features/backtest/schemas";
import { formatCurrency } from "@/features/backtest/utils";

// 총 수익률은 기말 자산 기준이고 순손익은 청산이 끝난 거래만이라 두 카드가 어긋나 보인다. 그
// 차이를 만드는 항목을 바로 아래에 적는다. 식을 고르는 규칙은 pnl-reconciliation.ts 가, 미청산
// 항을 「평가손익」이라 불러도 되는지는 trade-pnl-view.ts 의 isOpenPnlMarkedToClose 가 갖는다.
export function PnlReconciliationNote({
  metrics: m,
  initialCapital,
  isMarkedToClose,
}: {
  metrics: BacktestMetricsOut;
  initialCapital: number;
  isMarkedToClose: boolean;
}) {
  const r = reconcilePnl(m, initialCapital);
  if (r === null) return null;

  const hasOpen = formatCurrency(Math.abs(r.open)) !== formatCurrency(0);
  // 부분 청산 확정분이 미청산 항에 들어 있으면 청산 완료분만을 「실현」이라 부를 수 없다.
  const realizedName = isMarkedToClose ? "실현 순손익" : "청산 완료 거래 순손익";
  const openName = isMarkedToClose ? "미청산 평가손익" : "미청산 거래 손익";
  const realized = `${realizedName} ${signedCurrency(r.realized)}`;
  const open = `${openName} ${signedCurrency(r.open)}`;
  const funding =
    r.funding === null
      ? null
      : `펀딩 ${r.funding > 0 ? "지급" : "수취"} ${formatCurrency(Math.abs(r.funding))}`;
  const capital = formatCurrency(initialCapital, Number.isInteger(initialCapital) ? 0 : 2);
  const ending = `기말 손익 ${signedCurrency(r.ending)} USDT (초기 자본 ${capital} 대비 ${signedPct(m.total_return)})`;

  // 맞지 않는 식을 등호로 인쇄하지 않는다 — 항목만 나열하고 안 맞는다고 적는다.
  if (r.kind === "unmatched") {
    return (
      <p className="metric-note" data-testid="pnl-reconciliation">
        {ending}. 이 실행에 기록된 항목은 {[realized, open, funding].filter(Boolean).join(", ")}
        이며, 이 항목만으로는 기말 손익이 설명되지 않습니다.
      </p>
    );
  }

  const terms = [realized];
  if (hasOpen) terms.push(`+ ${open}`);
  if (r.kind === "funding-term" && r.funding !== null) {
    terms.push(`${r.funding > 0 ? "−" : "+"} ${funding}`);
  }
  const notes = ["순손익은 청산이 끝난 거래만, 총 수익률은 기말 손익 전체를 셉니다."];
  if (hasOpen) {
    notes.push(
      isMarkedToClose
        ? "미청산 평가손익은 마지막 봉 종가로 잰 값입니다."
        : "미청산 거래 손익에는 부분 청산이 있었다면 그때 확정된 손익과 비용도 들어 있습니다.",
    );
  }
  if (r.kind === "funding-inside" && funding !== null) {
    notes.push(`앞의 손익에는 ${funding} USDT가 이미 반영돼 있습니다.`);
  }
  if (!r.isExactAsPrinted) notes.push("반올림한 값이라 끝자리가 어긋나 보일 수 있습니다.");

  return (
    <p className="metric-note" data-testid="pnl-reconciliation">
      {terms.join(" ")} {r.isExactAsPrinted ? "=" : "≈"} {ending}. {notes.join(" ")}
    </p>
  );
}
