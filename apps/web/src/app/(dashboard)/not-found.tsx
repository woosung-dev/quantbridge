// 셸 안 404 — 대시보드 라우트가 notFound() 를 부르면 셸의 `<main id="main-content">` 안에 그려진다.
// 이 파일이 없으면 Turbopack 이 이 층에 app/not-found.tsx 를 넣어 `<main>` 과 id 가 둘이 된다.

import { NotFoundContent } from "@/components/not-found-content";

export default function DashboardNotFound() {
  return (
    <div className="page">
      <NotFoundContent />
    </div>
  );
}
