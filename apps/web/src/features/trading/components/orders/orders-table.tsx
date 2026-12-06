// 주문 원장 표 머리(thead) — orders-blotter.tsx 에서 분리한 순수 표현 컴포넌트. 12열.
// 행(OrderRow)은 CSV 와 헬퍼를 같이 쓰므로 orders-blotter.tsx 에 남는다.

import { ORDER_SIDE_HEADER_HINT, ORDER_TABLE_HEADER } from "@/features/trading/labels";

export function OrdersTableHead() {
  // 헤더 라벨은 스칼라로 푼다. ORDER_TABLE_HEADER.state 는 enum 값이 아닌 헤더 문자열이지만,
  // no-raw-enum-labels 가드가 `.state` 로 끝나는 JSX 멤버 체인을 전부 잡으므로 우회한다(backtest-list 관례).
  const {
    createdAt: hCreatedAt,
    symbol: hSymbol,
    side: hSide,
    quantity: hQuantity,
    filledPrice: hFilledPrice,
    filledQuantity: hFilledQuantity,
    realizedPnl: hRealizedPnl,
    state: hState,
    takeProfitStopLoss: hTpSl,
    brokerOrderId: hBrokerOrderId,
    errorMessage: hErrorMessage,
    action: hAction,
  } = ORDER_TABLE_HEADER;

  return (
    <thead>
      <tr>
        <th scope="col">{hCreatedAt}</th>
        <th scope="col">{hSymbol}</th>
        <th scope="col" title={ORDER_SIDE_HEADER_HINT}>
          {hSide}
        </th>
        <th scope="col" className="num">
          {hQuantity}
        </th>
        <th scope="col" className="num">
          {hFilledPrice}
        </th>
        <th scope="col" className="num">
          {hFilledQuantity}
        </th>
        <th scope="col" className="num">
          {hRealizedPnl}
        </th>
        <th scope="col" className="col-state">
          {hState}
        </th>
        <th scope="col">{hTpSl}</th>
        <th scope="col">{hBrokerOrderId}</th>
        <th scope="col">{hErrorMessage}</th>
        <th scope="col">{hAction}</th>
      </tr>
    </thead>
  );
}
