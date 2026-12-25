"use client";

// 온보딩 스텝 4: 백테스트 결과 요약 + CTA — C 디자인 언어 이식 (W3-E).
// 총수익 / 승률 / 트레이드 수 3 지표(ob-stat)만 간결히 표시 — 상세는 /backtests/:id 로.
// isError 분기(S1b ②)는 보존한다: 결과 조회 실패 시 완주 축하 헤드라인을 띄우지 않고
// (Surface Trust — 실데이터 없는 성공 표기 금지) 원인 A/B 를 구분해 안내한다.
// §4.9: metrics 스키마가 받치는 total_return / win_rate / completed_trades 만 렌더한다. 벤치마크·
// 승패 분해 같은 미백업 파생값은 만들지 않는다(프로토타입은 캐논 샘플이라 인쇄했으나 라이브 X).
// 예외는 풀이 문장(result-summary.ts)의 이긴 횟수 하나다 — 응답에 completed_trades 가 있고
// 승률 × 완료 거래가 정수일 때만 말한다.

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2Icon,
  ChartNoAxesCombinedIcon,
  ExternalLinkIcon,
  PencilLineIcon,
  RefreshCwIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { useBacktest } from "@/features/backtest/hooks";
import { deriveTradeCounts } from "@/features/backtest/trade-counts";
import {
  buildResultSummary,
  formatSignedPercent,
  toCalculatedDays,
} from "@/features/onboarding/result-summary";
import { StateBox } from "@/components/state-box";
import { StatValue } from "@/components/stat-value";
import { EMPTY_CELL } from "@/lib/labels";
import { InfoIcon } from "@/components/info-icon";

// win_rate 는 0~1 분수(decimalString). 퍼센트로 표기한다.
function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return EMPTY_CELL;
  return `${(value * 100).toFixed(2)}%`;
}

function toNumOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function Step4Result({
  backtestId,
  onFinish,
}: {
  backtestId: string | null;
  onFinish: () => void;
}) {
  const router = useRouter();
  const detail = useBacktest(backtestId ?? undefined);
  const metrics = detail.data?.metrics ?? null;

  const totalReturn = toNumOrNull(metrics?.total_return);
  const winRate = toNumOrNull(metrics?.win_rate);
  // BL-822 — 카드가 승률을 바로 옆에 인쇄하므로 거래 수도 **같은 분모**여야 한다.
  // num_trades 는 미청산까지 포함한 수(BE Sprint 31-E override)라 승률과 곱해서 정수가
  // 안 나온다. 목록 화면이 쓰는 수와도 같아진다.
  const counts = metrics ? deriveTradeCounts(metrics) : null;
  const numTrades = counts?.completed ?? null;
  const openTrades = counts?.open ?? 0;
  const isPending = detail.isLoading;
  const summary = buildResultSummary({
    totalReturn,
    winRate,
    // 카드의 numTrades 는 completed_trades 가 없으면 num_trades 로 접힌 값이라 문장에는 쓰지 않는다.
    completedTrades: metrics?.completed_trades ?? null,
    openTrades,
    periodDays: toCalculatedDays(detail.data),
  });

  // ── 결과 조회 실패 (isError 분기 보존) ─────────────────────────────────────
  if (backtestId && detail.isError) {
    const shortId = backtestId.slice(0, 8);
    return (
      <div>
        <div className="ob-lede">
          <span className="ob-lede-icon warn" aria-hidden="true">
            <TriangleAlertIcon strokeWidth={1.8} />
          </span>
          <div>
            <h2 className="ob-heading">결과를 불러오지 못했습니다</h2>
            <p className="ob-subtle break-keep">
              원인은 두 가지로 갈립니다. 어느 쪽인지에 따라 눌러야 할 버튼이 다릅니다.
            </p>
          </div>
        </div>

        <StateBox
          tone="failed"
          testId="onboarding-result-error"
          icon={<TriangleAlertIcon aria-hidden="true" />}
          title="결과를 불러오지 못했습니다."
          code={`GET /api/v1/backtests/${shortId}`}
        >
          <div className="ob-causes">
            <p className="ob-cause">
              <span className="ob-cause-tag">원인 A</span>
              <span>
                결과 조회 실패. 실행 ID 는 남아 있는데 서버가 결과를 돌려주지 않았습니다. 다시
                시도로 같은 ID 를 한 번 더 조회합니다.
              </span>
            </p>
            <p className="ob-cause">
              <span className="ob-cause-tag">원인 B</span>
              <span>
                세션 초기화. 온보딩 시작 시각에서 5분이 지나면 진행도가 첫 스텝으로 되돌아가면서
                실행 ID 를 잃습니다. 중간에 조작해도 이 5분은 연장되지 않습니다. 이때는 백테스트를
                다시 실행해야 합니다.
              </span>
            </p>
          </div>
          <div className="ob-actions center">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                void detail.refetch();
              }}
            >
              <RefreshCwIcon aria-hidden="true" />
              다시 시도
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => {
                onFinish();
                router.push("/dashboard");
              }}
              aria-label="대시보드로 이동"
            >
              대시보드로 이동
            </button>
          </div>
        </StateBox>
      </div>
    );
  }

  // ── 정상 결과 ──────────────────────────────────────────────────────────────
  const returnTone = totalReturn === null ? "" : totalReturn >= 0 ? " pos" : " neg";
  const winMeterWidth = winRate === null ? 0 : Math.max(0, Math.min(100, winRate * 100));

  return (
    <div>
      <div className="ob-lede">
        <span className="ob-lede-icon" aria-hidden="true">
          <CheckCircle2Icon strokeWidth={1.8} />
        </span>
        <div>
          <h2 className="ob-heading">첫 백테스트 완주</h2>
          <p className="ob-subtle break-keep">결과 요약을 확인하고 내 전략으로 이어 가세요.</p>
        </div>
      </div>

      <div className="ob-stats">
        <div className="ob-stat">
          <p className="kpi-label">총 수익률</p>
          <p className={`kpi-value mono${returnTone}`}>
            <StatValue isPending={isPending}>
              {totalReturn === null ? (
                <span
                  className="dim"
                  title="완료된 결과가 아직 없어 총 수익률을 계산할 수 없습니다."
                >
                  {EMPTY_CELL}
                </span>
              ) : (
                formatSignedPercent(totalReturn)
              )}
            </StatValue>
          </p>
          <div className="meter-void" aria-hidden="true" />
          <p className="kpi-foot">초기 자본 대비 누적 수익률입니다.</p>
        </div>

        <div className="ob-stat">
          <p className="kpi-label">승률</p>
          <p className="kpi-value mono">
            <StatValue isPending={isPending}>
              {winRate === null ? (
                <span className="dim" title="완료된 거래가 없어 승률의 분모가 없습니다.">
                  {EMPTY_CELL}
                </span>
              ) : (
                formatPercent(winRate)
              )}
            </StatValue>
          </p>
          {winRate === null ? (
            <div className="meter-void" aria-hidden="true" />
          ) : (
            <div className="meter">
              <span style={{ width: `${winMeterWidth}%` }} />
            </div>
          )}
          <p className="kpi-foot">완료 거래 기준 승리 비율입니다.</p>
        </div>

        <div className="ob-stat">
          <p className="kpi-label">완료 거래</p>
          <p className="kpi-value mono">
            <StatValue isPending={isPending}>
              {numTrades === null ? (
                <span
                  className="dim"
                  title="이 실행에서는 진입 조건이 한 번도 성립하지 않았습니다."
                >
                  {EMPTY_CELL}
                </span>
              ) : (
                numTrades
              )}
            </StatValue>
          </p>
          <div className="meter-void" aria-hidden="true" />
          <p className="kpi-foot">
            진입·청산이 완료된 건수입니다.
            {openTrades > 0 ? ` 미청산 ${openTrades}건은 제외했습니다.` : ""}
          </p>
        </div>
      </div>

      {summary !== null && (
        <div className="ob-aside" data-testid="onboarding-result-summary">
          <p className="ob-aside-label">쉽게 풀면</p>
          <p className="break-keep text-sm leading-relaxed text-[color:var(--ink-2)]">{summary}</p>
        </div>
      )}

      {backtestId && (
        <Link href={`/backtests/${backtestId}`} className="ob-link ob-report-link">
          <ChartNoAxesCombinedIcon aria-hidden="true" />
          상세 리포트 보기
          <ExternalLinkIcon aria-hidden="true" />
        </Link>
      )}

      {/* ===== 다음 단계 (프로토타입 04) — 한 번의 백테스트는 가설 하나. ===== */}
      <div className="ob-next">
        <p className="ob-next-title">다음 단계</p>
        <p className="ob-subtle break-keep">
          사용법을 익혔으니 이제 내 전략을 넣어 보세요. 샘플을 더 살펴보려면 그 아래 순서로 검증
          강도를 올릴 수 있습니다.
        </p>
        {/* 링크는 onFinish 를 부르지 않는다 — onFinish 는 진행도를 비워 이 화면을 1단계로 되돌리므로,
            뒤로 가기로 결과를 다시 볼 수 없게 된다. 진행도는 5분 TTL 이 정리한다. */}
        <div className="cta-row">
          <article className="card cta recommended">
            <span className="cta-badge">권장</span>
            <span className="cta-icon" aria-hidden="true">
              <PencilLineIcon />
            </span>
            <h3 className="cta-title">내 전략으로 해 보기</h3>
            <p className="cta-desc break-keep">
              방금 본 과정을 내 매매 규칙으로 똑같이 해 봅니다. 코드가 없어도 됩니다. 언제 사고 언제
              팔지 말로 적으면 AI 가 Pine 코드 초안을 만들어 줍니다.
            </p>
            <Link className="btn btn-primary btn-block" href="/strategies/new">
              Pine 코드가 있어요
            </Link>
            <Link className="btn btn-block" href="/strategies/new?start=ai">
              말로 설명할게요 (AI 초안)
            </Link>
          </article>

          <article className="card cta">
            <span className="cta-icon" aria-hidden="true">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
              </svg>
            </span>
            <h3 className="cta-title">파라미터 최적화</h3>
            <p className="cta-desc">
              12봉·26봉 같은 설정값을 조금씩 바꿔 돌려 보고, 이 결과가 특정 값에서만 나온 것은
              아닌지 확인합니다.
            </p>
            <p className="cta-meta">기본 방식은 한 번에 최대 9가지 조합 비교</p>
            <Link className="btn btn-block" href="/optimizer">
              최적화 실행
            </Link>
          </article>

          <article className="card cta">
            <span className="cta-icon" aria-hidden="true">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 17l4-6 4 3 4-8 6 11" />
                <line x1="3" y1="21" x2="21" y2="21" />
              </svg>
            </span>
            <h3 className="cta-title">스트레스 테스트</h3>
            <p className="cta-desc">
              거래 순서를 뒤섞었을 때 낙폭이 어디까지 벌어지는지 몬테카를로와 워크포워드로 봅니다.
            </p>
            <p className="cta-meta">이 백테스트의 거래를 그대로 입력으로 사용</p>
            <Link
              className="btn btn-block"
              href={backtestId ? `/backtests/${backtestId}` : "/backtests"}
            >
              스트레스 테스트 열기
            </Link>
          </article>

          <article className="card cta">
            <span className="cta-icon" aria-hidden="true">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <line x1="3" y1="10" x2="21" y2="10" />
                <line x1="7" y1="14.5" x2="11" y2="14.5" />
              </svg>
            </span>
            <h3 className="cta-title">데모 세션 연결</h3>
            <p className="cta-desc">
              Bybit 데모 한정. 가상 자금만 사용하며 실제 자금 손실은 없습니다. 같은 전략의 체결
              품질을 먼저 봅니다.
            </p>
            <p className="cta-meta">거래소 API 키 등록 필요</p>
            <Link className="btn btn-block" href="/trading">
              데모 연결 설정 열기
            </Link>
          </article>
        </div>
      </div>

      <p className="disclaimer ob-disclaimer">
        <InfoIcon />
        <span>
          백테스트 결과는 과거 데이터를 그대로 재생한 것이며, 미래 수익을 보장하지 않습니다.
        </span>
      </p>

      {/* 코퍼 주 액션은 위 'Pine 코드가 있어요' 하나. 완주 종료는 중립 버튼으로 둔다(섹션당 코퍼 1개). */}
      <div className="ob-actions end">
        <button
          className="btn"
          type="button"
          onClick={() => {
            onFinish();
            router.push("/dashboard");
          }}
          aria-label="대시보드로 이동"
        >
          대시보드로 이동
          <svg
            viewBox="0 0 24 24"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </button>
      </div>
    </div>
  );
}
