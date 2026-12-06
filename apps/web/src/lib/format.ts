// 공용 포매터 — 도메인(backtest·strategy·live-sessions)이 같은 규약을 한 벌로 쓴다.

import { EMPTY_CELL } from "@/lib/labels";

/**
 * ISO(또는 epoch ms) → `YYYY-MM-DD HH:mm` (UTC). 값이 없거나 파싱 불가면
 * 무데이터 셀 표기(EMPTY_CELL)를 돌려준다.
 * toLocaleString 류는 실행 환경 타임존에 따라 결과가 갈려 캐논(모든 화면이 같은 사실을
 * 말한다)과 컴포넌트 테스트를 깨뜨리므로 쓰지 않는다.
 */
export function formatDateTime(iso: string | number | null | undefined): string {
  if (!iso) return EMPTY_CELL;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return EMPTY_CELL;
  const yyyy = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${yyyy}-${mo}-${dd} ${hh}:${mm}`;
}

/**
 * 숫자를 %로 표시 (소수점 2자리). 0.1523 → "15.23%".
 */
export function formatPercent(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

/**
 * ISO datetime → YYYY-MM-DD.
 */
// ISO 문자열 또는 epoch(ms) 숫자를 받는다 — 로컬 저장 타임스탬프(draft.savedAt: number)도
// 같은 UTC 포맷으로 통일한다. 잘못된 값은 던지지 않고 원값을 그대로 돌려준다.
export function formatDate(iso: string | number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return formatUtcDate(d);
}

function formatUtcDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * ISO → HH:mm:ss (UTC). 주문 시각처럼 초 단위가 필요한 표에서 쓴다. 날짜는 formatDate 로
 * 따로 얻는다. 로컬 타임존(toLocaleTimeString)을 쓰지 않아 서버·클라이언트 렌더가 일치한다.
 */
export function formatTimeSeconds(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}
