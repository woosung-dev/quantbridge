// 서버/클라이언트 공용 query key factory.
// hooks.ts는 "use client"이므로 RSC에서 직접 import 시 제약 → 여기를 pure module로 분리.
// apps/web/AGENTS.md §3 — Query Key 하드코딩 금지.
//
// Sprint FE-02: factory 시그니처에 `userId` identity 추가 (Clerk JWT 교체 시 cache 격리).
// 모든 호출부는 `useAuth().userId ?? "anon"` 를 맨 앞 인자로 넘긴다.

import type { StrategyListQuery } from "./schemas";

export const strategyKeys = {
  codeResultDetail: (userId: string, id: string) =>
    ["code-strategies", userId, "detail", id] as const,
  all: (userId: string) => ["strategies", userId] as const,
  lists: (userId: string) => [...strategyKeys.all(userId), "list"] as const,
  list: (userId: string, query: StrategyListQuery) =>
    [...strategyKeys.lists(userId), query] as const,
  details: (userId: string) => [...strategyKeys.all(userId), "detail"] as const,
  detail: (userId: string, id: string) => [...strategyKeys.details(userId), id] as const,
  parse: (userId: string) => [...strategyKeys.all(userId), "parse"] as const,
  // provider 모델 카탈로그 — 전략과 무관하지만 같은 feature 가 쓴다.
  llmModels: (userId: string) => [...strategyKeys.all(userId), "llm-models"] as const,
  // [ADR-040] 전략 브리핑 — 전략 id 단위. detail 하위가 아니라 detail 무효화로는 안 갱신된다 —
  // pine_source 저장 시 `useUpdateStrategy` 가 brief 를 무효화하고 narrative(id 접두)를 reset 한다.
  brief: (userId: string, id: string) => [...strategyKeys.all(userId), "brief", id] as const,
  // [ADR-040] 해설 층 — brief 와 **다른 키**다. 해설만 실패해도 브리핑 캐시가 안 죽는다.
  // ★고른 모델이 **키에 들어간다.** 안 넣으면 모델을 바꿔도 직전 모델의 답이 캐시에서 나온다
  //   (서버에 해설 캐시가 없으므로 이 키가 유일한 캐시다).
  narrative: (userId: string, id: string, choice?: { provider: string; model: string } | null) =>
    [...strategyKeys.all(userId), "narrative", id, choice ?? "default"] as const,
  // Sprint 7b FIX: 마운트 자동 파싱용 — useQuery 기반 (StrictMode-safe idempotent).
  // 소스 전체를 key로 쓰면 같은 코드에 대한 중복 파싱 방지.
  parsePreview: (userId: string, pineSource: string) =>
    [...strategyKeys.parse(userId), "preview", pineSource] as const,
};
