// 공용 CSV 유틸 — 도메인(backtest·trading·strategy) 내보내기가 같은 다운로드·인용 규약을 쓴다.

/** CSV 한 필드를 RFC 4180 규약으로 항상 쌍따옴표로 감싼다(내부 따옴표는 두 번). 콤마·개행·따옴표 안전. */
export function csvQuote(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

/**
 * 자유 텍스트 셀의 스프레드시트 수식 주입을 막는다(OWASP CSV Injection).
 * `=`·`+`·`-`·`@`·탭·CR 로 시작하면 앞에 `'` 를 붙여 텍스트로 읽히게 한다.
 * 숫자·포맷된 값(음수 손익, `-12.30%`)에는 쓰지 않는다 — 값이 바뀐다.
 */
export function neutralizeCsvFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

/** 브라우저에서 CSV 문자열을 파일 다운로드. SSR 환경에서는 no-op. */
export function downloadCsv(filename: string, csv: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
