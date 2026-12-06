// 전략 편집 라우트 레벨 Suspense fallback — App Router 규약.
// 이 라우트는 서버 prefetch 를 기다리므로, 자기 loading 이 없으면 가장 가까운
// strategies/loading.tsx(목록 표 스켈레톤)가 편집 진입 때 번쩍인다. 뷰와 같은 EditorSkeleton 을 그린다.
// import 는 독립 소형 모듈에서 — 뷰 파일을 물면 폴백이 페이지 청크에 묶인다 (모듈 헤더 주석).

import { EditorSkeleton } from "@/features/strategy/components/edit/editor-skeleton";

export default function StrategyEditLoading() {
  return <EditorSkeleton />;
}
