# QuantBridge — Pre-commit (husky + lint-staged)

> **목적:** 커밋 전 자동 린트/포맷 훅 가이드.
> **SSOT:** [`package.json`](../../package.json) `lint-staged` + [`.husky/pre-commit`](../../.husky/pre-commit). 본 문서는 의도/우회 정책.

---

## 1. 개요

루트 `package.json`은 husky/lint-staged 훅 전용. apps/web/backend 도구는 각자 독립.

```bash
# 최초 클론 후
pnpm install   # 루트에서 husky install 자동 실행
```

---

## 2. 트리거되는 검사

`package.json` `lint-staged` 설정:

| 스테이징한 파일 | 실행 명령 |
| --- | --- |
| `apps/web/**/*.{ts,tsx,mjs,css,json}` | `biome check --write --no-errors-on-unmatched` |
| `apps/api/**/*.py` | `ruff check --fix --exit-non-zero-on-fix` → `ruff check` → `ruff format` |

Biome의 포함·제외 경로는 [프런트엔드 설정](../../apps/web/biome.jsonc)을 따른다.

---

## 3. 흐름

```bash
git add <file>
git commit -m "..."
# → husky pre-commit hook 발동
# → lint-staged: 변경된 파일에만 검사 실행
# → 자동 수정 적용 후 commit 진행
# → 린트 실패 시 commit 차단
```

---

## 4. 우회 정책

> 구 `sprint-kickoff-template.md` §방법론 규칙(2026-08-21 삭제, 원문 `git show 9e91809c:docs/development/workflows/sprint-kickoff-template.md`)에서 가져온 규칙:
> **`--no-verify` 절대 금지. 사용자 명시 승인 시만 허용.**

이유:

- 로컬 우회는 CI에서 동일 검사로 다시 막힘 → 무의미한 시간 낭비
- 우회 커밋이 main에 들어가면 추적 불가
- 정책 위반 시 lessons.md에 사례 기록

### 예외 (사용자 승인 필요)

- WIP 커밋 (push 안 함) + 다음 commit에 즉시 lint 통과
- 외부 의존성 변경으로 일시적 lint 충돌 (예: 신규 라이브러리 type stub 누락) — 최대 1 PR 내 해소

---

## 5. 자주 발생하는 문제

### 5.1 `ruff check --fix` 후에도 commit 차단

- ruff가 fix 못하는 위반 (type, naming) — 수동 수정 필요
- 메시지 확인 후 IDE에서 수정 → 재 `git add` → 재 commit

### 5.2 프런트엔드 린트나 포맷 오류 확인

`cd apps/web && pnpm lint`로 전체 프런트엔드를 검사한다. 파일 하나의 수정 결과를 확인하려면 같은 디렉터리에서 `pnpm exec biome check --write <path>`를 실행하고 diff를 검토한다.

### 5.3 `.husky/pre-commit` 권한 에러

```bash
chmod +x .husky/pre-commit
```

### 5.4 husky가 동작 안 함

- `pnpm install` 재실행 (루트에서) — `prepare: husky` 스크립트로 셋업
- `.git/hooks/pre-commit` 심링크 존재 확인

---

## 6. 참고

- husky: https://typicode.github.io/husky/
- lint-staged: https://github.com/okonet/lint-staged
- ruff: https://docs.astral.sh/ruff/
- [Biome 단독 운용 결정과 React 훅 수동 검토 범위](../adr/039-frontend-biome.md)

---

## 변경 이력

- **2026-04-16** — 초안 작성 (Sprint 5 Stage A)
