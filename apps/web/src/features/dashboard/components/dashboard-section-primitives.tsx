// 워크스페이스 대시보드 §03 최근 실행 · §04 전략이 함께 쓰는 표현 조각.
// 부모(`dashboard-cockpit.tsx`)가 client 경계라 여기엔 "use client" 를 붙이지 않는다.

// 다음 페이지를 불러오는 동안의 스켈레톤 — S5 backtest-list ListSkeleton 관례(.sk .sk-cell).
export function RunsSkeleton({ columns = 6 }: { columns?: number }) {
  return (
    <div className="table-wrap" data-testid="runs-skeleton" aria-hidden="true">
      <table className="trades runs-table">
        <tbody>
          {Array.from({ length: 6 }, (_, row) => `row-${row}`).map((rowKey) => (
            <tr key={rowKey}>
              {Array.from({ length: columns }, (_, column) => `${rowKey}-column-${column}`).map(
                (cellKey) => (
                  <td key={cellKey}>
                    <span className="sk sk-cell" />
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AlertTriangleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <line x1="12" y1="9" x2="12" y2="13.5" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

export function InboxIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
      <path d="M5.5 6.5 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-5.5A2 2 0 0 0 16.8 5H7.2a2 2 0 0 0-1.7 1.5z" />
    </svg>
  );
}
