// 전략 편집 로딩 스켈레톤 — 라우트 loading.tsx 와 EditorView(isLoading)가 공유하는 shape 정본.
// ★독립 모듈인 이유: loading.tsx 가 editor-view(Monaco·탭 전체를 정적 import)를 물면 폴백이
//   페이지와 같은 청크에 묶여 코드가 내려오는 동안 폴백을 못 그린다 (backtest detail-skeleton 선례).
const EDITOR_META_SKELETON_KEYS = ["meta-1", "meta-2", "meta-3", "meta-4", "meta-5"] as const;
const EDITOR_SETTING_SKELETON_LINES = [
  { key: "setting-1", width: "72%", marginTop: 0 },
  { key: "setting-2", width: "64%", marginTop: 10 },
  { key: "setting-3", width: "56%", marginTop: 10 },
  { key: "setting-4", width: "48%", marginTop: 10 },
] as const;

// 로딩 스켈레톤 — 로드 완료 레이아웃의 주요 블록(헤더 제목+칩 행 · 소스 에디터 프레임 ·
// 진단 스트립 · 실행 설정 그리드)의 자리를 예약해 레이아웃 점프를 줄인다
// (backtest-detail-view 의 DetailSkeleton 선례).
export function EditorSkeleton() {
  return (
    <main className="page" aria-busy="true" data-testid="strategy-editor-skeleton">
      {/* 헤더 — 제목 줄 + 칩 행 */}
      <section className="card" aria-hidden="true">
        <div className="report">
          <div>
            <span className="sk" style={{ display: "block", width: 220, height: 32 }} />
            <div className="report-meta">
              {EDITOR_META_SKELETON_KEYS.map((key) => (
                <span
                  key={key}
                  className="sk"
                  style={{ display: "block", width: 74, height: 26 }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
      {/* 01 소스 — Monaco 프레임 자리. 에디터 본체 480 + 파일탭 toolbar 36 + 보더 2 ≈ 518
          (EditorMonacoWrapper 가 toolbar 를 얹으므로 480 만 예약하면 ~37px 점프가 남는다) */}
      <section className="section" aria-hidden="true">
        <div className="card">
          <div className="card-body">
            <span className="sk" style={{ display: "block", height: 518 }} />
          </div>
        </div>
      </section>
      {/* 02 진단 — 스트립 자리 */}
      <section className="section" aria-hidden="true">
        <div className="card">
          <div className="card-body">
            <span className="sk sk-line" style={{ width: "60%" }} />
          </div>
        </div>
      </section>
      {/* 03 실행 설정 — 그리드 카드 자리 */}
      <section className="section" aria-hidden="true">
        <div className="card">
          <div className="card-body">
            {EDITOR_SETTING_SKELETON_LINES.map((line) => (
              <span
                key={line.key}
                className="sk sk-line"
                style={{ width: line.width, marginTop: line.marginTop }}
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
