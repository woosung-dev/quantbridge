// zod 의 유일한 입구 — 소비 파일은 `import * as z from "@/lib/zod"` 로 가져온다.
//
// 쓰지 않는 로케일 46개를 번들에서 빼고, 그때 함께 떨어지는 영어 문구 등록을 여기서 되살린다.
// 세 줄 모두 2026-12-26 빌드로 쟀다(zod 4.3.6 · Next 16.2.4 Turbopack).
// - 루트 `zod` 를 연다. `zod/v4` 로 열면 로케일이 전부 남는다.
// - `config(en())` 를 지우면 기본 오류 문구가 전부 `Invalid input` 이 된다.
// - `{ z }` 로 가져오거나 `z.z` 를 쓰는 파일이 하나라도 있으면 로케일이 전부 돌아온다.
//   lint 는 `{ z }` 만 막고 `z.z` 는 보지 못한다.
// vitest 는 트리셰이킹을 하지 않아 셋 다 잡지 못한다. 판정은 `pnpm build` 산출물로 한다.

// biome-ignore-start lint/style/noRestrictedImports: zod 를 직접 여는 유일한 파일이다(위 근거).
import { config } from "zod/v4/core";
import en from "zod/v4/locales/en.js";

export * from "zod";
// biome-ignore-end lint/style/noRestrictedImports: 위 참조

config(en());
