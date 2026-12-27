// Sprint 33-A (BL-150 partial) — ActivityTimelineChart 단위 테스트.
//
// 패턴: trading-chart.test.tsx 와 동일 (lightweight-charts 모듈 mock).
// 검증:
//  1) 빈 배열 → null 렌더 (defensive).
//  2) showEquity=false → 1 chart 인스턴스 (top pane only) + entries/closes 2 line series.
//  3) showEquity=true → 2 chart 인스턴스 (top + bottom equity pane).
//  4) Strict Mode 더블 invoke 없이 createChart 호출 횟수 정확.
//  5) Legend 항목 (Entries / Closes / Equity) 노출.
//  6) ErrorBoundary 미발동 — render 가 throw 하지 않음.
//  7) a11y — group role + aria-label 노출.

import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ChartMarker } from "@/components/charts/trading-chart";

import { CHART_PALETTE_FALLBACK } from "@/lib/chart-tokens";

import type { LiveSignalEvent } from "../../schemas";
import {
  buildActivityTimeline,
  buildActivityTimelineWithEquity,
  type ActivityTimelinePoint,
  type ActivityTimelineWithEquityPoint,
} from "../../utils";
import { ActivityTimelineChart } from "../activity-timeline-chart";

// --- lightweight-charts mock ---------------------------------------------

interface SeriesSpy {
  setData: ReturnType<typeof vi.fn>;
  applyOptions: ReturnType<typeof vi.fn>;
  setMarkers: ReturnType<typeof vi.fn>;
}

interface ChartSpy {
  addLineSeries: ReturnType<typeof vi.fn>;
  addAreaSeries: ReturnType<typeof vi.fn>;
  removeSeries: ReturnType<typeof vi.fn>;
  applyOptions: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  timeScale: ReturnType<typeof vi.fn>;
}

const createChartMock = vi.fn();
const chartInstances: ChartSpy[] = [];
const lineSeriesSetDataCalls: Array<Array<{ time: number; value: number }>> = [];

vi.mock("lightweight-charts", () => {
  return {
    createChart: (...args: unknown[]) => {
      createChartMock(...args);
      const chart: ChartSpy = {
        addLineSeries: vi.fn((): SeriesSpy => {
          const series: SeriesSpy = {
            setData: vi.fn((d: unknown) => {
              lineSeriesSetDataCalls.push(d as Array<{ time: number; value: number }>);
            }),
            applyOptions: vi.fn(),
            setMarkers: vi.fn(),
          };
          return series;
        }),
        addAreaSeries: vi.fn(
          (): SeriesSpy => ({
            setData: vi.fn(),
            applyOptions: vi.fn(),
            setMarkers: vi.fn(),
          }),
        ),
        removeSeries: vi.fn(),
        applyOptions: vi.fn(),
        remove: vi.fn(),
        timeScale: vi.fn(() => ({ fitContent: vi.fn() })),
      };
      chartInstances.push(chart);
      return chart;
    },
  };
});

// jsdom ResizeObserver mock.
type RoCallback = (entries: Array<{ contentRect: { width: number } }>) => void;
let roInstances: Array<{ cb: RoCallback; targets: Element[] }> = [];

class MockResizeObserver {
  cb: RoCallback;
  targets: Element[] = [];
  constructor(cb: RoCallback) {
    this.cb = cb;
    roInstances.push({ cb, targets: this.targets });
  }
  observe(target: Element) {
    this.targets.push(target);
  }
  unobserve() {}
  disconnect() {
    this.targets = [];
  }
}

// --- fixtures ------------------------------------------------------------

const POINTS: ActivityTimelinePoint[] = [
  {
    timestamp_ms: Date.parse("2026-05-01T12:00:00Z"),
    entries_in_window: 1,
    closes_in_window: 0,
  },
  {
    timestamp_ms: Date.parse("2026-05-01T12:01:00Z"),
    entries_in_window: 1,
    closes_in_window: 1,
  },
];

const POINTS_WITH_EQUITY: ActivityTimelineWithEquityPoint[] = [
  {
    timestamp_ms: Date.parse("2026-05-01T12:00:00Z"),
    entries_in_window: 1,
    closes_in_window: 0,
    cumulative_pnl: 0,
    // BL-458 — 출처는 필수다. 생산자(`buildActivityTimelineWithEquity`)가 반드시
    // 채우게 강제해, 색이 값과 어긋나는 상태를 타입으로 배제한다.
    cumulative_pnl_source: "estimated",
  },
  {
    timestamp_ms: Date.parse("2026-05-01T12:01:00Z"),
    entries_in_window: 1,
    closes_in_window: 1,
    cumulative_pnl: 12.34,
    cumulative_pnl_source: "confirmed",
  },
];

// --- tests ---------------------------------------------------------------

describe("ActivityTimelineChart (Sprint 33-A BL-150 partial)", () => {
  beforeEach(() => {
    createChartMock.mockClear();
    chartInstances.length = 0;
    lineSeriesSetDataCalls.length = 0;
    roInstances = [];
    (globalThis as unknown as { ResizeObserver: typeof MockResizeObserver }).ResizeObserver =
      MockResizeObserver;
  });

  afterEach(() => {
    delete (globalThis as unknown as { ResizeObserver?: unknown }).ResizeObserver;
  });

  it("renders nothing when data is empty (defensive)", async () => {
    const { container } = render(<ActivityTimelineChart data={[]} showEquity={false} />);
    await act(async () => {}); // chart 생성(dynamic import) microtask flush
    expect(container).toBeEmptyDOMElement();
    expect(createChartMock).not.toHaveBeenCalled();
  });

  it("creates exactly 1 chart instance when showEquity=false (counts pane only)", async () => {
    render(<ActivityTimelineChart data={POINTS} showEquity={false} />);
    await act(async () => {}); // chart 생성(dynamic import) microtask flush

    expect(createChartMock).toHaveBeenCalledTimes(1);
    expect(chartInstances).toHaveLength(1);

    // counts pane = entries (main line) + closes (benchmark line) → 2 line series.
    const chart = chartInstances[0]!;
    expect(chart.addLineSeries).toHaveBeenCalledTimes(2);
  });

  it("creates 2 chart instances when showEquity=true (counts + equity pane)", async () => {
    render(<ActivityTimelineChart data={POINTS_WITH_EQUITY} showEquity={true} />);
    await act(async () => {}); // chart 생성(dynamic import) microtask flush

    expect(createChartMock).toHaveBeenCalledTimes(2);
    expect(chartInstances).toHaveLength(2);

    // counts pane = 2 series (entries + closes).
    expect(chartInstances[0]!.addLineSeries).toHaveBeenCalledTimes(2);
    // equity pane = 1 series (cumulative_pnl).
    expect(chartInstances[1]!.addLineSeries).toHaveBeenCalledTimes(1);
  });

  it("legend shows Entries + Closes only when showEquity=false", async () => {
    render(<ActivityTimelineChart data={POINTS} showEquity={false} />);
    await act(async () => {}); // chart 생성(dynamic import) microtask flush

    expect(screen.getByText("Entries (window)")).toBeInTheDocument();
    expect(screen.getByText("Closes (window)")).toBeInTheDocument();
    expect(screen.queryByText(/Equity/)).not.toBeInTheDocument();
  });

  it("legend shows Equity (PnL) item when showEquity=true", async () => {
    render(<ActivityTimelineChart data={POINTS_WITH_EQUITY} showEquity={true} />);
    await act(async () => {}); // chart 생성(dynamic import) microtask flush

    expect(screen.getByText("Entries (window)")).toBeInTheDocument();
    expect(screen.getByText("Closes (window)")).toBeInTheDocument();
    expect(screen.getByText("Equity (PnL, USDT)")).toBeInTheDocument();
  });

  it("respects 60/40 height ratio when showEquity=true (top=115, bottom=77 for height=192)", async () => {
    render(<ActivityTimelineChart data={POINTS_WITH_EQUITY} showEquity={true} height={192} />);
    await act(async () => {}); // chart 생성(dynamic import) microtask flush

    const top = createChartMock.mock.calls[0]![1] as { height: number };
    const bottom = createChartMock.mock.calls[1]![1] as { height: number };
    expect(top.height).toBe(115); // round(192 * 0.6)
    expect(bottom.height).toBe(77); // round(192 * 0.4)
  });

  it("uses full height for counts pane when showEquity=false", async () => {
    render(<ActivityTimelineChart data={POINTS} showEquity={false} height={192} />);
    await act(async () => {}); // chart 생성(dynamic import) microtask flush

    const top = createChartMock.mock.calls[0]![1] as { height: number };
    expect(top.height).toBe(192);
  });

  it("setData receives ascending epoch-seconds time (lightweight-charts contract)", async () => {
    render(<ActivityTimelineChart data={POINTS} showEquity={false} />);
    await act(async () => {}); // chart 생성(dynamic import) microtask flush

    // 첫 setData = entries main line series.
    expect(lineSeriesSetDataCalls.length).toBeGreaterThanOrEqual(1);
    const first = lineSeriesSetDataCalls[0]!;
    expect(first).toHaveLength(2);
    // time 은 number (epoch seconds).
    expect(typeof first[0]!.time).toBe("number");
    // ascending 정렬.
    expect(first[0]!.time).toBeLessThan(first[1]!.time);
  });

  it("figure role + caption for a11y", async () => {
    render(<ActivityTimelineChart data={POINTS} showEquity={false} />);
    await act(async () => {}); // chart 생성(dynamic import) microtask flush

    const group = screen.getByRole("figure", {
      name: /Live session activity timeline/,
    });
    expect(group).toBeInTheDocument();
  });

  it("does not throw — render completes without ErrorBoundary trigger", async () => {
    // currentColor regression (Sprint 30 BL-157) 재현 방어 — 렌더 자체가 throw X.
    // trading-chart wrapper 가 hex 색상으로 명시적 변환했으므로 안전.
    expect(() => {
      render(<ActivityTimelineChart data={POINTS_WITH_EQUITY} showEquity={true} />);
    }).not.toThrow();
    await act(async () => {}); // chart 생성(dynamic import) microtask flush
  });

  it("cleanup — chart.remove() on unmount (no leak)", async () => {
    const { unmount } = render(
      <ActivityTimelineChart data={POINTS_WITH_EQUITY} showEquity={true} />,
    );
    await act(async () => {}); // chart 생성(dynamic import) microtask flush
    expect(chartInstances).toHaveLength(2);
    chartInstances.forEach((c) => expect(c.remove).not.toHaveBeenCalled());

    unmount();
    chartInstances.forEach((c) => expect(c.remove).toHaveBeenCalledTimes(1));
  });

  // 시간축 — 생산자(`buildActivityTimeline*`)부터 차트 `setData` 까지 이어서 잰다.
  // ★vitest 는 en-US 라 `toLocaleString()` 글자를 `Date.parse` 로 되읽는 코드도 통과한다.
  //   그래서 한국어 브라우저가 돌려주는 글자를 흉내 낸다.
  describe("시간축은 실제 봉 시각이다", () => {
    const seconds = (iso: string) => Date.parse(iso) / 1000;
    const event = (
      bar_time: string,
      sequence_no: number,
      action: "entry" | "close",
    ): LiveSignalEvent => ({
      id: "00000000-0000-0000-0000-000000000000",
      session_id: "00000000-0000-0000-0000-000000000001",
      bar_time,
      sequence_no,
      action,
      direction: "long",
      trade_id: "T",
      qty: "1",
      comment: "",
      status: "dispatched",
      order_id: null,
      error_message: null,
      retry_count: 0,
      created_at: bar_time,
      dispatched_at: bar_time,
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("한국어 로케일에서도 카운트·equity 축에 실제 봉 시각을 넘긴다", async () => {
      const korean = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "medium" });
      vi.spyOn(Date.prototype, "toLocaleString").mockImplementation(function (this: Date) {
        return korean.format(this);
      });
      // 전제 — 이 글자는 되읽을 수 없다. 되읽히면 이 테스트는 결함을 재현하지 못한다.
      expect(Date.parse(new Date("2026-05-01T12:00:00Z").toLocaleString())).toBeNaN();

      const bars = ["2026-05-01T12:00:00Z", "2026-05-01T12:05:00Z", "2026-05-02T00:00:00Z"];
      const data = buildActivityTimelineWithEquity(
        [event(bars[0]!, 0, "entry"), event(bars[1]!, 0, "close"), event(bars[2]!, 0, "entry")],
        [{ timestamp_ms: Date.parse(bars[1]!), cumulative_pnl: "12.34", source: "confirmed" }],
      );
      render(<ActivityTimelineChart data={data} showEquity={true} />);
      await act(async () => {}); // chart 생성(dynamic import) microtask flush

      // setData 순서 = entries · closes · equity.
      expect(lineSeriesSetDataCalls).toHaveLength(3);
      for (const series of lineSeriesSetDataCalls) {
        expect(series.map((p) => p.time)).toEqual(bars.map(seconds));
      }
    });

    it("같은 봉의 이벤트는 그 봉이 끝난 상태(마지막 점) 하나로 그린다", async () => {
      // 공용 차트는 같은 시각의 **첫** 점만 남긴다. 접지 않고 넘기면 두 봉 모두 청산이 빠진다.
      const first = "2026-05-01T12:00:00Z";
      const last = "2026-05-01T12:05:00Z";
      const data = buildActivityTimeline([
        event(first, 0, "entry"),
        event(first, 1, "close"),
        event(last, 0, "entry"),
        event(last, 1, "entry"),
        event(last, 2, "close"),
      ]);
      render(<ActivityTimelineChart data={data} showEquity={false} />);
      await act(async () => {}); // chart 생성(dynamic import) microtask flush

      expect(lineSeriesSetDataCalls).toEqual([
        [
          { time: seconds(first), value: 1 },
          { time: seconds(last), value: 3 },
        ],
        [
          { time: seconds(first), value: 1 },
          { time: seconds(last), value: 2 },
        ],
      ]);
    });

    it("같은 봉의 equity 는 값과 출처 색이 함께 마지막 점을 따른다", async () => {
      const first = "2026-05-01T12:00:00Z";
      const last = "2026-05-01T12:05:00Z";
      const point = (
        iso: string,
        cumulative_pnl: number,
        cumulative_pnl_source: "confirmed" | "estimated",
      ): ActivityTimelineWithEquityPoint => ({
        timestamp_ms: Date.parse(iso),
        entries_in_window: 1,
        closes_in_window: 1,
        cumulative_pnl,
        cumulative_pnl_source,
      });
      render(
        <ActivityTimelineChart
          data={[
            point(first, -4, "estimated"),
            point(first, -6, "confirmed"),
            point(last, 3, "confirmed"),
            point(last, 5, "estimated"),
          ]}
          showEquity={true}
        />,
      );
      await act(async () => {}); // chart 생성(dynamic import) microtask flush

      expect(lineSeriesSetDataCalls[2]).toEqual([
        { time: seconds(first), value: -6 },
        { time: seconds(last), value: 5, color: CHART_PALETTE_FALLBACK.axis },
      ]);
    });
  });

  // 사용 안 하지만 marker 타입 import 가 깨지지 않는지 정적 확인.
  it("ChartMarker type is importable (compile-only sanity)", async () => {
    const sample: ChartMarker = {
      time: 0,
      position: "aboveBar",
      color: "#000",
      shape: "circle",
    };
    expect(sample.shape).toBe("circle");
  });
});
