// Sprint FE-04: Backtest domain Zod schemas.
// BE는 Decimal 필드를 @field_serializer로 **문자열** 로 직렬화 (apps/api/src/backtest/schemas.py).
// 따라서 응답 파싱 시 str → number transform + Number.isFinite 가드가 필수.
// 요청은 BE가 Pydantic Decimal 파싱을 지원하므로 number 그대로 전송.

import { z } from "zod/v4";

import { OptimizationKindSchema } from "@/features/optimizer/schemas";
import type { ParamSpace } from "@/features/optimizer/schemas";
import { DEFAULT_FEES_PCT, DEFAULT_SLIPPAGE_PCT } from "./cost-defaults";
import {
  CodeExecutionPolicySchema,
  ResearchExecutionSchema,
} from "@/features/strategy/research-contract";

// --- Decimal 문자열 → finite number 변환 ----------------------------------

export const decimalString = z.string().transform((s, ctx) => {
  const n = Number.parseFloat(s);
  if (!Number.isFinite(n)) {
    ctx.addIssue({
      code: "custom",
      message: `non-finite decimal string: ${s}`,
    });
    return z.NEVER;
  }
  return n;
});

// --- Enums ---------------------------------------------------------------

export const BacktestStatusSchema = z.enum([
  "queued",
  "running",
  "cancelling",
  "completed",
  "failed",
  "cancelled",
]);
export type BacktestStatus = z.infer<typeof BacktestStatusSchema>;

export const TimeframeSchema = z.enum(["1m", "5m", "15m", "1h", "4h", "1d"]);
export type Timeframe = z.infer<typeof TimeframeSchema>;

export const TradeDirectionSchema = z.enum(["long", "short"]);
export type TradeDirection = z.infer<typeof TradeDirectionSchema>;

export const TradeStatusSchema = z.enum(["open", "closed"]);
export type TradeStatus = z.infer<typeof TradeStatusSchema>;

// Sprint 38 BL-188 v3 — trading_sessions FE enum (Live `is_allowed` parity).
// 빈 list = 24h. 비어있지 않으면 BE v2_adapter 가 placement+fill gate 적용.
export const TradingSessionSchema = z.enum(["asia", "london", "ny"]);
export type TradingSession = z.infer<typeof TradingSessionSchema>;

// --- Request --------------------------------------------------------------

// Sprint 31 BL-162a — TradingView strategy 속성 패턴 비용/마진 사용자 입력.
// BE Pydantic Field ge/le 정합:
//   leverage    : 1 ~ 125 (Bybit 표준)
//   fees_pct    : 0 ~ 0.01 (1%)
//   slippage_pct: 0 ~ 0.01 (1%)
// 기본값: 1x / 수수료·슬리피지는 `cost-defaults.ts` 단일 상수 ([BL-730]).
// ★여기에 숫자를 다시 쓰지 마라 — 이 항목의 원인이 리터럴 5벌이었다.
// 펀딩 ON. 사용자가 BacktestForm 에서 자기 strategy 에 맞게 변경.
// 약 10년 — 백엔드 상한과 같은 값.
export const MAX_BACKTEST_PERIOD_DAYS = 3653;

export const CreateBacktestRequestSchema = z
  .object({
    strategy_id: z.uuid(),
    execution_policy: CodeExecutionPolicySchema.optional(),
    strategy_version_id: z.uuid().optional(),
    symbol: z.string().min(3).max(32),
    timeframe: TimeframeSchema,
    period_start: z.iso.datetime({ offset: true }),
    period_end: z.iso.datetime({ offset: true }),
    initial_capital: z.number().positive().refine(Number.isFinite, {
      message: "initial_capital must be finite",
    }),
    leverage: z
      .number()
      .min(1)
      .max(125)
      .refine(Number.isFinite, { message: "leverage must be finite" })
      .default(1),
    fees_pct: z
      .number()
      .min(0)
      .max(0.01)
      .refine(Number.isFinite, { message: "fees_pct must be finite" })
      .default(DEFAULT_FEES_PCT),
    maker_fee_pct: z.number().min(0).max(0.01).refine(Number.isFinite).optional(),
    slippage_pct: z
      .number()
      .min(0)
      .max(0.01)
      .refine(Number.isFinite, { message: "slippage_pct must be finite" })
      .default(DEFAULT_SLIPPAGE_PCT),
    include_funding: z.boolean().default(true),
    // StrategyDegraded 422 뒤에 사용자가 명시 동의할 때만 보낸다. 미지정은 BE 기본 false.
    allow_degraded_pine: z.boolean().optional(),
    // TV parity — 시장가 체결 타이밍. bar_close(기본, 신호 bar 종가) | next_bar_open(TV 정합).
    fill_timing: z.enum(["bar_close", "next_bar_open"]).default("bar_close"),
    // Sprint 37 BL-188a — 폼 default_qty_type/value (Pine 미명시 시 사용).
    // priority chain: Pine strategy(default_qty_type=...) > 폼 입력 > None.
    default_qty_type: z
      .enum(["strategy.percent_of_equity", "strategy.cash", "strategy.fixed"])
      .optional(),
    default_qty_value: z.number().positive().refine(Number.isFinite).optional(),
    // Sprint 38 BL-188 v3 — Live mirror canonical 입력 (1x equity-basis 한정).
    // BE `CreateBacktestRequest.position_size_pct` 와 동일 spec (gt 0 / le 100).
    // default_qty_type/value 와 동시 명시 시 422 reject — 본 schema `.refine()`
    // 가 client-side 1차 차단 (BE `_no_double_sizing` parity).
    position_size_pct: z
      .number()
      .gt(0)
      .lte(100)
      .refine(Number.isFinite, { message: "position_size_pct must be finite" })
      .nullish(),
    // Sprint 38 BL-188 v3 — Live Sessions mirror (asia/london/ny). 빈 list = 24h.
    // BE v2_adapter 가 entry placement + fill 양쪽 gate 적용. optional —
    // 기존 caller (rerun-button / onboarding step-3) 호환 + BE Pydantic
    // `Field(default_factory=list)` 가 누락 시 [] 로 처리.
    trading_sessions: z.array(TradingSessionSchema).optional(),
  })
  .refine((v) => new Date(v.period_end) > new Date(v.period_start), {
    message: "period_end must be after period_start",
    path: ["period_end"],
  })
  // 백엔드 `MAX_BACKTEST_PERIOD`(apps/api/src/backtest/schemas.py)와 같은 상한.
  .refine(
    (v) =>
      new Date(v.period_end).getTime() - new Date(v.period_start).getTime() <=
      MAX_BACKTEST_PERIOD_DAYS * 86_400_000,
    {
      message: `백테스트 기간은 최대 ${MAX_BACKTEST_PERIOD_DAYS}일입니다`,
      path: ["period_end"],
    },
  )
  .refine((v) => (v.default_qty_type == null) === (v.default_qty_value == null), {
    message: "default_qty_type 와 default_qty_value 는 함께 명시 또는 함께 None",
    path: ["default_qty_value"],
  })
  // Sprint 38 BL-188 v3 — double-sizing reject (BE `_no_double_sizing` parity).
  // position_size_pct (Live mirror) 와 default_qty_type/value (manual) 동시
  // 명시 = client-side 422 회피. canonical 1개 강제 — D2 toggle UI 가 한쪽만 fill.
  .refine(
    (v) =>
      !(v.position_size_pct != null && (v.default_qty_type != null || v.default_qty_value != null)),
    {
      message: "position_size_pct (Live mirror) 와 default_qty_type/value (manual) 동시 명시 불가",
      path: ["position_size_pct"],
    },
  );
export type CreateBacktestRequest = z.infer<typeof CreateBacktestRequestSchema>;

// --- Response: base -------------------------------------------------------

export const BacktestCreatedResponseSchema = z.object({
  backtest_id: z.uuid(),
  status: BacktestStatusSchema,
  created_at: z.iso.datetime({ offset: true }),
});
export type BacktestCreatedResponse = z.infer<typeof BacktestCreatedResponseSchema>;

export const BacktestProgressResponseSchema = z.object({
  backtest_id: z.uuid(),
  status: BacktestStatusSchema,
  started_at: z.iso.datetime({ offset: true }).nullable(),
  completed_at: z.iso.datetime({ offset: true }).nullable(),
  error: z.string().nullable(),
  stale: z.boolean().default(false),
});
export type BacktestProgressResponse = z.infer<typeof BacktestProgressResponseSchema>;

export const BacktestCancelResponseSchema = z.object({
  backtest_id: z.uuid(),
  status: BacktestStatusSchema,
  message: z.string(),
});
export type BacktestCancelResponse = z.infer<typeof BacktestCancelResponseSchema>;

// --- Summary + Detail -----------------------------------------------------

export const BacktestMetricsSummarySchema = z.object({
  total_return: decimalString.nullable(),
  net_profit_abs: decimalString.nullable(),
  sharpe_ratio: decimalString.nullable(),
  sharpe_convention: z.string().nullable().optional(),
  max_drawdown: decimalString.nullable(),
  num_trades: z.number().int().nullable(),
  total_open_trades: z.number().int().nullable(),
});
export type BacktestMetricsSummary = z.infer<typeof BacktestMetricsSummarySchema>;

export const BacktestSummarySchema = z.object({
  id: z.uuid(),
  strategy_id: z.uuid(),
  symbol: z.string(),
  timeframe: z.string(),
  period_start: z.iso.datetime({ offset: true }),
  period_end: z.iso.datetime({ offset: true }),
  status: BacktestStatusSchema,
  created_at: z.iso.datetime({ offset: true }),
  completed_at: z.iso.datetime({ offset: true }).nullable(),
  metrics_summary: BacktestMetricsSummarySchema.nullable().optional(),
});
export type BacktestSummary = z.infer<typeof BacktestSummarySchema>;

// Sprint 30-γ-FE: BacktestMetrics PRD spec 24 필드 정합. 신규 12 필드는 모두
// Optional — γ-BE 머지 전 BE 응답에 미포함 시 null/undefined → UI "—" fallback.
// monthly_returns / drawdown_curve 는 list[tuple[str, Decimal]] BE 직렬화를
// list[list[str]] 으로 받음 → 각 항목 [timestamp, decimalString] tuple.
const monthlyReturnEntry = z.tuple([z.string(), decimalString]);
const drawdownPoint = z.tuple([z.string(), decimalString]);

// TV parity — long/short 분리 팩 (해당 방향 closed 0건 = null).
const SideMetricsSchema = z.object({
  net_profit_abs: decimalString,
  gross_profit_abs: decimalString,
  gross_loss_abs: decimalString,
  profit_factor: decimalString.nullable().optional(),
  avg_trade_abs: decimalString.nullable().optional(),
});
export type SideMetrics = z.infer<typeof SideMetricsSchema>;

const PerSideMetricsSchema = z.object({
  long: SideMetricsSchema.nullable().optional(),
  short: SideMetricsSchema.nullable().optional(),
});
export type PerSideMetrics = z.infer<typeof PerSideMetricsSchema>;

// TV parity — run-up/drawdown 통계 팩. `_intrabar` = bar high/low 근사
// (렌더 시 "(bar 근사)" 라벨 의무 — Surface Trust).
const ExcursionStatsSchema = z.object({
  max_runup_abs: decimalString.nullable().optional(),
  max_runup_pct: decimalString.nullable().optional(),
  avg_runup_abs: decimalString.nullable().optional(),
  avg_runup_duration_bars: decimalString.nullable().optional(),
  avg_runup_duration_days: decimalString.nullable().optional(),
  avg_drawdown_abs: decimalString.nullable().optional(),
  avg_drawdown_duration_bars: decimalString.nullable().optional(),
  avg_drawdown_duration_days: decimalString.nullable().optional(),
  max_drawdown_abs: decimalString.nullable().optional(),
  max_drawdown_recovery_bars: z.number().int().nullable().optional(),
  max_drawdown_recovery_days: decimalString.nullable().optional(),
  max_runup_intrabar_abs: decimalString.nullable().optional(),
  max_runup_intrabar_pct: decimalString.nullable().optional(),
  max_drawdown_intrabar_abs: decimalString.nullable().optional(),
  max_drawdown_intrabar_pct: decimalString.nullable().optional(),
});
export type ExcursionStats = z.infer<typeof ExcursionStatsSchema>;

export const BacktestMetricsOutSchema = z.object({
  total_return: decimalString,
  sharpe_ratio: decimalString,
  sharpe_convention: z.string().nullable().optional(),
  max_drawdown: decimalString,
  win_rate: decimalString,
  num_trades: z.number().int(),
  // BL-822 — 승률·평균손익 등 모든 성과 지표의 **분모**(= 청산 완료 거래 수).
  // num_trades 는 Sprint 31-E(BL-155) override 로 미청산까지 포함한 수(= 거래 목록 길이)라
  // 둘이 갈린다. BE service 가 JSONB num_trades 에서 파생시키므로 구 백테스트도 값이 있다.
  // 읽는 쪽은 `deriveTradeCounts`(trade-counts.ts)를 쓴다 — 직접 빼지 마라.
  completed_trades: z.number().int().nullable().optional(),
  // Sprint 8b 확장 지표 (구 완료 백테스트 null)
  sortino_ratio: decimalString.nullable().optional(),
  calmar_ratio: decimalString.nullable().optional(),
  profit_factor: decimalString.nullable().optional(),
  avg_win: decimalString.nullable().optional(),
  avg_loss: decimalString.nullable().optional(),
  long_count: z.number().int().nullable().optional(),
  short_count: z.number().int().nullable().optional(),
  // Sprint 30-γ PRD JSONB 24 필드 정합 (12 신규 Optional)
  avg_holding_hours: decimalString.nullable().optional(),
  consecutive_wins_max: z.number().int().nullable().optional(),
  consecutive_losses_max: z.number().int().nullable().optional(),
  long_win_rate_pct: decimalString.nullable().optional(),
  short_win_rate_pct: decimalString.nullable().optional(),
  monthly_returns: z.array(monthlyReturnEntry).nullable().optional(),
  drawdown_duration: z.number().int().nullable().optional(),
  annual_return_pct: decimalString.nullable().optional(),
  total_trades: z.number().int().nullable().optional(),
  avg_trade_pct: decimalString.nullable().optional(),
  best_trade_pct: decimalString.nullable().optional(),
  worst_trade_pct: decimalString.nullable().optional(),
  drawdown_curve: z.array(drawdownPoint).nullable().optional(),
  // Sprint 32-D BL-156 — MDD 수학 정합 메타. mdd_unit = "equity_ratio" (현재
  // 유일 단위), mdd_exceeds_capital = MDD < -100% 여부 (자본 초과 손실 시
  // FE 가 leverage 가정 inline 표시).
  mdd_unit: z.string().nullable().optional(),
  mdd_exceeds_capital: z.boolean().nullable().optional(),
  liquidation_occurred: z.boolean().nullable().optional(),
  liquidation_count: z.number().nullable().optional(),
  // Sprint 34 BL-175 — Buy & Hold curve (BE OHLCV 첫/끝 close 기반 정확 계산).
  // [(ISO ts, decimalString)] tuple. drawdown_curve 와 동일 직렬화 패턴.
  // null 시 EquityChartV2 가 BH series 미렌더 + ChartLegend BH 항목 자동 hide
  // (Sprint 33 BL-175 hotfix 동작 보존, Surface Trust ADR-019 정합).
  buy_and_hold_curve: z.array(drawdownPoint).nullable().optional(),
  // C14 (정직성) — 총 수수료/슬리피지 (헤드라인 net 표시). 구 완료 백테스트 null.
  total_fees: decimalString.nullable().optional(),
  total_slippage: decimalString.nullable().optional(),
  total_funding: decimalString.nullable().optional(),
  // true=관측 정산 미반영, false=펀딩 노출 없음, null/absent=완전성 미검증 또는 미계산.
  // total_funding/config으로 계산 여부를 구분하며 과거 결과도 미검증으로 유지한다.
  funding_data_incomplete: z.boolean().nullable().optional(),
  // --- TV Strategy Tester parity 팩 (구 완료 백테스트 = null/absent → graceful hide) ---
  net_profit_abs: decimalString.nullable().optional(),
  gross_profit_abs: decimalString.nullable().optional(),
  gross_loss_abs: decimalString.nullable().optional(),
  open_pnl: decimalString.nullable().optional(),
  largest_win_abs: decimalString.nullable().optional(),
  largest_loss_abs: decimalString.nullable().optional(),
  // TV "기대 수익(expectancy)" 표기는 본 값에 FE 라벨만 부여 (BE 별도 키 없음).
  avg_trade_abs: decimalString.nullable().optional(),
  avg_win_abs: decimalString.nullable().optional(),
  avg_loss_abs: decimalString.nullable().optional(),
  ratio_avg_win_loss: decimalString.nullable().optional(),
  total_open_trades: z.number().int().nullable().optional(),
  avg_bars_in_trade: decimalString.nullable().optional(),
  avg_bars_in_winning_trades: decimalString.nullable().optional(),
  avg_bars_in_losing_trades: decimalString.nullable().optional(),
  per_side: PerSideMetricsSchema.nullable().optional(),
  excursion_stats: ExcursionStatsSchema.nullable().optional(),
});
export type BacktestMetricsOut = z.infer<typeof BacktestMetricsOutSchema>;

export const EquityPointSchema = z.object({
  timestamp: z.iso.datetime({ offset: true }),
  value: decimalString,
});
export type EquityPoint = z.infer<typeof EquityPointSchema>;

// PRD `backtests.config` JSONB 5 필드 (Sprint 30-α). BE 가 아직 응답에
// 포함하지 않을 수 있어 모두 nullable + optional. Sprint 30-γ-BE 에서 BE
// 응답 추가 후 graceful upgrade.
export const BacktestConfigSchema = z.object({
  execution_policy: CodeExecutionPolicySchema.nullable().optional(),
  research_execution: ResearchExecutionSchema.nullable().optional(),
  default_qty_type: z
    .enum(["strategy.percent_of_equity", "strategy.cash", "strategy.fixed"])
    .nullable()
    .optional(),
  default_qty_value: z.number().positive().nullable().optional(),
  leverage: z.number().nullable().optional(),
  fees: z.number().nullable().optional(),
  maker_fee: z.number().nonnegative().nullable().optional(),
  slippage: z.number().nullable().optional(),
  include_funding: z.boolean().nullable().optional(),
  // TV parity — 체결 타이밍 (구 row = null → bar_close 취급).
  fill_timing: z.string().nullable().optional(),
  // [BL-887] 이 실행의 주문 크기가 어디서 왔는가. null = 출처를 기록하기 전의 실행(「기록 없음」).
  // ★느슨하게 받는다 — 표시용 한 행이 상세 응답 파싱을 죽이면 안 된다.
  sizing: z
    .object({
      source: z.enum(["pine", "form", "live", "fallback"]),
      qty_type: z.string().nullable().optional(),
      qty_value: z.number().nullable().optional(),
      live_position_size_pct: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
});
export type BacktestConfig = z.infer<typeof BacktestConfigSchema>;

export const DataCoverageSchema = z.object({
  actual_start: z.iso.datetime({ offset: true }).nullable(),
  actual_end: z.iso.datetime({ offset: true }).nullable(),
  bar_count: z.number().int().nonnegative(),
  expected_bars: z.number().int().nonnegative(),
  missing_bars: z.number().int().nonnegative(),
});
export type DataCoverage = z.infer<typeof DataCoverageSchema>;

export const BacktestDetailSchema = BacktestSummarySchema.extend({
  strategy_version_id: z.uuid().nullable().optional(),
  initial_capital: decimalString,
  config: BacktestConfigSchema.nullable().optional(),
  metrics: BacktestMetricsOutSchema.nullable().optional(),
  equity_curve: z.array(EquityPointSchema).nullable().optional(),
  error: z.string().nullable().optional(),
  // 2026-08-15 surface-truth (U8) — 엔진이 이 실행에 대해 남긴 경고.
  // ★`null`(= 이 컬럼 이전 실행, **모른다**)과 `[]`(경고 없이 돌았다)는 다른 값이다.
  //   화면은 그 둘을 구분해 그린다 — 전자는 아무것도, 후자도 아무것도 안 그리지만,
  //   「모른다」를 「없다」로 바꿔 말하지 않기 위해 타입에서 구분을 유지한다.
  // ★`.nullable().optional()` 관용구 — 구 응답/fixture 회귀 방지. 새 필드를 non-nullable
  //   로 넣었다가 route mock 이 파싱에서 죽어 목록이 통째로 빈 화면이 된 사고가 하루 전에 있었다.
  warnings: z.array(z.string()).nullable().optional(),
  data_coverage: DataCoverageSchema.nullable().optional(),
});
export type BacktestDetail = z.infer<typeof BacktestDetailSchema>;

// --- Trade ---------------------------------------------------------------

export const TradeItemSchema = z.object({
  trade_index: z.number().int(),
  direction: TradeDirectionSchema,
  status: TradeStatusSchema,
  entry_time: z.iso.datetime({ offset: true }),
  exit_time: z.iso.datetime({ offset: true }).nullable(),
  entry_price: decimalString,
  exit_price: decimalString.nullable(),
  size: decimalString,
  pnl: decimalString,
  return_pct: decimalString,
  fees: decimalString,
  // --- TV Trades parity (구 row = null → 컬럼 hide) ---
  runup_abs: decimalString.nullable().optional(), // MFE, "(bar 근사)"
  runup_pct: decimalString.nullable().optional(),
  drawdown_abs: decimalString.nullable().optional(), // MAE
  drawdown_pct: decimalString.nullable().optional(),
  bars_in_trade: z.number().int().nullable().optional(),
  fee_paid: decimalString.nullable().optional(),
  slippage_paid: decimalString.nullable().optional(),
  cumulative_pnl: decimalString.nullable().optional(),
  exit_kind: z.string().nullable().optional(), // take_profit | stop_loss | trailing_stop
  comment: z.string().nullable().optional(),
});
export type TradeItem = z.infer<typeof TradeItemSchema>;

export const OhlcvBarSchema = z.object({
  time: z.iso.datetime({ offset: true }),
  open: decimalString,
  high: decimalString,
  low: decimalString,
  close: decimalString,
  volume: decimalString,
});
export type OhlcvBar = z.infer<typeof OhlcvBarSchema>;

export const TradeOhlcvResponseSchema = z.object({
  backtest_id: z.uuid(),
  trade_index: z.number().int(),
  symbol: z.string(),
  timeframe: z.string(),
  entry_time: z.iso.datetime({ offset: true }),
  exit_time: z.iso.datetime({ offset: true }).nullable(),
  pad_bars: z.number().int(),
  stride: z.number().int(),
  truncated: z.boolean(),
  bars: z.array(OhlcvBarSchema),
});
export type TradeOhlcvResponse = z.infer<typeof TradeOhlcvResponseSchema>;

// --- Pagination ----------------------------------------------------------

export function pageSchema<T extends z.ZodTypeAny>(item: T) {
  return z.object({
    items: z.array(item),
    total: z.number().int(),
    limit: z.number().int(),
    offset: z.number().int(),
  });
}

export const BacktestListResponseSchema = pageSchema(BacktestSummarySchema);
export type BacktestListResponse = z.infer<typeof BacktestListResponseSchema>;

export const TradeListResponseSchema = pageSchema(TradeItemSchema);
export type TradeListResponse = z.infer<typeof TradeListResponseSchema>;

// --- Sprint 41 Worker H — share link --------------------------------------

export const ShareTokenResponseSchema = z.object({
  backtest_id: z.uuid(),
  share_token: z.string().min(1),
  share_url_path: z.string(),
  revoked: z.boolean(),
});
export type ShareTokenResponse = z.infer<typeof ShareTokenResponseSchema>;

// ---------------------------------------------------------------------------
// Stress Test (Phase C)
// ---------------------------------------------------------------------------

export const StressTestKindSchema = z.enum([
  "monte_carlo",
  "walk_forward",
  "cost_assumption_sensitivity", // Sprint 50 신규
  "param_stability", // Sprint 51 BL-220 신규 (pine_v2 input override 9-cell grid sweep)
]);
export type StressTestKind = z.infer<typeof StressTestKindSchema>;

export const StressTestStatusSchema = z.enum(["queued", "running", "completed", "failed"]);
export type StressTestStatus = z.infer<typeof StressTestStatusSchema>;

// [BL-414] 목록 행의 대표 지표 — kind 마다 다른 result 에서 뽑은 값 1개.
// BE 는 라벨이 아니라 **키**를 보낸다 (한국어 표기 SSOT = features/backtest/labels.ts).
export const StressTestHeadlineMetricKeySchema = z.enum([
  "max_drawdown_p95", // Monte Carlo
  "degradation_ratio", // Walk-Forward ("Infinity" 리터럴 가능)
  "worst_cell_sharpe", // Cost Assumption / Param Stability (2D grid)
]);
export type StressTestHeadlineMetricKey = z.infer<typeof StressTestHeadlineMetricKeySchema>;

export const StressTestHeadlineMetricSchema = z.object({
  key: StressTestHeadlineMetricKeySchema,
  value: z.string(),
});
export type StressTestHeadlineMetric = z.infer<typeof StressTestHeadlineMetricSchema>;

// 목록 항목은 결과 payload 없이 실행 메타데이터 + 대표 지표만 반환한다.
export const StressTestSummarySchema = z.object({
  id: z.uuid(),
  backtest_id: z.uuid(),
  kind: StressTestKindSchema,
  status: StressTestStatusSchema,
  created_at: z.iso.datetime({ offset: true }),
  completed_at: z.iso.datetime({ offset: true }).nullable(),
  // `.default(null)` — 이 필드를 모르는 구 fixture/route mock 이 파싱에서 죽지 않게 한다.
  // 2026-08-15 에 non-nullable 신규 필드가 mock 4곳의 파싱을 깨 목록이 통째로 비었다.
  headline_metric: StressTestHeadlineMetricSchema.nullable().default(null),
});
export type StressTestSummary = z.infer<typeof StressTestSummarySchema>;

export const StressTestListResponseSchema = z.object({
  items: z.array(StressTestSummarySchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});
export type StressTestListResponse = z.infer<typeof StressTestListResponseSchema>;

// Monte Carlo result — BE Decimal → str 직렬화에 대해 transform 적용.
// `equity_percentiles` 는 "5"/"25"/"50"/"75"/"95" 키를 가진 dict; 각 시계열은 number 배열로 변환.
export const MonteCarloResultSchema = z.object({
  samples: z.number().int(),
  ci_lower_95: decimalString,
  ci_upper_95: decimalString,
  median_final_equity: decimalString,
  max_drawdown_mean: decimalString,
  max_drawdown_p95: decimalString,
  equity_percentiles: z.record(z.string(), z.array(decimalString)),
});
export type MonteCarloResult = z.infer<typeof MonteCarloResultSchema>;

// Walk-Forward fold — oos_sharpe 는 null 허용.
export const WalkForwardFoldSchema = z.object({
  fold_index: z.number().int(),
  train_start: z.iso.datetime({ offset: true }),
  train_end: z.iso.datetime({ offset: true }),
  test_start: z.iso.datetime({ offset: true }),
  test_end: z.iso.datetime({ offset: true }),
  in_sample_return: decimalString,
  out_of_sample_return: decimalString,
  oos_sharpe: decimalString.nullable(),
  num_trades_oos: z.number().int(),
  // 진짜 WFO 에서만 채움 — 해당 fold train 재최적화 파라미터 (str 값). 그 외 None/없음.
  selected_params: z.record(z.string(), z.string()).nullable().optional(),
});
export type WalkForwardFold = z.infer<typeof WalkForwardFoldSchema>;

// Walk-Forward result — degradation_ratio 는 문자열 유지 (Decimal or "Infinity").
// UI 는 valid_positive_regime === false 시 "N/A" 로 렌더.
export const WalkForwardResultSchema = z.object({
  folds: z.array(WalkForwardFoldSchema),
  aggregate_oos_return: decimalString,
  degradation_ratio: z.string(),
  valid_positive_regime: z.boolean(),
  total_possible_folds: z.number().int(),
  was_truncated: z.boolean(),
  // C13 진짜 OOS — 구버전 row 하위호환 위해 optional + default.
  reoptimized_per_fold: z.boolean().optional().default(false),
  degenerate_folds_skipped: z.number().int().optional().default(0),
});
export type WalkForwardResult = z.infer<typeof WalkForwardResultSchema>;

// Cost Assumption Sensitivity (Sprint 50) — fees x slippage 9-cell heatmap.
// 진짜 Param Stability (pine input override) = BL-220 / Sprint 51.
export const CostAssumptionCellSchema = z.object({
  param1_value: z.string(),
  param2_value: z.string(),
  sharpe: z.string().nullable(),
  sharpe_convention: z.string().nullable().optional(),
  total_return: z.string(),
  max_drawdown: z.string(),
  num_trades: z.number().int(),
  is_degenerate: z.boolean(),
});
export type CostAssumptionCell = z.infer<typeof CostAssumptionCellSchema>;

export const CostAssumptionResultSchema = z.object({
  param1_name: z.string(),
  param2_name: z.string(),
  param1_values: z.array(z.string()),
  param2_values: z.array(z.string()),
  cells: z.array(CostAssumptionCellSchema),
});
export type CostAssumptionResult = z.infer<typeof CostAssumptionResultSchema>;

// Param Stability (Sprint 51 BL-220) — pine_v2 input override 9-cell heatmap.
// EMA period × stop loss % 등 strategy parameter sweep. Cost Assumption 패턴 1:1 재사용.
export const ParamStabilityCellSchema = z.object({
  param1_value: z.string(),
  param2_value: z.string(),
  sharpe: z.string().nullable(),
  sharpe_convention: z.string().nullable().optional(),
  total_return: z.string(),
  max_drawdown: z.string(),
  num_trades: z.number().int(),
  is_degenerate: z.boolean(),
});
export type ParamStabilityCell = z.infer<typeof ParamStabilityCellSchema>;

export const ParamStabilityResultSchema = z.object({
  param1_name: z.string(),
  param2_name: z.string(),
  param1_values: z.array(z.string()),
  param2_values: z.array(z.string()),
  cells: z.array(ParamStabilityCellSchema),
});
export type ParamStabilityResult = z.infer<typeof ParamStabilityResultSchema>;

// Detail — BE StressTestDetail 을 그대로 미러. `result` 단일 union 대신 kind 별 개별 필드.
export const StressTestDetailSchema = z.object({
  id: z.uuid(),
  backtest_id: z.uuid(),
  kind: StressTestKindSchema,
  status: StressTestStatusSchema,
  params: z.record(z.string(), z.unknown()),
  monte_carlo_result: MonteCarloResultSchema.nullable().optional(),
  walk_forward_result: WalkForwardResultSchema.nullable().optional(),
  cost_assumption_result: CostAssumptionResultSchema.nullable().optional(),
  param_stability_result: ParamStabilityResultSchema.nullable().optional(),
  error: z.string().nullable().optional(),
  created_at: z.iso.datetime({ offset: true }),
  started_at: z.iso.datetime({ offset: true }).nullable().optional(),
  completed_at: z.iso.datetime({ offset: true }).nullable().optional(),
});
export type StressTestDetail = z.infer<typeof StressTestDetailSchema>;

export const StressTestCreatedResponseSchema = z.object({
  stress_test_id: z.uuid(),
  kind: StressTestKindSchema,
  status: StressTestStatusSchema,
  created_at: z.iso.datetime({ offset: true }),
});
export type StressTestCreatedResponse = z.infer<typeof StressTestCreatedResponseSchema>;

// Requests — BE 는 `{backtest_id, params: {...}}` 중첩 구조.
export const MonteCarloParamsSchema = z.object({
  n_samples: z.number().int().min(10).max(10_000).default(1000),
  seed: z.number().int().min(0).default(42),
});
export type MonteCarloParams = z.infer<typeof MonteCarloParamsSchema>;

export const CreateMonteCarloRequestSchema = z.object({
  backtest_id: z.uuid(),
  params: MonteCarloParamsSchema.default({ n_samples: 1000, seed: 42 }),
});
export type CreateMonteCarloRequest = z.infer<typeof CreateMonteCarloRequestSchema>;

export const WalkForwardParamsSchema = z.object({
  train_bars: z.number().int().min(1),
  test_bars: z.number().int().min(1),
  step_bars: z.number().int().min(1).nullable().optional(),
  max_folds: z.number().int().min(1).max(100).default(20),
  // C13 — 옵티마이저 best_params 를 OOS 검증에 input_overrides 로 주입 (선택).
  // BE WalkForwardParams.best_params: dict[str, Decimal] parity. key = pine input
  // var_name, value = 최적값. Pydantic v2 가 JSON number→Decimal 무손실 변환.
  best_params: z
    .record(
      z.string(),
      z.number().refine(Number.isFinite, {
        message: "best_params value must be finite",
      }),
    )
    .optional(),
  // C13 진짜 OOS — fold별 재최적화(true WFO). param_space + kind 는 옵티마이저 run 에서
  // 온 검증완료 spec → FE passthrough, BE 가 ParamSpace.model_validate 로 재검증.
  // (ParamSpaceSchema 재파싱은 schema_version=1 genetic_selection_method 기본값 충돌 회피.)
  optimizer_param_space: z.custom<ParamSpace>().optional(),
  optimizer_kind: OptimizationKindSchema.optional(),
});
export type WalkForwardParams = z.infer<typeof WalkForwardParamsSchema>;

export const CreateWalkForwardRequestSchema = z.object({
  backtest_id: z.uuid(),
  params: WalkForwardParamsSchema,
});
export type CreateWalkForwardRequest = z.infer<typeof CreateWalkForwardRequestSchema>;

// Sprint 52 BL-224 P2 — param_grid superRefine 공통 helper (codex G.0 P1 권고).
// BE `apps/api/src/stress_test/schemas.py:144-164,212-227` 의 grid validator 와 정합:
// - 정확히 2 key
// - 각 key 의 value list non-empty
// - 전체 cell ≤ 9 (∏len(values))
// - 각 value 는 finite Decimal string (NaN/Infinity/empty reject)
const MAX_GRID_CELLS = 9 as const;

// Decimal string 검증: numeric parse 가능 + finite (NaN/Infinity reject) + non-empty.
// BE mirror: apps/api/src/common/strict_decimal_input.py StrictDecimalInput 와 정합 (BL-226).
function isFiniteDecimalString(s: string): boolean {
  if (s.length === 0) return false;
  // strict decimal grammar — optional sign + digits + optional fraction
  if (!/^-?\d+(\.\d+)?$/.test(s)) return false;
  const n = Number(s);
  return Number.isFinite(n);
}

function refineParamGrid(
  paramGrid: Record<string, string[]>,
  ctx: z.RefinementCtx,
  options: { exactKeyCount?: number; allowedKeys?: readonly string[] },
): void {
  const keys = Object.keys(paramGrid);
  if (options.exactKeyCount !== undefined && keys.length !== options.exactKeyCount) {
    ctx.addIssue({
      code: "custom",
      message: `param_grid must have exactly ${options.exactKeyCount} keys (got ${keys.length})`,
      path: ["param_grid"],
    });
  }
  if (options.allowedKeys !== undefined) {
    const allowed = new Set(options.allowedKeys);
    const invalidKeys = keys.filter((k) => !allowed.has(k));
    if (invalidKeys.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: `param_grid keys must be subset of ${JSON.stringify(options.allowedKeys)} (got ${JSON.stringify(invalidKeys)})`,
        path: ["param_grid"],
      });
    }
  }
  // non-empty value list 검증
  for (const key of keys) {
    const values = paramGrid[key] ?? [];
    if (values.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: `param_grid[${JSON.stringify(key)}] values must not be empty`,
        path: ["param_grid", key],
      });
    }
    // finite Decimal string 검증
    values.forEach((v, i) => {
      if (!isFiniteDecimalString(v)) {
        ctx.addIssue({
          code: "custom",
          message: `param_grid[${JSON.stringify(key)}][${i}] must be a finite Decimal string (NaN/Infinity/empty reject) (got ${JSON.stringify(v)})`,
          path: ["param_grid", key, i],
        });
      }
    });
  }
  // ≤9 cell 검증 (∏len(values))
  const cellCount = keys.reduce((acc, k) => acc * Math.max((paramGrid[k] ?? []).length, 1), 1);
  if (cellCount > MAX_GRID_CELLS) {
    ctx.addIssue({
      code: "custom",
      message: `param_grid cell count ${cellCount} exceeds ${MAX_GRID_CELLS} (Sprint 50 MVP 제한)`,
      path: ["param_grid"],
    });
  }
}

// Sprint 50 — Cost Assumption Sensitivity request. param_grid 는 string[] (Decimal serialized).
// 서버 9 cell 강제 (codex P1#5) + Sprint 52 BL-224 (FE superRefine) — fees/slippage subset 강제.
export const CostAssumptionParamsSchema = z
  .object({
    param_grid: z.record(z.string(), z.array(z.string())),
  })
  .superRefine((data, ctx) => {
    refineParamGrid(data.param_grid, ctx, {
      exactKeyCount: 2,
      allowedKeys: ["fees", "slippage"],
    });
  });
export type CostAssumptionParams = z.infer<typeof CostAssumptionParamsSchema>;

export const CreateCostAssumptionRequestSchema = z.object({
  backtest_id: z.uuid(),
  params: CostAssumptionParamsSchema,
});
export type CreateCostAssumptionRequest = z.infer<typeof CreateCostAssumptionRequestSchema>;

// Sprint 51 BL-220 — Param Stability request. param_grid 는 pine InputDecl.var_name → string[]
// (Decimal serialized). 서버 9 cell 강제 (Sprint 50 codex P1#5 패턴) + Sprint 52 BL-224
// (FE superRefine) — exactly 2 var_name + non-empty + ≤9 cell + finite Decimal string.
// var_name 자체는 pine 의존 (FE 에서 미리 알 수 없음) — key whitelist 없음.
export const ParamStabilityParamsSchema = z
  .object({
    param_grid: z.record(z.string(), z.array(z.string())),
  })
  .superRefine((data, ctx) => {
    refineParamGrid(data.param_grid, ctx, { exactKeyCount: 2 });
  });
export type ParamStabilityParams = z.infer<typeof ParamStabilityParamsSchema>;

export const CreateParamStabilityRequestSchema = z.object({
  backtest_id: z.uuid(),
  params: ParamStabilityParamsSchema,
});
export type CreateParamStabilityRequest = z.infer<typeof CreateParamStabilityRequestSchema>;

// ─── Indicator Convert ────────────────────────────────────────────────────────

export const ConvertIndicatorRequestSchema = z.object({
  code: z.string().min(10),
  strategy_name: z.string().default("Converted Strategy"),
  mode: z.enum(["full", "sliced"]).default("full"),
});
export type ConvertIndicatorRequest = z.infer<typeof ConvertIndicatorRequestSchema>;

export const ConvertIndicatorResponseSchema = z.object({
  converted_code: z.string(),
  input_tokens: z.number().int(),
  output_tokens: z.number().int(),
  warnings: z.array(z.string()).default([]),
  sliced_from: z.number().int().nullable(),
  sliced_to: z.number().int().nullable(),
  token_reduction_pct: z.number().nullable(),
});
export type ConvertIndicatorResponse = z.infer<typeof ConvertIndicatorResponseSchema>;
