// 백테스트 기간 프리셋 토글 — C 디자인 언어 이식(W3-A). 상호배타 토글이라 fieldset + aria-pressed.
"use client";

export type DatePreset = "1m" | "3m" | "6m" | "1y" | "3y" | "5y" | "custom";

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

interface PresetMeta {
  key: DatePreset;
  label: string;
  months: number | null; // null = custom
}

const PRESETS: readonly PresetMeta[] = [
  { key: "1m", label: "1M", months: 1 },
  { key: "3m", label: "3M", months: 3 },
  { key: "6m", label: "6M", months: 6 },
  { key: "1y", label: "1Y", months: 12 },
  { key: "3y", label: "3Y", months: 36 },
  { key: "5y", label: "5Y", months: 60 },
] as const;

function toYmd(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// preset 키 → 지금의 UTC 날짜 기준 startDate / endDate 계산. 제출이 이 날짜를 UTC 자정으로 읽는다(`toIsoUtc`).
// endDate = UTC 기준 어제 — 마지막으로 닫힌 UTC 일봉 (오늘 미완성 일봉 회피, BL-167 정합).
export function calcDateRange(preset: DatePreset): DateRange | null {
  if (preset === "custom") return null;
  const meta = PRESETS.find((p) => p.key === preset);
  if (!meta || meta.months == null) return null;
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 1);
  const start = new Date(end);
  start.setUTCMonth(start.getUTCMonth() - meta.months);
  // 그 달에 같은 날짜가 없으면 setUTCMonth 가 다음 달로 넘긴다 → 원래 달의 마지막 날로 되돌린다.
  if (start.getUTCDate() !== end.getUTCDate()) start.setUTCDate(0);
  return { startDate: toYmd(start), endDate: toYmd(end) };
}

export interface DatePresetPillsProps {
  value: DatePreset;
  onSelect: (preset: DatePreset, range: DateRange | null) => void;
}

export function DatePresetPills({ value, onSelect }: DatePresetPillsProps) {
  return (
    <fieldset
      className="tabs m-0 min-w-0 flex-wrap border-0 p-0"
      aria-label="기간 프리셋"
      data-testid="date-preset-pills"
    >
      {PRESETS.map((p) => {
        const isActive = value === p.key;
        return (
          <button
            key={p.key}
            type="button"
            className={isActive ? "tab active" : "tab"}
            aria-pressed={isActive}
            data-testid={`date-preset-${p.key}`}
            onClick={() => onSelect(p.key, calcDateRange(p.key))}
          >
            {p.label}
          </button>
        );
      })}
      <button
        type="button"
        className={value === "custom" ? "tab active" : "tab"}
        aria-pressed={value === "custom"}
        data-testid="date-preset-custom"
        onClick={() => onSelect("custom", null)}
      >
        커스텀
      </button>
    </fieldset>
  );
}
