// 백테스트 폼의 form state machine + 비즈니스 로직 훅 (Sprint 59 PR-E split).
"use client";
// React Compiler 제외 — RHF v7 의 `watch`/`formState` 는 참조가 고정돼 컴파일러가 낡은 값을 캐시한다(RHF 공식 안내).
"use no memo";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useForm, useWatch, type SubmitHandler } from "react-hook-form";
import { toast } from "sonner";

import { useCreateBacktest } from "@/features/backtest/hooks";
import type {
  ConvertIndicatorResponse,
  Timeframe,
  TradingSession,
} from "@/features/backtest/schemas";
import { useStrategy } from "@/features/strategy/hooks";

import {
  calcDateRange,
  type DatePreset,
} from "@/features/backtest/components/forms/date-preset-pills";
import type { SizingSource } from "@/features/backtest/components/live-settings-badge";
import { DEFAULT_FEES_PCT, DEFAULT_SLIPPAGE_PCT } from "@/features/backtest/cost-defaults";
import { describeApiError } from "@/lib/api-client";

export interface BacktestFormValues {
  strategy_id: string;
  symbol: string;
  timeframe: Timeframe;
  period_start: string;
  period_end: string;
  initial_capital: number;
  leverage: number;
  fees_pct: number;
  slippage_pct: number;
  include_funding: boolean;
  // TV parity — 시장가 체결 타이밍 (bar_close 기본 | next_bar_open = TV 정합).
  fill_timing: "bar_close" | "next_bar_open";
  default_qty_type: "strategy.percent_of_equity" | "strategy.cash" | "strategy.fixed";
  default_qty_value: number;
  sizing_source: SizingSource;
  position_size_pct: number | null;
  trading_sessions: TradingSession[];
}

// 기본 기간은 preset 과 **같은 소스**에서 나온다.
// 2026-09-06 d1 실사용 루프 실측: 종전에는 기본값이 일 단위(`setDate(-181)`)이고 preset 은
// 월 단위(`setMonth(-months)`)라 "6M" pill 이 눌린 채 필드가 4일 다른 값을 담고 있었다
// (2026-03-09 vs 2026-03-05). 두 곳에서 따로 계산하는 한 그 어긋남은 다시 생긴다.
// 창을 1M 로 좁힌 것도 같은 실측 때문이다 — perp 캐시 상한이 최근이라 181일 창은
// 매 제출마다 없는 구간을 거래소에서 새로 받게 만든다.
const DEFAULT_DATE_PRESET: DatePreset = "1m";

function defaultDateRange(): { startDate: string; endDate: string } {
  const range = calcDateRange(DEFAULT_DATE_PRESET);
  // calcDateRange 는 "custom" 에서만 null 이고 DEFAULT_DATE_PRESET 은 그것이 아니다.
  if (range === null) throw new Error("기본 preset 이 날짜 범위를 못 냈다");
  return range;
}

function detectSizingSource(
  pineDeclared: boolean,
  liveLeverage: number | null,
  livePct: number | null,
): SizingSource {
  if (pineDeclared) return "pine";
  // Live 레버리지는 라이브 신호 평가에 반영되지만, 백테스트 폼은 자동 미러하지 않는다.
  if (liveLeverage != null && liveLeverage !== 1) return "live_blocked_leverage";
  if (livePct != null) return "live";
  return "manual";
}

function toIsoUtc(dateOnly: string): string {
  return new Date(`${dateOnly}T00:00:00Z`).toISOString();
}

export function useBacktestForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialStrategyId = searchParams.get("strategy_id") ?? "";

  const form = useForm<BacktestFormValues>({
    mode: "onChange",
    defaultValues: {
      strategy_id: initialStrategyId,
      symbol: "BTC/USDT",
      timeframe: "1h",
      // ★YMD 그대로다 — `<input type="date">` 가 읽는 형식이고, ISO 변환은 제출 시점의
      //   `toIsoUtc` 가 맡는다. 2026-09-06 에 여기를 ISO 로 바꿨더니 날짜 필드가 비어
      //   계산 요약이 「—」가 되고 제출 자체가 막혔다(vitest 3건이 잡았다).
      period_start: defaultDateRange().startDate,
      period_end: defaultDateRange().endDate,
      initial_capital: 10000,
      leverage: 1,
      // ★BL-603 — 백엔드 `backtest/schemas.py` 기본값의 거울(라이브 원장 실측).
      fees_pct: DEFAULT_FEES_PCT,
      slippage_pct: DEFAULT_SLIPPAGE_PCT,
      include_funding: true,
      fill_timing: "bar_close",
      default_qty_type: "strategy.percent_of_equity",
      default_qty_value: 10,
      sizing_source: "manual",
      position_size_pct: null,
      trading_sessions: [],
    },
  });

  const { control, setValue, handleSubmit } = form;

  const [submitError, setSubmitError] = useState<unknown>(null);
  // ★동의는 **전략에 묶인다** (2026-08-15 적대 리뷰 P2). 종전에는 전략과 무관한 boolean 이라
  //   전략 A 의 degraded 경고에 동의한 뒤 전략 B 로 바꿔 제출하면 **B 요청에도**
  //   `allow_degraded_pine: true` 가 실렸다 — 동의 문구는 「이 전략을 실행합니다」라고 말하는데.
  //   ★effect 로 되돌리지 않고 **render-time 파생**으로 푼다(LESSON-004 H-1: dep 에 불안정
  //   참조를 넣지 말고 비교로 처리해라). 전략이 바뀌면 동의는 자동으로 무효가 된다.
  const [degradedConsentFor, setDegradedConsentFor] = useState<string | null>(null);
  const [convertResult, setConvertResult] = useState<ConvertIndicatorResponse | null>(null);
  const [datePreset, setDatePreset] = useState<DatePreset>(DEFAULT_DATE_PRESET);

  const create = useCreateBacktest({
    onSuccess: (data) => {
      toast.success("백테스트 요청됨");
      router.push(`/backtests/${data.backtest_id}`);
    },
    onError: (err) => {
      const status = (err as { status?: number }).status;
      if (status === 422) {
        setSubmitError(err);
        return;
      }
      setSubmitError(null);
      if (status != null && status >= 500) {
        const apiErr = err as { detail?: { detail?: unknown } | unknown };
        let detailMsg = describeApiError(err);
        if (
          apiErr.detail &&
          typeof apiErr.detail === "object" &&
          "detail" in apiErr.detail &&
          typeof apiErr.detail.detail === "string"
        ) {
          detailMsg = apiErr.detail.detail;
        }
        toast.error(
          `백테스트 실행 중 오류 발생: ${detailMsg}. 지원 함수 목록 참조 후 strategy 를 변경해 주세요.`,
        );
      } else {
        toast.error(`요청 실패: ${describeApiError(err)}`);
      }
    },
  });

  const onSubmit: SubmitHandler<BacktestFormValues> = (values) => {
    setSubmitError(null);
    const isLive = values.sizing_source === "live";
    create.mutate({
      strategy_id: values.strategy_id,
      symbol: values.symbol,
      timeframe: values.timeframe,
      period_start: toIsoUtc(values.period_start),
      period_end: toIsoUtc(values.period_end),
      initial_capital: values.initial_capital,
      leverage: values.leverage,
      fees_pct: values.fees_pct,
      slippage_pct: values.slippage_pct,
      include_funding: Boolean(values.include_funding),
      fill_timing: values.fill_timing,
      ...(isLive
        ? {
            position_size_pct: values.position_size_pct ?? undefined,
          }
        : {
            default_qty_type: values.default_qty_type,
            default_qty_value: values.default_qty_value,
          }),
      ...(allowDegradedPine ? { allow_degraded_pine: true } : {}),
      trading_sessions: values.trading_sessions ?? [],
    });
  };

  // Sprint 38 BL-188 v3 — strategy detail fetch (settings + trading_sessions prefill).
  const selectedStrategy = useWatch({ control, name: "strategy_id" });
  const allowDegradedPine = degradedConsentFor !== null && degradedConsentFor === selectedStrategy;
  const setAllowDegradedPine = (accepted: boolean) => {
    setDegradedConsentFor(accepted ? selectedStrategy : null);
  };
  const { data: strategy } = useStrategy(selectedStrategy || undefined);

  // [BL-887] type·value 가 **둘 다** 있을 때만 Pine 지정이다 — 실행 쪽 판정(`_resolve_sizing_canonical`)과 같다.
  // Pine 값은 표시 전용이다. RHF 상태에 쓰지 않는다(전략을 바꾸면 수동 값으로 남는다).
  const pineQtyType = strategy?.pine_declared_qty?.type ?? null;
  const pineQtyValue = strategy?.pine_declared_qty?.value ?? null;
  const pineDeclared = pineQtyType !== null && pineQtyValue !== null;
  const liveLeverage = strategy?.settings?.leverage ?? null;
  const livePct = strategy?.settings?.position_size_pct ?? null;
  const strategyId = strategy?.id ?? null;
  const sessionsKey = strategy?.trading_sessions?.join("|") ?? "";

  // LESSON-004 H-1: dep 는 5 scalar primitive + RHF stable callback. strategy object 직접 참조 금지.
  useEffect(() => {
    if (!strategyId) return;
    const computedSource = detectSizingSource(pineDeclared, liveLeverage, livePct);
    const allowedSessions: TradingSession[] = sessionsKey
      ? sessionsKey
          .split("|")
          .filter((s): s is TradingSession => s === "asia" || s === "london" || s === "ny")
      : [];
    // 전체 reset은 응답 도착 순간 편집 중인 날짜 DOM까지 초기값으로 되돌린다.
    setValue("sizing_source", computedSource);
    setValue("position_size_pct", computedSource === "live" && livePct != null ? livePct : null);
    setValue("trading_sessions", allowedSessions);
  }, [strategyId, livePct, liveLeverage, sessionsKey, pineDeclared, setValue]);

  const handleDatePreset = useCallback(
    (preset: DatePreset) => {
      setDatePreset(preset);
      const range = calcDateRange(preset);
      if (range) {
        setValue("period_start", range.startDate, { shouldDirty: true });
        setValue("period_end", range.endDate, { shouldDirty: true });
      }
    },
    [setValue],
  );

  return {
    form,
    handleSubmit,
    onSubmit,
    submitError,
    setSubmitError,
    allowDegradedPine,
    setAllowDegradedPine,
    convertResult,
    setConvertResult,
    datePreset,
    setDatePreset,
    handleDatePreset,
    strategy,
    pineDeclared,
    pineQtyType,
    pineQtyValue,
    liveLeverage,
    livePct,
    create,
  };
}
