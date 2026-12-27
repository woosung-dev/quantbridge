// 셸 밖 404 — 없는 주소. 감싸는 레이아웃에 `<main>` 이 없어 skip link 목적지(#main-content)를 여기서 준다.
// 대시보드 라우트의 notFound() 는 app/(dashboard)/not-found.tsx 가 받는다.

import { NotFoundContent } from "@/components/not-found-content";

export default function NotFound() {
  return (
    <main id="main-content" className="page">
      <NotFoundContent />
    </main>
  );
}
