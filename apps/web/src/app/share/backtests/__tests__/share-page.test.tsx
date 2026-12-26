// Public share page (200 / 410 / 404 / network error 분기) — Sprint 41 Worker H
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-base", () => ({ getApiBase: () => "http://test.api" }));

import SharedBacktestPage from "../[token]/page";

const realFetch = global.fetch;

beforeEach(() => {
  global.fetch = vi.fn() as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
  vi.clearAllMocks();
});

const mockOk = (json: object) =>
  ({
    ok: true,
    status: 200,
    json: async () => json,
  }) as unknown as Response;
const mockStatus = (status: number) =>
  ({ ok: false, status, json: async () => ({}) }) as unknown as Response;

const SAMPLE_DETAIL = {
  id: "1a4b7c2d-3e5f-4a6b-8c9d-0e1f2a3b4c5d",
  strategy_id: "2b5c8d3e-4f6a-4b7c-9d0e-1f2a3b4c5d6e",
  symbol: "BTCUSDT",
  timeframe: "1h",
  period_start: "2024-01-01T00:00:00+00:00",
  period_end: "2024-01-31T00:00:00+00:00",
  status: "completed",
  created_at: "2024-01-01T00:00:00+00:00",
  completed_at: "2024-01-31T01:00:00+00:00",
  initial_capital: "10000",
  config: null,
  metrics: {
    total_return: "0.42",
    sharpe_ratio: "1.85",
    max_drawdown: "-0.12",
    win_rate: "0.60",
    num_trades: 24,
  },
  equity_curve: [
    { timestamp: "2024-01-01T00:00:00+00:00", value: "10000" },
    { timestamp: "2024-01-31T00:00:00+00:00", value: "14200" },
  ],
  error: null,
};

describe("SharedBacktestPage (server component)", () => {
  it("200 — 백테스트 메트릭과 CTA 가 렌더된다", async () => {
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockOk(SAMPLE_DETAIL));
    const ui = await SharedBacktestPage({
      params: Promise.resolve({ token: "tkn-ok" }),
    });
    render(ui);
    expect(screen.getByText(/BTCUSDT/)).toBeInTheDocument();
    expect(screen.getByText(/총 수익률/)).toBeInTheDocument();
    expect(screen.getByText(/미기록: 요청 기간과 같다고 보장할 수 없습니다/)).toBeVisible();
    // CTA 가 banner + footer 양쪽에 노출되므로 최소 1개 이상
    expect(screen.getAllByText(/QuantBridge 시작하기/).length).toBeGreaterThan(0);
  });

  it("공개 리포트도 저장된 실제 구간·누락을 표시한다", async () => {
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockOk({
        ...SAMPLE_DETAIL,
        data_coverage: {
          actual_start: "2024-01-02T00:00:00Z",
          actual_end: "2024-01-30T00:00:00Z",
          bar_count: 672,
          expected_bars: 721,
          missing_bars: 49,
        },
      }),
    );
    render(await SharedBacktestPage({ params: Promise.resolve({ token: "tkn-coverage" }) }));
    expect(screen.getByText("2024-01-02 00:00 ~ 2024-01-30 00:00")).toBeVisible();
    expect(screen.getByText("672 / 721")).toBeVisible();
    expect(screen.getByTestId("backtest-data-incomplete-note")).toBeVisible();
  });

  it("200 — 상단 SharePublicBanner 가 렌더되고 read-only 안내가 노출된다", async () => {
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockOk(SAMPLE_DETAIL));
    const ui = await SharedBacktestPage({
      params: Promise.resolve({ token: "tkn-ok" }),
    });
    render(ui);
    const banner = screen.getByTestId("share-public-banner");
    expect(banner).toBeInTheDocument();
    // region 이름으로 찾아간다. 바뀌지 않는 안내라 live region 은 아니다.
    // ★role 은 속성이 아니라 **계산된 값**으로 잰다. 배너는 `<section aria-label>` 이라
    //   암묵 role 이 region 이고, 명시 role="region" 은 useSemanticElements 위반이었다.
    expect(banner).not.toHaveAttribute("aria-live");
    expect(screen.getByRole("region", { name: "공유 링크 안내" })).toBe(banner);
    expect(screen.getByText(/읽기 전용 백테스트 결과입니다/)).toBeInTheDocument();
  });

  it("410 — 시각 안내 (illustration + signup CTA)", async () => {
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockStatus(410));
    const ui = await SharedBacktestPage({
      params: Promise.resolve({ token: "tkn-revoked" }),
    });
    render(ui);
    expect(screen.getByText(/공유 링크가 해제되었습니다/)).toBeInTheDocument();
    // ErrorIllustration 패턴 차용 검증
    expect(screen.getByTestId("share-revoked-icon")).toBeInTheDocument();
    expect(screen.getByTestId("share-revoked-backdrop")).toBeInTheDocument();
    expect(screen.getByText(/QuantBridge 시작하기/)).toBeInTheDocument();
  });

  it("404 — 시각 안내 (illustration + signup CTA)", async () => {
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockStatus(404));
    const ui = await SharedBacktestPage({
      params: Promise.resolve({ token: "tkn-missing" }),
    });
    render(ui);
    expect(screen.getByText(/공유 링크를 찾을 수 없습니다/)).toBeInTheDocument();
    expect(screen.getByTestId("share-not-found-icon")).toBeInTheDocument();
    expect(screen.getByTestId("share-not-found-backdrop")).toBeInTheDocument();
    expect(screen.getByText(/QuantBridge 시작하기/)).toBeInTheDocument();
  });

  it.each([
    ["410", mockStatus(410)],
    ["404", mockStatus(404)],
  ])("%s — 최소 높이가 모바일 주소창을 뺀 보이는 높이(dvh)를 따른다", async (_name, response) => {
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(response);
    render(await SharedBacktestPage({ params: Promise.resolve({ token: "tkn-dvh" }) }));
    expect(screen.getByRole("main")).toHaveClass("min-h-[80dvh]");
  });

  it("네트워크 에러 — 고정 안내만 렌더하고 내부 오류 원문은 노출하지 않는다", async () => {
    const internalDetail = "http://internal.example:8100/private?token=secret-value";
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error(internalDetail),
    );
    const ui = await SharedBacktestPage({
      params: Promise.resolve({ token: "tkn-err" }),
    });
    render(ui);
    expect(screen.getByRole("heading", { name: "잠시 후 다시 시도해 주세요" })).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(internalDetail);
  });

  it.each([
    ["200 본문", mockOk(SAMPLE_DETAIL)],
    ["410 해제", mockStatus(410)],
    ["404 없음", mockStatus(404)],
    ["그 밖의 오류", mockStatus(500)],
  ])("%s — skip link 목적지 #main-content 가 main 하나다", async (_name, response) => {
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(response);
    const { container } = render(
      await SharedBacktestPage({ params: Promise.resolve({ token: "tkn-skip" }) }),
    );
    const targets = container.querySelectorAll("#main-content");
    expect(targets).toHaveLength(1);
    expect(targets[0]).toBe(screen.getByRole("main"));
  });

  it("generateMetadata — og:image path 가 token 기반으로 생성", async () => {
    const { generateMetadata } = await import("../[token]/page");
    const meta = await generateMetadata({
      params: Promise.resolve({ token: "abc-123" }),
    });
    const og = meta.openGraph;
    expect(og?.images).toEqual(["/share/backtests/abc-123/opengraph-image"]);
  });
});

describe("SharedBacktestPage — 대용량 equity_curve", () => {
  // `equity_curve` 는 OHLCV 바 하나당 1 포인트다(백엔드 `_compute_equity_curve`
  // = "bar-by-bar equity 재구성"). 1년 1분봉이면 ~525,600 포인트다.
  // 예전 구현은 `Math.min(...values)` 를 썼는데 spread 는 인자 개수 상한이라
  // Node 22 실측 ≈ 124,000 부터 RangeError 를 던진다. 이 페이지는 force-dynamic
  // 서버 컴포넌트라 던지면 **공개 공유 링크가 500** 이 된다.
  const HUGE = 130_000;

  const hugeCurve = Array.from({ length: HUGE }, (_, i) => ({
    timestamp: new Date(Date.UTC(2024, 0, 1) + i * 60_000).toISOString(),
    // 톱니 — 스케일 계산이 실제로 전 구간을 보는지 확인할 수 있게 한다.
    value: String(10_000 + (i % 1_000)),
  }));

  it(`${HUGE.toLocaleString("en-US")} 포인트에서도 던지지 않고 렌더된다`, async () => {
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockOk({ ...SAMPLE_DETAIL, equity_curve: hugeCurve }),
    );

    const ui = await SharedBacktestPage({
      params: Promise.resolve({ token: "tkn-huge" }),
    });
    render(ui);

    expect(screen.getByText(/자산 곡선 미리보기/)).toBeInTheDocument();
    const svg = screen.getByRole("img", { name: /Equity curve sparkline/i });
    expect(svg).toBeInTheDocument();
  });

  it("path 명령 수가 표본 상한에 묶인다 — HTML 응답이 포인트 수에 비례해 부풀지 않는다", async () => {
    (global.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockOk({ ...SAMPLE_DETAIL, equity_curve: hugeCurve }),
    );

    const ui = await SharedBacktestPage({
      params: Promise.resolve({ token: "tkn-huge-path" }),
    });
    render(ui);

    // 배너 아이콘 등 다른 svg 가 먼저 잡히지 않도록 스파크라인을 지정한다.
    const sparkline = screen.getByRole("img", {
      name: /Equity curve sparkline/i,
    });
    const d = sparkline.querySelector("path")?.getAttribute("d") ?? "";
    const commands = d.match(/[ML]/g)?.length ?? 0;
    expect(commands).toBeGreaterThan(1);
    // 가로 600px 이므로 픽셀당 1 표본 + 마지막 점 보정까지가 상한이다.
    expect(commands).toBeLessThanOrEqual(601);
    // 포인트 수에 비례했다면 13만 개였을 것이다.
    expect(commands).toBeLessThan(HUGE / 100);
  });
});
