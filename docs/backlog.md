# QuantBridge — Refactoring Backlog

> **열린 백로그 — ACTIVE ∪ PARTIAL.** DEFERRED 는 [`backlog-deferred.md`](./backlog-deferred.md),
> RESOLVED 는 **파일이 아니라 삭제**다(`AGENTS.md` §6 — 끝난 것은 git 이 갖는다).
> ★**tombstone (ADR-026 §5).** 옛 본문이 가리키던 `_archived.md`(Resolved + stale 137건)·`_deferred.md`(부활 가능 8건)는
> 2026-08-06 문서 대개편에서 삭제됐다 — 원문 = `git show 0f0f0b06:docs/archive/refactoring-backlog/_archived.md`
> (`_deferred.md` 동일 경로). 그 뒤 강등분(2026-08-06 entry-set-divergence)의 본문 = `git show 23a9fcd4:docs/backlog.md`.
> ★`docs-audit.sh` 는 2026-08-19 [ADR-037] 로 철거됐다 — **치지 마라, 없다**(아래 검사기 절 참조).
> ★**2026-08-13 docs-diet.** RESOLVED **78건**의 본문을 접었다 — 각 섹션에 `### BL-nnn` 헤더 +
> `**Priority:**`(또는 `**우선순위:**`) + `**상태:**` + **원래 있던 경우에 한해** `**Title:**` 을 남기고
> 나머지는 `📦 본문 접힘` 1줄로 대체했다. 접힌 78건의 원문 전량 = `git show 8abd0d67:docs/backlog.md`.
> ★**수치는 여기 박지 않는다** — 이 헤더 자신이 파일 크기를 바꾸므로 박는 순간 stale 이다. `wc -m` 으로 재라.
>
> ---
>
> ★★★**2026-08-23 원장 다이어트 tombstone — 삭제된 것과 그 좌표.**
> **복원 좌표 = `git show 21e40d5c:docs/backlog.md`** (`backlog-deferred.md`·`backlog-resolved.md` 동일 SHA).
>
> | 무엇 | 몇 건 | 왜 |
> | --- | --- | --- |
> | `backlog-resolved.md` **파일 전체** | 159 | 끝난 것의 기록. git 이 이미 원문을 갖는다 |
> | DEFERRED 섹션 | 160 | **트리거가 「그 코드 만질 때 / 그게 필요해질 때」인 조건부 메모**. 원장에서 골라질 일이 없다 |
> | ACTIVE 섹션 | 10 | 사용자 결정 3건(아래)이 닫았다 — **BL-003 · BL-014 · BL-186 · BL-458 · BL-492 · BL-591 · BL-638 · BL-648 · BL-667 · BL-736** |
> | `status.md` ⓪ 표 취소선 행 | 43 | 끝난 일의 취소선이 매 세션 22k 토큰을 먹고 있었다 |
>
> **판정 근거 = 2026-08-23 사용자 결정 3건:**
> ⑴ **실자금(mainnet) 안 간다** — Bybit demo 만. money-path 「실자금 정밀도」 축을 닫는다
> ⑵ **Beta 외부 공개 당분간 안 연다** — 「사용자 수요 등장 시」 전제 항목을 닫는다
> ⑶ **멀티 거래소 안 한다** — Bybit 하나. OKX·Binance 전제 항목을 닫는다
> 셋 중 하나라도 뒤집히면 위 SHA 에서 해당 축을 되살려라 — **다시 쓰지 말고 되살려라.**
>
> ★★**2026-08-30 원장 트리아주 tombstone — 종결 12건(40 → 28).** 원문 = `git show 165b1e97:docs/backlog.md`(`backlog-deferred.md` 동일 SHA).
> **배치 1(5건) — 닫는 근거가 이미 자기 섹션 본문에 있었다:** [BL-453] 「⇒ 종결 후보다」 자기 선언(선언·사용 두 축 모두 CI 가드 green) ·
> [BL-371] 트리거 「post-Beta」가 결정 ⑵ 로 **발화 불가** · [BL-776] 2026-08-19 결정 「개방 유지 + 카피 수정」이 이미 닫음 ·
> [BL-792]·[BL-796] 트리거 대상이 레포에 **0건**.
> **배치 2(3건) — 2026-08-23 결정 3건이 트리거를 죽였다:** [BL-434] 잔여 근거가 [BL-437] **죽은 앵커**를 가리키고 남은 Partial-mode
> limit-TP 는 dogfood 실측 「Bybit flat 시 자동취소」 · [BL-661] 앞절 「실자금 전환 전」이 결정 ⑴ 로 사망하고 **조용한 실패는 이미 제거**
> (409 + 잔량 출력 + exit 3) · [BL-489] **처방이 없다** — 원장이 든 2-pass 가 고정점 논증으로 반증돼 착수하면 반증된 처방을 구현한다.
> **배치 3(4건) — 목적 달성 · 전제 소멸 · 중복:** [BL-641] **목적이 달성됐다**(2026-08-29 게이트
> `✓ 24.0182h ≥ 24h · 실격 0 · 누적 **3회** · exit 0 = PASS`)이고 이것이 선행이던 [BL-003] 은 결정 ⑴ 로 이미 삭제 ·
> [BL-519] **전제가 실태와 다르다** — 서버 API 는 컨테이너가 아니라 **systemd** 로 뜨고
> `tools/scripts/api-service.sh:152` 가 `Environment=PROMETHEUS_MULTIPROC_DIR=` 를 **이미 주입**한다
> (compose 에 `api:` 서비스는 여전히 없으므로 **컨테이너 API 로 가면 되살려라**) ·
> [BL-619] 관측 장치 배치 후 재관측 **0건**(15.30h 창 · 2분 공백 0) — 부검할 사건이 없다, 재발하면 새로 등재하는 것이 싸다 ·
> [BL-477] → **[BL-529] 로 병합**(같은 결함의 두 기술이었다 — 477 의 실측은 529 본문이 흡수).
> ⇒ **27건** — ACTIVE **2**([BL-835]·[BL-836]) · PARTIAL **2**([BL-529]·[BL-827]) · DEFERRED **23**.
> ★**[BL-774] 는 종결이 아니라 재판정**이다 — 마커 `⬜ Open`(판정어 5종 밖) → `⏳ DEFERRED` 로 고치고
> `backlog-deferred.md` 로 옮겼다. **2026-08-30 사용자 = TradingView 유료 플랜을 지금 결제하지 않는다**
> (webhook alert 는 유료 기능이라 실측 자체가 불가능) · 그리고 **결제하지 않는 사용자를 타겟팅하는 방향**을
> 검토 중이다 — 그 방향이 확정되면 webhook 은 주 경로가 아니게 된다(항목 본문 참조).
>
> ★**2026-08-30 추가 종결 1건 — [BL-476]**(공개 webhook 핸들러의 동기 CCXT 왕복 3회 = 실측 **+4.8초**).
> [BL-774] 와 **같은 축**이다 — 트리거가 「TradingView 실연동 전」인데 그 실연동은 **유료 플랜을 결제해야**
> 성립한다. 결제하지 않기로 한 이상 이 지연은 **발현하지 않는다**(2026-08-30 사용자 결정).
> ★**결제가 뒤집히면 [BL-774] 와 함께 되살려라** — 둘은 같은 회차에서 같이 열린다.
> 원문 = `git show ec26e28d:docs/backlog-deferred.md`.
>
> ★**2026-10-02 종결 1건 — [BL-870]**(db·redis 를 워커와 따로 재시작하면 ws-stream public ticker 가 스스로 안 돌아온다).
> ⑴ 워커 엔진 `pool_pre_ping=True`(#900) · ⑵ Celery 5.6.3 `AsynPool.flush()` 가 broker 재연결 때 `_busy_workers` 를 비워
> 새 태스크가 끝나지 않는 스트림 프로세스에 들어가 `reserved` 에 멈추던 결함 — 상류 celery/celery#10346 백포트
> (`tasks/_celery_backports.py` · Celery ≥5.7 이면 스스로 꺼진다). 원문 = `git show 05e11cc0:docs/backlog.md`.
>
> ⚠️★**BL-nnn 인용이 섹션을 못 찾는 것은 정상이다.** 이 다이어트로 **269종**이 새로 끊겼고,
> 그 전에도 **156종**이 이미 끊겨 있었다(2026-08-23 실측 — RESOLVED 아카이브·roadmap 전용 항목).
> 인용 1,507회를 고치는 대신 이 tombstone 하나로 닫는다. 끊긴 인용을 보면 위 SHA 를 열어라.
>
> ★★**어느 줄이 게이트에 집행되는지 실측했다 (변이 5종).** 「넉 줄 다 필수」는 **거짓**이다:
>
> | 지운 것            | `bl-audit` | 비고                                                  |
> | ------------------ | ---------- | ----------------------------------------------------- |
> | `### BL-nnn` 헤더  | **red**    | 「표 행만 있고 섹션이 없다」                          |
> | `**상태:**` 줄     | **red**    | 「표 행에 ✅ 인데 섹션은 ACTIVE」                     |
> | `**Priority:**` 줄 | **red**    | 「Pn 표에 실렸는데 섹션에서 우선순위를 못 읽었다」    |
> | `**Title:**` 줄    | green      | ★**집행되지 않는다** — 78건 중 **33건은 애초에 없다** |
> | `📦 본문 접힘` 줄  | green      | ★**집행되지 않는다** — 사람을 위한 표기다             |
>
> ⇒ 접기를 다시 할 때 **앞 셋은 반드시 남겨라.** 뒤 둘은 사라져도 게이트가 안 운다 — 사람이 지켜야 한다.
>
> ★★★**2026-08-21 — 이 파일이 언급하는 검사기 4종은 존재하지 않는다.** [ADR-037] 제로베이스가
> `bl-audit.sh` · `docs-audit.sh` · `bl-trigger-sweep.sh` · `final-gates.sh` 를 **2026-08-19 에
> 철거했다**(원문 = `git show harness-v1:tools/scripts/`). 아래 산문에 남은 그 이름들은 **당시의
> 이력**이지 지금 돌릴 명령이 아니다 — **치지 마라, 없다.**
> 지금 기계로 집행되는 것은 `tools/scripts/ledger-vitals.sh` **4축뿐**이다(2026-08-31 ④ 신설 · 다음 행동 ≤1 ∧ ≥1 ·
> ⓪ 표 행 **≥1**(2026-08-25 사용자 결정으로 ≥3 에서 내렸다) · RESOLVED 역류 0). 나머지 규칙(원장 3분할 · `**상태:**` 줄 · 3면 일치 · 줄 길이
> 상한)은 **규칙으로 남았고 사람이 지킨다.** 판정어별 목록이 필요하면 `grep '^### BL-'` 과
> `grep '^\*\*상태:\*\*'` 로 직접 세라. 복귀는 **재입힘 규칙**(문서화된 사고 1건 = 슬림 복귀 1건) 경유다.

> ★★★**2026-08-18 수명 분리 완료 ([BL-779]).** 원장은 **파일 둘**이고 **축은 판정어**다 —
> 본 파일 = **ACTIVE ∪ PARTIAL** · [`backlog-deferred.md`](./backlog-deferred.md) = **DEFERRED**.
> ~~`backlog-resolved.md` = **RESOLVED**~~ → **2026-08-23 파일째 삭제** — RESOLVED 는 파일이 아니라
> **지운다**(`AGENTS.md` §6). 복원 좌표는 이 헤더 위 「원장 다이어트 tombstone」이 갖는다.
> ★**이 분할은 이제 산문이다** — 집행하던 `bl-audit.sh` 「파일 배치」 축이 [ADR-037] 로 철거됐다.
> 2026-08-16 의 1차 분할도 산문이라 그 뒤 닫힌 **13건이 전부 이 파일에 다시 쌓였다** — 같은 일이
> 다시 일어날 수 있으니 **항목을 옮길 때 판정어를 먼저 보라.**
>
> ★★**2026-08-30 — 인덱스 표(`## P0`·`## P3`)와 `## Cross-reference`·`## Beta 오픈 번들` 절을 지웠다.**
> 원문 = `git show 165b1e97:docs/backlog.md`. 근거: ⑴ 인덱스 표는 **RESOLVED 파일이 있던 시절의 장치**다
> (「본문은 옮기고 표 행은 남긴다」) — RESOLVED = 삭제가 된 2026-08-23 이후 존재 이유가 없다 ·
> ⑵ P0 표는 데이터 행이 **0**이었고 P3 표 2행([BL-557]·[BL-616])은 **섹션이 딴 파일**이라 `#bl-nnn`
> 앵커가 아무 데도 안 닿았다([BL-801] 이 접두사 시도를 이미 되돌렸다) ·
> ⑶ Cross-reference 표가 인용하던 BL(026·023·014·015·010·025·022)은 **전부 섹션이 없다** — 정보 0.
> ⇒ **분류 축은 이제 판정어 하나다.** Pn 은 각 섹션의 `**Priority:**` 줄이 갖는다.
>
> **신규 sprint 진입 시 본 문서 review 의무** — 각 BL 의 trigger 가 도래했는지 확인하고, 도래한 것은
> `docs/status.md` ⓪ 표에 행으로 올린다(그 표가 유일한 진입점 — 「active TODO.md」는 없는 파일이다).
> DEFERRED 도 6-8주마다 재평가한다.

> ★이 수치는 손으로 세지 말고 기계적으로 재라 — 직전까지 "49 active" 로 여러 스프린트 동안 stale 했고, 그 다음 표기 "86 active / 전체 135" 도 실측(217 섹션)과 어긋나 있었다. **산식은 이제 문서 주석이 아니라 스크립트다:**
>
> ★**아래 명령은 2026-08-19 [ADR-037] 로 철거됐다 — 치지 마라.** 대체를 함께 적는다.
>
> ★★**판정어는 낱말이 아니라 마커다** — 상태줄은 `⏳ 대기 (트리거 미도래)` · `✅ Resolved` ·
> `🔵 ACTIVE` · `🟡 부분 Resolved` 로 쓴다. **`grep -oE 'ACTIVE|DEFERRED|…'` 로 세면 9건만
> 잡히고 나머지 351건을 놓친다**(2026-08-21 실측 — 내가 먼저 밟았다). 마커로 세라.
>
> ```bash
> # ✗ 없다: bl-audit.sh · bl-trigger-sweep.sh · docs-audit.sh · final-gates.sh
> #        (원문 = git show harness-v1:tools/scripts/)
> # ✓ 섹션 수 — 원장 3종을 한 벌로
> grep -ch '^### BL-' docs/backlog.md docs/backlog-deferred.md | paste -sd+ - | bc
> # ✓ 판정어 집계 — 마커 기준 (셸 로케일이 이모지를 흘리므로 python 으로 센다)
> python3 -c "
> import re,pathlib,collections
> M={'⏳':'DEFERRED','✅':'RESOLVED','🔵':'ACTIVE','🟡':'PARTIAL','❓':'UNKNOWN'}
> c=collections.Counter()
> for f in ['docs/backlog.md','docs/backlog-deferred.md']:
>     for s in re.split(r'^### (?=BL-)', pathlib.Path(f).read_text(), flags=re.M)[1:]:
>         m=re.search(r'^\*\*상태:\*\*(.*)\$', s.split(chr(10)+'### ')[0], re.M)
>         c[next((v for k,v in M.items() if m and k in m.group(1)), 'NONE')]+=1
> print(c)"
> ```
>
> **2026-08-30 실측** — 섹션 **28** · `🔵 ACTIVE` **3** · `🟡 PARTIAL` **1** · `⏳ DEFERRED` **24**.
> ★이 수치는 커밋마다 낡는다 — **손으로 세지 말고 위 명령을 다시 돌려라.**
>
> ★**2026-08-10 부터 판정어가 다섯이다** — `ACTIVE / DEFERRED / PARTIAL / RESOLVED / UNKNOWN`([ADR-028](./adr/028-backlog-deferred-verdict.md)). `DEFERRED`(상태줄 `⏳ **대기 (트리거 미도래)**`)는 🟡 와 마찬가지로 **active 로 세지 않는다.** 종전에는 「조건이 아직 안 왔다」를 적을 낱말이 없어 열린 항목이 **전부 ACTIVE** 로 떨어졌고, 그래서 ACTIVE 159 는 작업량이 아니라 **셈하는 규칙이 만든 수**였다(전량 판정 후 **9**). 미도래의 경계는 **외생 조건**(사용자 승인·cutover·Beta·~~소크~~(2026-09-10 [ADR-043])·외부 관측·미해결 선행 BL)**과 동승 조건**(「그 파일을 다음에 열 때」류 — 단독 착수 시 값이 0이라고 트리거 자신이 선언한 것) **둘 다**를 포함한다. 3면에서 DEFERRED 는 **ACTIVE 와 같은 「미완」 쪽**이다. 각 섹션의 `**트리거 판정:**` 줄이 **무엇이 막는지**를 적는다.
>
> ★**낡은 산식(인라인 awk)은 폐기했다.** 그것은 "섹션 본문 어딘가에 `Resolved` 문자열이 있으면 RESOLVED" 였고, 그래서 **cross-ref 한 줄이 항목을 지웠다** — `BL-003`(P0, 열려 있음)이 자기 섹션의 `BL-004 ✅ Resolved` 두 줄 때문에 RESOLVED 로 집계돼 **공식 산식이 P0 active 를 0 으로 보고하고 있었다**(BL-499·BL-535 도 같은 뿌리). 새 산식의 SSOT 는 각 섹션의 `**상태:**` / `**Status:**` **줄 하나**이고, 근거가 없으면 추측하지 않고 **UNKNOWN 으로 남긴다**. 🟡 부분 Resolved 는 종전대로 active 로 세지 않는다.

---

## 분류 차원

### Priority

| 라벨   | 의미                                               | 예시                                                      |
| ------ | -------------------------------------------------- | --------------------------------------------------------- |
| **P0** | dogfood-blocker / H1 종료 gate                     | submitted watchdog, mainnet runbook, 본인 1~2주 dogfood   |
| **P1** | risk-mitigation / 알려진 broken bug 패턴 재발 위험 | commit-spy 도메인 확장, Redis lease, Auth circuit breaker |
| **P2** | hardening / nice-to-have 가 아닌 "건강도" 작업     | cardinality allowlist, dogfood 통합 dashboard             |
| **P3** | nice-to-have / 컨벤션 정합 / 미래 path             | zod import 정정, Path γ/δ                                 |

### Trigger 유형

- **time-based** — Sprint N+ / Q2 / H2 말 등 시점 명시
- **event-based** — "after dogfood week 1", "Beta 5명 onboarding 후" 등 외부 사건
- **dependency-based** — 다른 BL 또는 외부 자원 (예: Bybit mainnet API key) 후
- **on-demand** — 특정 PR / sprint 안에서 발견 시 즉시

---

## 운영 규약

> ★**2026-08-30 재작성.** 종전 3절은 **현행 규칙과 정면으로 충돌**하고 있었다 — 「해소 시
> `**Status:** ✅ Resolved` 를 달고 6줄 ledger 를 남긴다」는 2026-08-23 의 「RESOLVED 는 삭제다」와
> 반대고, 「본 문서 P0 섹션 전체 review」·「`_deferred.md` 재평가」·「active TODO.md 로 승격」은
> 셋 다 **없는 대상**을 가리켰다. 원문 = `git show 165b1e97:docs/backlog.md`.

### 신규 항목 추가

1. `### BL-NNN` 섹션을 만든다. **필수 4줄** = `**Title:**` · `**Priority:**` · `**Trigger:**` · `**상태:**`(판정어 마커).
   다음 ID = `grep -ho 'BL-[0-9]*' docs/backlog*.md | sort -u | tail -1` 의 다음 번호. **ID 재사용 금지.**
2. `**트리거 판정:**` 줄에 **무엇이 막는지**를 적는다. 이 줄이 없으면 다음 세션이 도래 여부를 처음부터 다시 조사한다.
3. 출처는 `파일:라인` 또는 커밋 SHA. **장문의 재현·반증·대안 서사는 여기 쓰지 마라** — 커밋 메시지가 정본이다.
4. 판정어가 DEFERRED 면 [`backlog-deferred.md`](./backlog-deferred.md) 에 쓴다. **파일이 곧 축이다.**

### 항목 해소

★**RESOLVED 는 마킹이 아니라 삭제다**(2026-08-23 · `AGENTS.md` §6). 끝난 항목은 섹션을 **지우고**
헤더 tombstone 에 「무엇을 · 왜 닫았나 · 원문 SHA」 한 줄을 남긴다. 6줄 ledger 를 남기던 옛 절차는
폐기됐다 — **그 절차가 이 파일을 124KB 로 만든 원인이다.**

### Trigger 도래 확인

1. 열린 항목 전건의 `**트리거 판정:**` 을 읽는다 — 그 줄이 도래/미도래의 근거를 갖는다.
2. `backlog-deferred.md` 는 **6-8주마다** 재평가한다.
3. 도래한 것은 `docs/status.md` ⓪ 표에 행으로 올린다 — **그 표가 유일한 진입점**이다.
4. ★**닫을 때 원장 밖도 함께 보라** — 이 회차가 [BL-453]·[BL-641] 두 건에서 「원장 본문이 이미
   종결 근거를 적어 두었는데 아무도 안 닫은」 상태를 발견했다.

---

## 변경 이력

> ★**2026-08-23 강등 tombstone.** 변경 이력 312줄(2026-04~08)을 **삭제**했다 — 원장의 변경 이력은
> **git log 가 정본**이고 여기 다시 적는 것은 순수 중복이었다.
> 원문 = `git show 21e40d5c:docs/backlog.md` (`## 변경 이력` 절).
> 앞으로 이 절에는 **원장의 구조가 바뀔 때만** 한 줄 적는다 — 항목 추가·상태 변경은 적지 마라.

- **2026-08-30** — 원장 트리아주. 항목 **40 → 28**(종결 12 + [BL-477]→[BL-529] 병합 + [BL-774] 재판정) · **인덱스 표 축 폐지**(P0·P3·Cross-reference·Beta 번들 삭제 — 분류 축은 판정어 하나) · 운영 규약 3절 재작성(현행 규칙과 충돌하고 있었다) · 헤더에서 끝난 회차 산문 151줄 삭제. `backlog.md` **855 → 300줄**. 헤더의 tombstone 참조
- **2026-08-23** — 원장 다이어트. RESOLVED 파일 삭제 · DEFERRED 183→23 · ACTIVE 26→16 · 인덱스 표 70행 정리. 판정 근거 = 사용자 결정 3건(실자금 안 감 · Beta 안 염 · 멀티 거래소 안 함). 헤더의 tombstone 참조
- **2026-08-18** — 원장 3분할([BL-779]) — ACTIVE∪PARTIAL / DEFERRED / RESOLVED 세 파일

---

## 열린 항목 — ACTIVE ∪ PARTIAL

> ★**DEFERRED 는 여기 없다** — [`backlog-deferred.md`](./backlog-deferred.md) 가 갖는다(축 = 판정어).
> ★**2026-08-30 tombstone.** 이 자리에 있던 `## Deferred` 헤더 + `BL-005` 표 1행 + [BL-641] 의 MTBF 층화
> 산문 27줄을 지웠다 — 헤더는 **ACTIVE 3건을 「Deferred」 아래 두고 있었고**(배치 오류), 표 행의 본문은
> `backlog-deferred.md` 에 있으며, MTBF 산문은 주인([BL-641])이 종결돼 고아였다.
> 원문 = `git show 165b1e97:docs/backlog.md`.

### BL-529

**Title:** 같은 Bybit uid 를 두 계정 행이 스윕해 청산 원장이 2배로 적재된다
**Category:** Trading / 데이터 위생
**Priority:** P2
**Trigger:** 전략 누적 지표를 신뢰해야 할 때
**Est:** S
**상태:** 🟡 부분 해결 — 스윕 uid dedup(BL-605)과 화면 문구는 구현됐다 — 잔여는 등록 시 uid 중복 경고와 이미 쌓인 거울 행/중복 계정 행 정리(사용자 승인). (2026-08-09 status-triage-mass 코드 대조)
**트리거 판정:** 미도래 — 동승 조건(전략 누적 지표를 신뢰해야 할 때) + 2026-08-11 사용자 결정. 거울 행 정리 경로가 2026-08-11 에 닫혔다 (2026-08-11 bl-703-partial-verdicts)

★★**2026-08-30 — 구 [BL-477] 을 여기로 병합했다(그쪽 섹션 삭제 · 원문 = `git show 165b1e97:docs/backlog.md`).**
둘은 **같은 결함의 두 기술**이었다 — 「같은 서브계정의 API 키 2개」(477)와 「같은 uid 를 두 계정 행이 스윕」(529)이
같은 문장이다. 477 에만 있던 실측을 여기 흡수한다:

| 무엇                     | 실측 (2026-08-11 ledger-truth)                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------------- |
| 두 계정의 `exchange_uid` | **둘 다 `558689281`** (`0277c150` · `19a8166a`)                                                       |
| `0277c150` 의 의존 행    | `exchange_exits` **290** · `orders` **2** · `live_signal_sessions` **1** (★「읽기 전용 계정」이 아니다) |
| FK 제약                  | `ondelete="RESTRICT"` **×3** — `trading/models.py:272` · `:556` · `:1004`                              |
| DELETE 핸들러            | `delete_exchange_account`(`trading/router.py:270-276`) → `delete_for_user`(`trading/services/account_service.py:87-98`)가 소유권 검사 뒤 바로 삭제·커밋. `IntegrityError` 핸들러가 **두 파일 모두 0건** |

⇒ 「계정 행을 지우면 자연 소멸」은 **「지금 누르면 500」**이다. **2026-08-11 사용자 결정 = 삭제하지 않는다.**
그러므로 남은 처방은 **⑴ 등록 시 uid 중복 경고 · ⑵ 귀속을 `(exchange, exchange_order_id)` 기준으로 재조회**이고,
그 앞에 `delete_exchange_account` 가 **409** 를 내게 하는 것이 선행이다(현재 500 은 「왜 안 되는지」를 안 알려 준다).
★손익 이중 계상은 **없다** — `aggregate_closed_pnl`(`exchange_exit_repository.py:43-59`)이 계정 스코프이고
세션 손익은 `orders.realized_pnl` 을 센다. 아픈 곳은 **귀속·알림 표면**(`unattributed_count` 부풀림)이다.
**출처:** 2026-07-28 live-outcome-parity 실측

**원인 / 영향:** `exchange_exits` 실측 — 계정 행이 2개(`0277c150` / `19a8166a`)인데 **둘 다 같은 Bybit uid** 를 가리켜 같은 청산이 계정별로 2행 적재된다. 한쪽은 32행 전부 `matched_order_id IS NULL` 이다.

- 세션 단위 표면은 **무해**하다(한 세션 = 한 계정).
- 전략 누적과 계정 진단에서 **`unattributed_count` 가 부풀려진다**(실측 37 중 다수가 거울 행).
- `aggregate_closed_pnl` 은 계정 스코프라 안전하지만, 계정을 안 거는 새 집계를 만들면 즉시 2배가 된다.

**권장 접근:** 등록 시 거래소 uid 중복을 감지해 경고하거나, 스윕을 uid 단위로 dedupe 한다. 화면은 그때까지 "계정 행마다 중복 적재될 수 있음" 을 명시한다(이번 스프린트에서 문구 반영).
**Risk:** 🟢

**🔁 재확인 (2026-07-29, live-close-completeness 리뷰):** 거울 행이 **실재로 재확인**됐다 — `exchange_exits` 분류 집계에서 `ours` **30행**과 `unknown` **30행**이 건수뿐 아니라 **net 합계까지 −27.6870 으로 동일**했다. 같은 청산이 계정 행 2개에 각각 적재된다는 BL 본문의 진단과 일치한다.

★이 확인은 live-close-completeness 플랜(W4)이 "등재 내용 보강만" 으로 약속했으나 **그 PR 에서 누락**됐고, 사후 Spec 리뷰가 잡아 여기 반영한다. 스코프를 줄인 게 아니라 **적어놓고 안 한 것**이므로 같은 누락이 반복되지 않도록 기록해 둔다.

---

### BL-827

**Title:** 계약 drift 게이트가 CI 밖이라 2주간 아무도 안 봤고, PoC 생성물은 그 소스와 어긋난 채 굳었다
**Category:** Tooling / OpenAPI 계약
**Priority:** P3
**출처:** 2026-08-25 BL-822 PR #828 의 `/code-review` 발견 (코드 대조 확인)

**증상 (실측):** `mise run openapi-check` 가 `.github/workflows/ci.yml` 어디에서도 호출되지 않는다(`grep openapi ci.yml` = 0건). 그래서 BL-822 회차가 `export_openapi.py` 를 돌리자 **이 회차와 무관한 선행 drift** 가 딸려 나왔다 — `ClosePositionConflictResponse` · `RestingEntriesConflictDetail` · `/close` 409 응답이 커밋된 계약에 빠져 있었다(코드 유입은 `6784fceb`/PR #809). 2단(orval 부분집합)도 같은 처지고, 거기서 파생되는 `apps/web/src/lib/api-contract-poc/generated/**`(orval + openapi-typescript)는 **재생성 자체가 아무 절차에도 없어** `completed_trades` 가 0건이다(소스인 `openapi.poc.json` 에는 있다). 생성기 설정은 `apps/web/orval.poc.config.ts` 로 실재한다.
**동승 항목:** `deriveTradeCounts`(`apps/web/src/features/backtest/trade-counts.ts`)가 `Math.max(0, total - completed)` 로 **두 저장소(trades 테이블 vs JSONB)의 불일치를 조용히 0 으로 눌러** 준다. `apps/api/src/backtest/schemas.py` 가 문서화한 불변식 `num_trades == completed_trades + total_open_trades` 를 `_to_detail` 도 테스트도 단언하지 않는다.
**권장 접근:** ⑴ `openapi-check` 를 CI backend 잡에 얹는다(~~2단까지~~ → 아래 2026-08-30 결정으로 **1단만**). ⑵ ~~PoC 생성물을 계약에서 재생성하거나, 비교 산출물로서의 수명이 끝났으면 **삭제**한다([ADR-031] PoC 결론 확인 필요)~~ → **2026-08-30 사용자 결정 = 삭제**. ⑶ `_to_detail` 에 `direction_counts[0] >= m.num_trades` 위반을 관측 로그로 남긴다(응답을 깨지 말고).

★★★**2026-08-30 재측정 — 이 섹션의 「스키마 3개」가 이미 낡았다.** 지금 drift 는 **845줄**이고 빠진 것은 스키마가 아니라 **엔드포인트 4종 전량**이다: `/api/v1/llm/models` · `/api/v1/strategies/generate` · `/api/v1/strategies/{id}/brief` · `/api/v1/strategies/{id}/brief/narrative`. 즉 [ADR-040]·[ADR-041]·[ADR-042] + PR #843 이 **회차 4개에 걸쳐 계약 밖으로 나갔고 아무도 못 봤다.** 게이트가 CI 밖인 대가가 「2주」가 아니라 「축 하나 통째」로 커졌다.

★★**착수 전 함정 하나가 실측으로 사라졌다.** `mise run openapi-check` 는 `.env.local` 을 통째로 소싱하는데 **CI 엔 `.env.local` 이 없다**(이 레포가 이미 밟은 함정) ⇒ 「CI 한 줄」이 거짓일 위험이 있었다. 2026-08-30 에 CI backend 잡이 **이미 갖고 있는 env 8종만으로** `uv run python scripts/export_openapi.py --check` 를 돌려 rc=1(= drift 검출, 설정 크래시 아님)을 확인했다 — `TRADING_ENCRYPTION_KEYS` 가 그 잡에 이미 있다. **전제 성립: 정말로 한 줄이다.**

★**PoC 삭제 파급 = 7좌표**(2026-08-30 전수). ⑴ `apps/web/src/lib/api-contract-poc/**`(생성물 2 + 자체 테스트 `zod-v4-coexist.test.ts`) ⑵ `apps/web/orval.poc.config.ts` ⑶ `contracts/openapi/poc/openapi.poc.json` ⑷ `tools/scripts/openapi-poc-filter.py` ⑸ `apps/api/tests/scripts/test_openapi_poc_filter.py` ⑹ `mise.toml` 의 `openapi-check` **2단 → 1단** ⑺ 문서 4곳(`docs/api/endpoints.md` · [ADR-031] · [ADR-035]:155 · 이 섹션). ★`zod-v4-coexist.test.ts` 는 **PoC 전용**임을 확인했다 — 생성 스키마가 사라지면 잴 대상이 없다(독립 가치 0).

★**곁다리 — 문서가 게이트 부재를 가리고 있었다.** `docs/api/endpoints.md:31` 이 「`mise run openapi-check` 가 drift 를 막고, CI **`backend_static` 잡**이 같은 검사를 한다」고 적는다. **그 잡은 존재하지 않는다.** 이 줄을 함께 지워라 — 안 지우면 다음 사람이 또 「게이트가 있다」고 읽는다.

★**2026-08-30 ⑴⑵ 종결**(n14 lane `ci-gates` · PR #850 → 통합 #851 `4b270510`). ⑴ `ci.yml` backend 잡에 `export_openapi.py --check` 와 `uv run mypy src` 를 **차단 게이트**로 얹었다(`ruff` 다음 · `pytest` 앞 · `continue-on-error` 없음). ⑵ PoC 7좌표 삭제 완료. 계약 파일은 **+848줄**로 재생성돼 엔드포인트 4종이 돌아왔고, `mise run openapi-check` 는 2단 → **1단**이 됐다. `endpoints.md` 의 유령 잡(`backend_static`) 문장도 지웠다.
★**동승으로 mypy 3건을 수리했고 그중 하나는 타입 흠이 아니라 잠복 결함이었다** — [BL-836]. `classify_script().track` 의 도메인에 `"unknown"` 이 있는데 `StrategyBriefResponse.track` 은 `Literal["S","A","M"] | None` 이라, `unknown` 이 나오면 응답 생성에서 ValidationError = **brief 500** 이었다(기존 `try/except` 밖에서 난다).
★**게이트가 실제로 도는 것을 CI 가 증인으로 세웠다** — 통합 PR #851 의 backend 잡이 두 스텝을 포함해 green. 머지 후 main 재측정도 둘 다 rc=0.

**상태:** 🟡 PARTIAL — ⑴⑵ 종결(2026-08-30). **남은 것은 ⑶ 뿐이다** — `_to_detail` 에 `direction_counts[0] >= m.num_trades` 위반을 **관측 로그**로 남기는 일(응답은 깨지 말 것). 위 「동승 항목」의 `deriveTradeCounts` 침묵 보정이 그 근거다
**트리거 판정:** 도래 (⑶ 은 단독 착수 가능 — 게이트 축이 닫혔으므로 남은 것은 관측 한 줄이다)

---

### BL-835

**Title:** 위저드의 indicator 변환 진입점이 `supported` 분기에만 있어, 미지원 builtin 을 함께 가진 indicator 는 버튼을 못 본다
**Category:** FE / Strategy
**Priority:** P3
**출처:** 2026-08-30 n14 `convert-reach` lane 의 diff 를 사람이 읽다가 발견 (코드 대조 확인)

**증상 (실측):** `parse-result-panel.tsx` 가 변환 버튼을 **`SupportedBody` 안에서만** 렌더한다. 그런데 그 분기의 게이트는 BE 판정 `supported = is_runnable === true`(= `status == ok` 이고 미지원 builtin 0개) 이다. ⇒ `declaration.kind === "indicator"` 이면서 **미지원 builtin 을 함께 가진** 스크립트는 `UnsupportedBody` 로 떨어져 **변환 버튼이 안 보인다.** 그 사용자는 [BL-834] ⑶ 이 없애려던 바로 그 경로 — 백테스트를 제출해 422 를 받아야만 버튼을 만나는 경로 — 로 되돌아간다.
**권장 접근:** 변환 블록을 두 분기의 **공통 자리**(카드 본문)로 올린다. ★조건은 `declaration.kind` 하나로 유지해라 — `unsupported_builtins` 를 조건에 섞으면 「indicator 가 아닌데 미지원인 스크립트」에까지 indicator→strategy 변환을 권하게 된다.

**상태:** 🔵 ACTIVE — 2026-08-30 등재, 미수리
**트리거 판정:** 도래 (단독 착수 가능 · FE 한 파일)

---

### BL-836

**Title:** `track == "unknown"` 이 브리핑을 500 으로 만들던 잠복 결함이 수리됐는데 그 경로를 재는 테스트가 0건이다
**Category:** BE / Strategy
**Priority:** P3
**출처:** 2026-08-30 n14 `ci-gates` lane 의 mypy 수리 diff 를 사람이 읽다가 발견 (코드 대조 확인)

**증상 (실측):** `ast_classifier.py:31` 의 `Track = Literal["S", "A", "M", "unknown"]` 인데 `StrategyBriefResponse.track` 은 `Literal["S","A","M"] | None` 이다. `_extract_brief_parts` 는 `classify_script(source).track` 을 **그대로** 실어 보냈으므로, `_classify_track` 이 `"unknown"` 을 내는 스크립트(선언이 `strategy`/`indicator`/`library` 어느 것도 아닌 경우)는 응답 생성 시 pydantic ValidationError → **`GET /strategies/{id}/brief` 가 500** 이었다. ★그 함수의 `try/except` 는 이것을 못 잡는다 — 예외가 `try` 본문이 아니라 **응답 조립 시점**에 난다.
**수리:** 2026-08-30 에 `"S"/"A"/"M"` 멤버십을 통과한 값만 싣고 나머지는 `None` 으로 떨어뜨리도록 좁혔다(PR #850). 그 함수 docstring 의 「실패는 조용히 빈 값」 계약과 일치한다.
**남은 것:** **그 경로를 재는 테스트가 없다.** 지금 초록은 「`unknown` 이 안 난다」가 아니라 「아무도 안 재고 있다」다 — mypy 가 아니었으면 아무도 못 봤다는 것이 이 항목의 요지다.
**권장 접근:** `unknown` 을 내는 최소 Pine 소스로 `GET /{id}/brief` 가 **200 · `track: null`** 임을 단언하는 테스트 1건. 양성 대조로 `strategy()` 소스가 `track: "S"` 를 내는 것을 같이 재라.

**상태:** 🔵 ACTIVE — 2026-08-30 등재, 결함은 수리됨 · **회귀 테스트 미작성**
**트리거 판정:** 도래 (단독 착수 가능 · 테스트 1건)

---


### BL-848

**Title:** heartbeat/receive task 의 예외를 `asyncio.wait` 의 **done 집합에서 아무도 안 꺼낸다** — 재연결 원인이 안 남는다
**Category:** Backend / trading (websocket 관측)
**Priority:** P3
**출처:** 2026-08-31 [BL-837] 수리 중 인접 코드 대조 (CONTROL 코드 확인)

**증상 (실측):** `bybit_private_stream.py:281-284` 이 `_, pending = await asyncio.wait(tasks, return_when=FIRST_COMPLETED)` 로 **done 집합을 `_` 에 버린다.** 두 루프는 대부분을 스스로 삼키지만(`_receive_loop` 는 `ConnectionClosed`/`CancelledError` 만, 핸들러 예외는 warning 후 계속), 소켓에서 올라오는 **`OSError` 같은 것은 그대로 raise 된다.** 그 예외는 done task 에 저장된 채 **아무도 `.exception()` 을 안 부르고**, supervisor 는 그것을 평범한 연결 끊김으로 읽어 재연결한다. ⇒ **재연결은 되지만 왜 끊겼는지가 로그에 없다**(asyncio 가 GC 시점에 「Task exception was never retrieved」를 남기는 것이 전부다).

★**[BL-837] 과 같은 종류가 아니다** — 이쪽은 **자가 치유된다**(재연결이 돈다). 잃는 것은 침묵이 아니라 **원인**이다. 그래서 P1 이 아니다.
**권장 접근:** `done, pending = await asyncio.wait(...)` 로 받아 done 각각의 `.exception()` 을 읽고 있으면 `logger.warning` + 기존 `qb_ws_reconnect_total` 와 구분되는 사유 라벨로 남긴다. ★새 metric 을 만들기 전에 **실제로 그 경로가 발화하는지** 소크 로그에서 먼저 재라 — 안 나는 예외에 라벨을 다는 것은 비용만이다.

**상태:** 🔵 ACTIVE — 2026-08-31 등재, 미수리
**트리거 판정:** 도래 (단독 착수 가능 · 관측 축)

---

### BL-839

**Title:** 느린 WS 클라이언트 1개가 전 사용자의 realtime pubsub listener 를 정지시킨다
**Category:** Backend / realtime
**Priority:** P2
**출처:** 2026-08-30 아키텍처 감사 gap sweep — `realtime-ws` 축

**증상:** `realtime/manager.py:72` 의 `send_to_user` 가 timeout 없이 `await` 한다. 단일 listener 태스크가 pubsub 메시지를 순차 배분하므로, TCP 창이 막힌 클라이언트 하나가 **모든 사용자의 실시간을 정지**시킨다.
**권장 접근:** per-send `asyncio.wait_for` + 초과 시 그 연결만 드롭. 큐를 새로 만들지 말고 timeout 부터 재라(측정 없이 큐를 넣으면 지연만 옮긴다).

**상태:** 🔵 ACTIVE — 2026-08-30 등재, 미수리
**트리거 판정:** 도래

---

### BL-840

**Title:** public ticker circuit breaker 는 쓰기만 하고 아무도 읽지 않는다 — block 키가 무효다
**Category:** Backend / tasks
**Priority:** P2
**출처:** 2026-08-30 아키텍처 감사 gap sweep — `realtime-ws` 축

**증상:** `tasks/websocket_task.py:152` 경로가 circuit breaker 상태를 기록하지만 **그 키를 읽어 차단하는 소비자가 없다.** 게이트가 있다고 믿는 상태에서 게이트가 없는 것이 이 항목의 요지다.
**권장 접근:** 읽는 쪽을 붙이거나, 안 쓸 것이면 쓰기까지 걷어낸다. ★**둘 중 하나로 끝내라** — 반쪽으로 두면 다음 사람이 또 「보호되고 있다」로 읽는다.

**상태:** 🔵 ACTIVE — 2026-08-30 등재, 미수리
**트리거 판정:** 도래

---

### BL-841

**Title:** `codex-block-dangerous.sh` 가 `jq` 실패 시 fail-open — `rm -rf /` 를 그대로 통과시킨다
**Category:** Ops / 가드
**Priority:** P2
**출처:** 2026-08-30 아키텍처 감사 gap sweep — `infra-ops` 축

**증상:** `tools/scripts/hooks/codex-block-dangerous.sh:16` 이 `jq` 파싱 실패 시 차단이 아니라 **통과**로 떨어진다. 위험 명령 차단기가 fail-open 이면 그것은 차단기가 아니다.
**권장 접근:** 파싱 실패 = 차단(fail-closed). ★음성 대조로 「깨진 입력이 실제로 막히는가」를 먼저 재라.

**상태:** 🔵 ACTIVE — 2026-08-30 등재, 미수리
**트리거 판정:** 도래

---

### BL-845

**Title:** 핵심 전략 여정만 CI에 연결됐고 나머지 브라우저 검증 범위는 남아 있다
**Category:** Ops / CI 커버리지
**Priority:** P2
**출처:** 2026-08-30 아키텍처 감사 gap sweep — test-architecture 축

**현재 범위:** `live-smoke.yml`은 공개 `live-smoke.spec.ts`를 실행한다. `ci.yml`의 별도 `strategy-journey` 잡은 실제 인증·API·Celery와 고정 OHLCV로 `verified-strategy-journey.spec.ts`의 EMA 후보 한 개를 실행한다. spec의 다섯 후보 전체나 주문 검증을 뜻하지 않는다. 실행 계약은 `docs/development/ci-cd.md`와 `apps/web/AGENTS.md`에 맞췄다.

**남은 작업:** 2026-10-21 현재 E2E spec 33개 중 나머지 31개는 이 두 CI 경로의 실행 보장 밖이다. 각 spec이 다른 게이트로 대체 불가능한 무엇을 지키는지 선별하고 필요한 범위만 후속 자동화한다.

**상태:** 🟡 PARTIAL — 실제 서비스 대표 여정·문서 범위 정정. 나머지 spec의 우선순위 선별은 미완.
**트리거 판정:** 도래

---

### BL-857

**Title:** 라이트 캐논 게이트가 **텍스트×표면 몇 짝만** 본다 — 남은 미달 2건과, 잉크 계층 간격은 아무도 안 잰다
★**번호 정정 (2026-09-06).** 이 항목은 처음 `BL-855` 로 등재됐으나 그 번호를 동료 세션이 같은 날 먼저 썼다(임포트 `parse_status`). `AGENTS.md` §6 「ID 재사용 금지」에 따라 **857 로 옮긴다** — 내용은 그대로다. PR #872 의 커밋 메시지·본문은 옛 번호로 남아 있다(히스토리는 못 고친다).
**Category:** FE / 접근성 게이트 범위
**Priority:** P3
**출처:** 2026-09-06 [BL-851] 수리의 적대 검토(독립 3인, 전원 `refuted=false` 이나 잔여 지적)

**증상 (실측, `#555c65` 적용 후):**

⑴ **PAIRS 밖에 남은 미달 표면.** `light-canon-contrast.test.ts` PAIRS 는 텍스트 토큰을
`[--card, --bg, --bg-alt]` 까지만 본다. 그 밖에서 `--text-muted` 가 실제로 앉을 수 있는 표면 중
**`--destructive-subtle`/`--destructive-light`(#fae9e8) = 5.7602** 가 여전히 캐논 5.82 미달이다
(에러/철회 상태 카드의 본문 표면이다 — 예: `share-revoked-state.tsx`). 나머지 미달값
(`--border` 5.352 · `--input` 5.100 · `--primary-100` 5.055)은 **텍스트 표면이 아니라** 선·입력
테두리라 같은 잣대를 대면 통과 불가능한 래칫이 된다 — 늘릴 때 짝을 골라야 하는 이유다.

⑵ **잉크 계층 간격을 재는 것이 없다.** 모든 검사가 **텍스트 대 표면**이고 **텍스트 대 텍스트**는
0건이다. [BL-851] 로 `--text-secondary`(#4b535c) ↔ `--text-muted` 대비가 **1.2084 → 1.1539** 로
좁아졌다(다크 짝은 1.3725 — 라이트 3단 잉크 사다리가 원래 더 평평했고 더 평평해졌다).
캐논을 올리는 수리는 언제나 이 방향으로 압력을 준다. **한쪽만 재면 다른 쪽을 조용히 쓴다.**

⑶ **실화면 감사의 모델 한계**(수리 대상 아님, 기록용) — `design-canon-audit.ts:315` 의 `bgOf` 는
`backgroundColor` 만 읽고 조상만 타므로 **gradient 배경**(계산값이 투명)과 **형제 오버레이**
(`absolute inset-0`)를 못 본다. 즉 `canon=0` 은 「그 모델이 본 범위에서 0」이다.

**권장 접근:** ⑴ 은 짝을 고르는 판단이 먼저다(`--destructive-subtle` 을 밝히나, 잉크를 더
어둡게 하나 — 후자는 ⑵ 를 악화시킨다). ⑵ 는 인접 잉크 쌍의 **하한**을 새 축으로 넣는 것이
가장 싸다. ★**⑴ 과 ⑵ 는 반대 방향으로 당기므로 함께 정해야 한다.**
**Risk:** 🟢 (지금 무엇도 안 깨진다. 게이트 범위의 빚이다)

**상태:** 🔵 ACTIVE — 2026-09-06 등재, 미수리
**트리거 판정:** 도래 (단독 착수 가능)

---

### BL-856

**Title:** 화면 리뷰가 절반이다 — **동적 라우트 6종을 한 번도 열지 않았고**, 그중에 백테스트 리포트가 있다
**Category:** FE / UI·UX 리뷰 커버리지
**Priority:** P2
**출처:** 2026-09-06 전 화면 스윕(PR #872)의 자기 실측 — 덮은 범위를 세어 보니 절반이었다

**증상 (실측):** 2026-09-06 스윕은 **20 라우트**를 25 라우트로 셌다. 실제 `page.tsx` 는 **26개**이고
**6개가 빠졌다**(즉 덮은 것은 21이 아니라 **20**) — 전부 **id/토큰이 URL 에 필요해서** 정적 목록으로는 못 만든 것들이다.

| 안 본 라우트 | 무엇 | 왜 중요한가 |
| --- | --- | --- |
| `/backtests/[id]` | 리포트 9섹션(성과 요약~가정 흔들기) | **이 제품의 핵심 화면.** d1 실사용 루프가 반드시 지난다 |
| `/backtests/[id]/trades` | 거래 원장 표 | `.table-wrap` 스크롤 축의 최대 소비자 |
| `/optimizer/[id]` | 히트맵·반복 이력·OOS | 차트 4종이 한 화면에 있다 |
| `/strategies/[id]/edit` | Monaco 편집기 + 4탭 | 유일한 코드 편집 표면 |
| `/invite/[token]` | 초대 5분기 | 공개 라우트인데 스윕 밖 |
| `/share/backtests/[token]` | 공개 공유 리포트 | 로그인 없이 남에게 보이는 **유일한** 화면 |

★**빠진 이유가 곧 재발 조건이다** — 다음 스윕도 정적 라우트 목록으로 만들면 같은 6개가 또 빠진다.

★**`ui-ux-pro-max` 축이 한 번도 안 돌았다.** 사용자가 명시적으로 요청했는데(2026-09-06) 스윕은
기계 축(가로스크롤·axe·대비·포커스링·콘솔)만 돌았다. **기계가 못 재는 축**(정보 위계 · 첫 진입에서
다음 행동이 보이나 · 빈/에러가 회복 경로를 주나 · 캐논과 코드가 다른가)은 6종 포함 **대부분 미실행**이다.

**재개 재료 — ★2026-09-06 제로컨텍스트 재개 검증에서 이 블록이 통째로 틀린 것이 드러나 교체했다.**
종전 블록은 백테스트 `9ceffa0f…` 를 넘겼는데 그 행은 **다른 사용자(`d1-…@dogfood.local`) 소유**라
로그인 가능한 계정으로는 **404** 이고, 「스트레스 3건 존재」도 **그 id 기준 0건**이었다(3건은 다른
백테스트 소유). 「id 찾는 데 시간 쓰지 마라」고 적은 블록이 정확히 그 시간을 태우게 돼 있었다.

```
★한 줄이면 6종 중 4종이 열린다 — 아래 백테스트는 로그인 계정 소유다.
백테스트  a4971a38-000b-4f13-b05c-3a8ba09b1f04
          소유 e2e@dogfood.local · COMPLETED · 거래 77건
          · 스트레스 2건(「가정을 흔들어 보기」 패널이 실제로 찬다)
          · share_token 살아 있음(revoke 안 됨)
          ⇒ /backtests/[id] · /backtests/[id]/trades · /share/backtests/[token] 셋을 덮는다
전략      0d94167b-8c24-444b-a124-870a2a9f0243  소유 e2e@… · parse ok · 위 백테스트의 전략
          ⇒ /strategies/[id]/edit
옵티마이저 fd6a751c-3b3a-4213-b8d9-735ad899aa8f  소유 e2e@… · COMPLETED · GRID_SEARCH
          ⇒ /optimizer/[id]
공유 토큰  값은 여기 안 적는다(공유 링크다). 위 백테스트 행에서 조회:
  docker exec quantbridge-db psql -U quantbridge -d quantbridge -At \
    -c "select share_token from backtests where id='a4971a38-000b-4f13-b05c-3a8ba09b1f04';"
★/invite/[token] 은 **픽스처가 없다** — `waitlist_applications` = 0행(실측). 그 화면을 실데이터로
  보려면 행을 먼저 심어야 하고, 그것은 이 항목의 범위 밖이다. **6종 중 5종만 실데이터로 열린다.**
```

★**소유자를 반드시 맞춰라** — 이 레포의 백테스트는 두 사용자에 걸쳐 있고, 로그인 가능한 계정은
`e2e@dogfood.local` 하나다. 남의 행을 열면 **404 가 UI 결함처럼 보인다**(빈 화면·없는 리포트).
검증 에이전트가 「제품에 BL 을 걸 뻔했다」고 적은 것이 그 지점이다.

★**로그인은 어떻게 하나 (같은 검증에서 나온 구멍).** 6종 중 **4종이 authed** 다.
계정은 `apps/web/.env.local` 의 `E2E_AUTH_EMAIL` / `E2E_AUTH_PASSWORD` 다(값은 여기 안 적는다).
길은 둘:
- **e2e 로 돌 때** — `cd apps/web && pnpm exec playwright test --project=setup` 이
  `e2e/.auth/storageState.json` 을 **매 실행 재발급**한다(만료를 스스로 처리한다).
- **브라우저로 눈으로 볼 때** — `/sign-in` 에서 그 두 값을 폼에 직접 넣는다. `curl` 로 확인하지 마라
  — `Origin` 헤더를 안 보내 검사를 건너뛰고 200 을 낸다(2026-08-16 오판). **증인은 브라우저다.**

★**리뷰의 합격 기준 (이것이 없으면 「끝났다」를 스스로 정의하게 된다).**
화면당 산출 **3줄**을 남긴다 — ⑴ 이 화면이 답해야 하는 질문 한 줄 ⑵ 그 질문에 답하는가(예/아니오
+ 근거 1개) ⑶ 첫 진입에서 다음 행동이 보이는가. 여기서 나온 것만 BL 로 등재한다.
★**기계 축(가로스크롤·axe·대비·포커스링·콘솔)은 이미 초록이라 여기서 새로 얻을 것이 거의 없다** —
그것을 다시 재고 「이상 없음」으로 닫지 마라. 이 항목이 사는 것은 **기계가 못 재는 축**이다.
★**측정 가능한 산출은 ⑵ 하나뿐이다** — 라우트 목록을 `page.tsx` 글롭 + id 주입으로 만드는 것.
★★**그 스윕 스크립트는 레포에 없다**(2026-09-06 제로컨텍스트 검증이 지적, 실측 확인). PR #872 의
스윕은 scratchpad 에서 돌리고 **커밋하지 않았다** — 그래서 「목록을 고쳐라」가 **존재하지 않는 대상**을
겨냥하고 있었다. ⇒ ⑵ 는 「고치기」가 아니라 **「만들어서 커밋하기」**다. 그것이 이 축에서
**유일하게 셀 수 있는 산출**이고, 커밋되지 않으면 다음 스윕도 같은 6개를 또 빠뜨린다.
★한 번 쓰고 버린 것이 이 항목을 만든 원인이라는 점을 기억해라 — 재발 조건은 **정적 목록**이 아니라
**스크립트가 커밋 밖에 산 것**이다.

**권장 접근:** ⑴ 위 6종을 실데이터로 열고 **`ui-ux-pro-max` 렌즈**로 본다(기계 축은 이미 초록이라
새로 얻을 것이 적다 — 얻을 것은 위계·흐름·카피다). ⑵ 스윕 스크립트의 라우트 목록을
**`page.tsx` 글롭 + id 주입**으로 바꿔 재발을 막는다. ⑶ 발견은 BL 로 등재하되 하드 제약 위반은 즉시 수리.
**Risk:** 🟢 (읽기 위주. 수리는 발견 후 별도 판단)

**상태:** 🟡 PARTIAL — 2026-09-06 등재, **2026-09-08 리뷰 실행**.
실데이터로 연 것 **5/6**(`/invite/:token` 은 픽스처 0행 — 위 재개 재료 참조).
발견은 [BL-859]·[BL-860]·[BL-861]·[BL-862]·[BL-863] 으로 등재했다.
측정 가능한 산출 ⑵ 는 **커밋됐다** — `apps/web/scripts/app-routes.mjs`(글롭 + id 주입) +
`apps/web/src/__tests__/app-routes-coverage.test.ts`(분류 래칫, vitest 이므로 **CI 가 문다**).
★**남은 것은 `/invite/:token` 하나뿐이고 그것은 픽스처 작업이다** — 이 항목이 아니라 별건이다.
**트리거 판정:** 도래 (남은 1종은 픽스처가 선행)

---

### BL-859

**Title:** 결과 3화면이 **「무엇의 결과인지」를 안 싣는다** — 그리고 부모→자식 링크가 전부 없다
**Category:** FE / 정보 위계 · 내비게이션
**Priority:** P2
**출처:** 2026-09-08 [BL-856] 동적 라우트 실데이터 리뷰 (Playwright MCP · `ui-ux-pro-max` 렌즈)

**증상 (실측 · 백테스트 `a4971a38` / 전략 `0d94167b` 기준):**

| 화면 | `h1` | 전략명 | `/strategies/:id` 링크 |
| --- | --- | --- | --- |
| `/backtests/:id` | `BTC/USDT · 1h` | 0건 | 0건 |
| `/backtests/:id/trades` | `거래 내역` | 0건 | 0건 |
| `/optimizer/:id` | `그리드 탐색` | 0건 | 0건 |
| `/strategies/:id/edit` | **`EMA Crossover Demo`** | — | — |

★**이름은 있는데 안 쓴다.** 편집기의 `h1` 이 그 이름이고 Pine 원문 2행도 `strategy("EMA Crossover Demo", …)` 다.
결과 화면 셋은 그것을 한 번도 싣지 않는다. 이 계정의 백테스트 **17건**이 같은 심볼·타임프레임이면
리포트를 열어도 **어느 전략의 결과인지 알 수 없다.**

★**링크가 한 방향으로만 난다** (`main a[href]` 실측):

| 방향 | 있나 |
| --- | --- |
| 원장 → 리포트 · 옵티마이저 → 백테스트 | **있다** |
| 리포트 → 원장 | **없다** — 그런데 리포트 본문이 「전체 원장과 런업·드로다운 분해는 **상세 보기에서** 확인합니다」라고 **그 화면을 가리킨다** |
| 리포트 → 이 백테스트의 최적화 실행 | 없다 (`/optimizer` 목록으로만) |
| 전략 → 이 전략의 백테스트 | 없다 (`/backtests/new` 로만) |

⇒ **자식은 부모로 올라가는데 부모는 자식·형제로 못 내려간다.** 사용자는 매번 목록으로 나가 다시 찾는다.
문구가 가리키는 화면에 문이 없는 것은 `/onboarding` 도달 불가([BL-852] 동반 항목)와 **같은 계열의 2번째 사례**다.

**권장 접근:** ⑴ 결과 3화면 헤더 칩에 전략명 + `/strategies/:id/edit` 링크를 넣는다(칩 자리는 이미 있다).
⑵ 리포트 「거래 내역」 섹션 제목 옆에 `/backtests/:id/trades` 링크. 문구가 이미 그것을 약속한다.
⑶ 리포트 → 이 백테스트의 옵티마이저 실행 목록. 역방향 링크는 이미 있으므로 데이터는 있다.
**Risk:** 🟢 (링크·라벨 추가. 되돌리기 쉽다)

**상태:** 🟡 부분 해결 — 2026-09-10 ⑴ 결과 3화면(리포트·원장·옵티마이저) 헤더에 전략명 칩 + `/strategies/:id/edit` 링크 · ⑵ 리포트 §04 → `/backtests/:id/trades` 링크 · 전략 편집기 → `/backtests?strategy_id=` (목록이 그 파라미터로 거른다). 남은 것 = **⑶ 리포트 → 이 백테스트의 옵티마이저 실행** — `/optimizer` 목록에 backtest 필터가 없어 링크를 걸 곳이 없다(목록 필터가 먼저다)
**트리거 판정:** 도래 (단독 착수 가능 — 남은 ⑶)

---

### BL-863

**Title:** 화면당 **주 행동이 안 보인다** — 리포트는 98% 지점에, 편집기는 활성 primary 가 0개
**Category:** FE / 행동 유도 (CTA 위계)
**Priority:** P3
**출처:** 2026-09-08 [BL-856] 리뷰

**증상 (실측):**

⑴ **리포트** — 페이지가 스스로 제시하는 다음 행동 3종(「이 결과로 무엇을 할까요?」 = 최적화 / 스트레스 /
거래소 연결)이 `y=6154`, 전체 `scrollHeight` **6549** 의 **94% 지점**에 있다. 폴드에서 유일한 코퍼 채움
버튼은 **「재실행」**(같은 계산을 반복) 이다. 게다가 코퍼 채움이 한 화면에 **3개**(재실행 · Monte Carlo 실행 ·
최적화 실행)이고 탭 선택 상태(`전체`)까지 같은 채움이라 **주 행동과 선택 상태의 시각 무게가 같다.**

⑵ **전략 편집기** — `.btn-primary` 를 가진 것은 「저장」·「변경사항 저장」·「설정 저장」 **셋뿐이고 전부
`disabled`** 다. 지금 할 수 있는 유일한 전진 행동 「백테스트 실행」은 **modifier 없는 `.btn`**(기본 변형)이다.
⇒ 첫 진입에서 **활성 primary 가 0개**다. 또한 서로 다른 대상을 저장하는 버튼 3개 중 하나만 총칭 「저장」이라
무엇이 무엇을 저장하는지 라벨로 구분되지 않는다.

⑶ **옵티마이저** — KPI 4칸 중 2칸이 **같은 값**이다(「최적 목표값 `0.20`」 = 「최적 셀 샤프 지수 `0.20`」).
목표 함수가 샤프라 **정의상 항상 같다** — 화면이 그 사실을 본문에 적어 두고도 두 칸을 쓴다.

**권장 접근:** ⑴ 리포트 헤더의 채움 버튼을 「재실행」에서 다음 행동으로 바꾸거나, 「이 결과로 무엇을
할까요?」 블록을 **가정 섹션 위**로 올린다. ⑵ 「백테스트 실행」을 primary 로. 저장 3종은 대상을 라벨에 넣는다.
⑶ 중복 KPI 칸을 다른 값(조합 수 · OOS 검증 여부 · 값별 분산)으로 교체한다.
★**폴드 위 채움 버튼은 화면당 하나로 제한**하는 것이 세 항목의 공통 처방이다.
**Risk:** 🟢 (배치·변형 변경. 기능 무변)

**상태:** 🔵 ACTIVE — 2026-09-08 등재, 미수리
**트리거 판정:** 도래 (단독 착수 가능)

---

### BL-853

**Title:** 컴포넌트 어휘가 **둘로 갈려 있다** — 버튼 높이 48/38 · 반경 6·10/12 · 그림자는 라이트에서 다크값
**Category:** FE / 디자인 시스템
**Priority:** P2
**출처:** 2026-09-06 UI/UX 실측 회차 (브라우저 `getComputedStyle` 실측)

**증상 (실측):** 같은 화면 안에 두 컴포넌트 시스템이 산다.

| 축 | shadcn/Tailwind | KITPORT 시맨틱 클래스 |
| --- | --- | --- |
| 버튼 높이 | `h-12` = **48px** | `.btn min-height` = **38px** |
| 반경 | `--radius-md 6px` · `--radius-lg 10px` | `--r` = **12px** |
| 그림자 | `--card-shadow` (라이트 `#171a1e0f`) | `--shadow` (**양 테마 동일**) |

★**가장 눈에 보이는 것은 그림자다.** `--shadow` 는 `:root` 에만 정의되고 `.dark` 에서
재정의되지 않아 **라이트 테마에서 `rgba(0,0,0,.55)` + `rgba(0,0,0,.8)` 를 그대로 쓴다** —
같은 페이지의 shadcn 카드(`0.06` 알파)와 **약 10배** 차이다. 라이트에서 카드마다 탁한 후광이 진다.
같은 이원화가 위층에도 있다 — 스켈레톤 2벌(`.sk-*` vs `components/skeleton.tsx`) ·
페이지 셸 2벌(`.page/.card/.section` vs `container mx-auto`) · 에러 UI 2벌(`StateBox` vs 원시 Tailwind).
`/admin/waitlist` 는 캐논 클래스를 아예 안 쓴다.
**권장 접근:** ★**KITPORT 를 직접 못 고친다** — 센티넬은 `globals.css` **978~1888**(2026-09-06 실측 —
종전 표기 `966~1876` 은 낡았다)이고 `_kit.html` 과 주석까지 대조된다(`design-canon-kit-port.test.ts`).
길은 둘뿐이다: ⑴ **1888줄 아래** 언레이어드 오버라이드(종전 표기 「1879줄 아래」는 **가드 안쪽**이라
그대로 따르면 빨개진다) ⑵ `_kit.html` + allowlist 를 함께 바꾸기.

★★**「그림자 라이트값부터가 가장 싸다」는 함정이다(2026-09-06 검증에서 반증).** `--shadow` 는
`globals.css:176` 로 **KITPORT 밖**이지만, **다른 테스트가 그것을 핀으로 잡는다** —
`design-canon-tokens.test.ts` 의 `NON_COLOR_TOKENS`(`:69`)가 캐논 `:root` 와 앱 `:root` 의
**값 동일**을 단언한다(`globals.css:172-175` 주석도 「variant-c.html :root 와 byte 동일」이라 적는다).
⇒ 라이트값을 바꾸려면 **프로토타입 쪽도 함께** 움직이거나, `.dark` 재정의를 추가하는 방향
(라이트 `:root` 값은 그대로 두고 다크에서 덮기)으로 가야 한다. **어느 쪽인지 먼저 정해라.**
**Risk:** 🟡 (시각 변화가 전 화면에 걸린다 — 화면 증거 베이스라인 갱신이 따라온다)

**상태:** 🟡 부분 해결 — 2026-09-10 그림자 축 종결(`html:not(.dark)` 오버라이드 · KITPORT 밖 · `design-canon-light-shadow.test.ts` 가 라이트 알파 ≤0.3 을 잰다 · 실측 라이트 카드 α .55/.8 → .06/.18, 다크 불변). 남은 것 = **버튼 높이 48/38 · 반경 6·10/12** 두 축(시각 회귀가 전 화면이라 별도 회차)
**트리거 판정:** 도래 (단독 착수 가능 — 남은 두 축)

---

### BL-854

**Title:** `DESIGN.md` §4.4 z-index 스케일이 **실제 셸과 어긋나 있다** — 모달이 셸 아래 깔렸다
**Category:** FE / 디자인 시스템
**Priority:** P3
**출처:** 2026-09-06 UI/UX 실측 회차

**증상 (실측):** `DESIGN.md` §4.4 는 `--z-overlay: 50` · `--z-modal: 60` · `--z-nav: 100` 을 규정하지만
KITPORT 의 `.topbar` 는 **110**, `.sidebar` 는 **120** 이다 — **문서의 nav 층(100)을 셸이 넘는다.**
그 결과 Base UI 포털(Sheet·Dialog, z-50)이 셸 **아래**로 깔렸고, 모바일 드로어를 연 채
상단바 좌표에서 `elementFromPoint` 를 찍으면 `button.hamburger` 가 나왔다 — **모달이 떠 있는데
헤더·사이드바가 보이고 클릭됐다.** 320px 에서는 상단바가 드로어의 첫 nav 항목 두 개를 덮었다.
이 회차는 **증상만** 껐다(`[data-base-ui-portal] { z-index: 200 }`, `globals.css` 언레이어드).
**권장 접근:** §4.4 표를 실제 셸 값과 맞춘다. 200 이라는 숫자가 지금 문서 어디에도 없다는 것이 남은 빚이다.
★KITPORT 안의 110/120 은 못 고치므로 **문서를 코드에 맞추는 방향**이 맞다.
**Risk:** 🟢 (문서 정합. 코드는 이미 동작한다)

**상태:** 🔵 ACTIVE — 2026-09-06 등재, 증상만 수리
**트리거 판정:** 도래 (단독 착수 가능)

---

### BL-740

**Title:** stress_test 의 sharpe degenerate 판정이 convention 축을 안 읽어 **파산 셀이 「그냥 0」으로 표시**된다
**Category:** Backend / stress_test (지표 계산)
**Priority:** P2
**출처:** 2026-08-15 soak-survival 관측 → **2026-08-30 아키텍처 감사가 원인 확정**

★★**이 항목이 자기 원인을 맞혔다.** 2026-08-15 등재 당시 원인 후보 셋 중 셋째로
「**NaN 만 보는 degenerate 판정 자체가 좁다**」를 적어 두었고, 트리거를
「**Sharpe 를 판단 입력으로 쓰기 전에**」로 걸어 두었다. 2026-08-30 감사가 둘 다 성립함을 확인했다 —
옵티마이저가 `objective_metric="sharpe_ratio"` 로 Sharpe 를 판단에 쓰고 있었고,
판정은 좁은 정도가 아니라 **convention 축을 통째로 안 읽고 있었다.**

**확정된 원인:** `sharpe_ratio()` 는 equity 가 0 이하로 내려간 실행에
`(Decimal("0"), "unavailable_nonpositive_equity")` 를 돌려준다 — **값 0 은 「나쁨」이 아니라 「못 잼」**이고
진실은 convention 이 진다(`backtest/engine/metrics.py` 의 `sharpe_ratio` 계약). 기존에 저장된 히트맵 셀의 0에는 그 계산 기준이 없다.

**옵티마이저 절반은 이미 수리됐다** — `optimizer/engine/{_common,grid_search}.py` 는 2026-08-30 에
`sharpe_is_unavailable(metrics.sharpe_convention)` 축을 받았다(PR #857). 거기서 **파산 파라미터가
`maximize` 로 「최적」에 뽑히던 것**이 실제 결함이었다(골든 코퍼스 `s2_utbot` 0.0/−298% 가
`s4_hma_curvature` −7.59/−67% 를 이겼다).

**남은 범위:** 워크포워드 표본 외 샤프(`engine/walk_forward.py`)와 최악 셀 요약(`serializers.py`).
요약에서 계산 불가·파산 셀을 어떻게 드러낼지 검증한다. 기존 행의 판정 근거는 소급하지 않는다.

**상태:** 🟡 PARTIAL — 옵티마이저와 비용 민감도·파라미터 안정성 히트맵은 계산 기준을 반영한다.
BL-888 원문은 `git show 8530a746:docs/backlog.md`에 있다.
**트리거 판정:** 도래 (Sharpe 가 판단 입력이 됐다 — 2026-08-30)

---

### BL-871

**Title:** legacy closed-PnL 페이지 중복·불완전 조회가 확정 손익으로 저장된다
**Category:** Trading / 정산
**Priority:** P1
**Trigger:** 단일 계정의 closed-PnL 페이지 조회·손익 refresh
**상태:** PARTIAL
**트리거 판정:** 도래 (2026-10-22 메모리 fake로 실제 메서드 재현)

**증거:** `893643dc`의 `providers.py:1576`은 inclusive 경계행을 중복 반환하고
`:333~343`은 그대로 합산한다. 동일 raw 손실 -2가 두 페이지에서 -4로 재현됐다.
조회 한도 소진도 부분합을 반환하며 malformed 제외는 페이지 완전성을 오판시킬 수 있다.
`tasks/trading.py:1576~1604`의 refresh는 원장 dedup 전에 이 값을 손익 CAS한다.
BL-529의 계정 UID 거울과 다른 단일 계정 경로다. 근거는 control의
`runs/sol-strategy-lab/native-sl-review/{reproduce.py,result.json}`이다(DB·네트워크·주문 0).

**현재 경계:** 동일 raw 중복은 제거한다. code_v1은 완료 cursor·단일 원본·terminal 체결량이
일치할 때만 확정하고, 다른 원본 관측은 기존 금액·시각을 보존한 미확정 상태로 남긴다.
native SL은 별도 terminal-WS 전용이다. 통합 슬롯의 관련 검사 305개가 통과했다.
**잔여:** legacy의 서로 다른 raw 합산과 불완전 조회 CAS는 남아 있다. 공식 cursor 완료를
입증하지 못한 자료의 legacy 확정 경로를 별도로 막아야 한다.
**출처:** [Bybit Closed PnL](https://bybit-exchange.github.io/docs/v5/position/close-pnl).

---

### BL-872

**Title:** `backtest.run` 에만 **time limit 이 없다** — 형제 장기 작업 둘은 상한이 있다
**Category:** Backend / Celery
**Priority:** P2
**출처:** 2026-11-16 BE 아키텍처 탐색(장기 작업 3종 공통 골격 검토 — 골격 통합은 기각, 이 차이만 남았다)

**증상:** `tasks/optimizer_tasks.py:27-28` 은 `soft_time_limit=600`/`time_limit=660`, `tasks/stress_test_tasks.py:34-35` 는 1800/1860 인데 `tasks/backtest.py:20` 의 `backtest.run` 은 둘 다 없고 `celery_app.py` 에 전역 `task_time_limit` 도 없다. stress_test 쪽 주석이 적은 사고(「상한이 없으면 원장은 FAILED 인데 워커는 계속 돈다」)가 backtest 에는 그대로 열려 있다 — `reclaim_stale` 이 행을 FAILED 로 닫아도 자식 프로세스는 풀리지 않는다.
**권장 접근:** ⑴ 의도인지 먼저 정해라 `[확인 필요]`(긴 백테스트를 일부러 허용했을 수 있다) ⑵ 상한을 건다면 `reclaim_stale` 임계와 **같은 숫자에서 파생**시켜라 — 두 숫자가 따로 놀면 「원장은 실패, 워커는 실행」 창이 다시 생긴다. 재집계 = `grep -n time_limit apps/api/src/tasks/*.py`.

**상태:** 🔵 ACTIVE — 2026-11-16 등재, 미수리
**트리거 판정:** 도래

---

### BL-873

**Title:** OpenAPI 가 **필수 Decimal 14필드를 nullable 로 광고**한다 — serializer 반환형이 `str | None`
**Category:** Backend / API 계약
**Priority:** P3
**출처:** 2026-11-16 Decimal 직렬화 타입 통합(PR #947) — 옮기면 스키마가 바뀌는 필드라 남겼다

**증상:** `backtest/schemas.py` 의 `SideMetricsOut`(3)·`BacktestMetricsOut`(4)·`TradeItem`(5), `stress_test/schemas.py` 의 `WalkForwardFoldOut`(2) — 필드 타입은 필수 `Decimal` 인데 `@field_serializer` 의 반환형이 `str | None` 이라 OpenAPI serialization 스키마가 `string | null` 이다. 값은 절대 null 이 아니다. ★FE 영향은 **없다** — FE 는 생성 타입이 아니라 수기 zod 를 쓰고 이미 비-null `decimalString` 으로 읽는다(`apps/web/src/features/backtest/schemas.ts:243,389` 표본 대조). 틀린 것은 **계약 문서**(`contracts/openapi/openapi.json`)뿐이고, 그것을 읽는 쪽은 진짜 nullable 필드와 구분을 못 한다. ★#947 이후 남은 `_decimal_to_str` 데코레이터 **6개 중 4개**가 이 목록이다 — 나머지 2개(`BacktestMetricsSummary`·`OhlcvBar`)는 `when_used="json"` 이라 대상이 아니다(재집계 = `grep -n "_decimal_to_str" -B8 apps/api/src/{backtest,stress_test}/schemas.py`).
**권장 접근:** 해당 필드를 `DecimalStr`(`src/common/decimal_str.py`)로 바꾸고 `export_openapi.py` 로 `contracts/openapi/openapi.json` 을 **같은 PR** 에서 재생성해라(안 하면 CI 의 `--check` 가 red). FE 는 손댈 것이 없다. ★json 한정 serializer(`when_used="json"` — `BacktestMetricsSummary`·`OhlcvBar`·optimizer)는 python 모드가 Decimal 이라 **합치면 동작 변경**이다 — 건드리지 마라.

**상태:** 🔵 ACTIVE — 2026-11-16 등재, 미수리
**트리거 판정:** 도래

---

### BL-874

**Title:** 「체결 승자가 무엇을 예약하나」가 **6곳에 복제돼 있고 곳마다 조건이 다르다**
**Category:** Backend / Trading (경계 재설계)
**Priority:** P2
**출처:** 2026-11-16 BE 아키텍처 탐색 — 삭제 테스트를 통과한 유일한 Strong 후보. **동작 변경이라 리팩토링 회차에서 손대지 않았다**

**증상:** `transition_to_filled` 의 rowcount 승자 후속(trailing 부착 · closed-pnl refresh · reversal 계측 · gauge dec · 부분체결 계측 · 캐시 무효화)이 `tasks/trading.py`(REST 동기 체결 · watchdog) · `tasks/live_signal.py`(`_write_back_confirmed_terminal`) · `tasks/conditional_entry_janitor.py` · `trading/services/websocket_order_event_service.py` · `websocket_reconciliation_service.py` 에 각각 있다. 코드로 확인한 차이: ⑴ WS 이벤트만 trailing 을 `risk_context is None` 일 때만 건다(reconciler·watchdog 은 무조건) ⑵ 훅별 예외 격리는 live_signal 뿐이었다 — **janitor 부분은 해소**(2026-12-03 PR `fix/janitor-terminal-write-back-20261203`: janitor 의 terminal 전이·훅을 `_write_back_confirmed_terminal` 호출로 바꿔 격리 규칙이 같아졌다). `tasks/trading.py`·`websocket_*` 쪽은 미대조로 남는다(⑴⑶⑷ 는 코드 대조함) ⑶ watchdog 은 계정 스냅샷 키만 버리고 **세션 키는 안 버린다** — 바로 위 주석([BL-498])은 「terminal 을 확정하는 곳마다 같은 키를 버려야 보장이 성립한다」고 적는다 ⑷ `trading/services/websocket_*` 가 `src.tasks.trading` 의 **private** `_enqueue_*` 를 지연 import 한다(도메인 → task 역방향). [BL-557]·[BL-567]·[BL-868] 이 같은 뿌리의 증상을 따로 등재해 뒀다.
★**전이 호출 지점은 7곳이다** — 위 6곳 밖의 일곱 번째는 code 전략 관측 경로 `trading/services/code_order_observation_service.py:228` 이고, 그 module 안에는 `_enqueue_*` 후속이 **하나도 없다**(grep 0건 · 호출자가 대신 하는지는 미대조). 표에서 빼지 마라.
**권장 접근:** ⑴ **먼저 7곳 × 술어 표를 만들고 각 차이를 「의도 / 결함」으로 판정**해라 — 그 전에 코드를 모으면 결함을 계약으로 굳힌다 ⑵ 1단계(동작 불변) = `_enqueue_*` 를 trading 쪽 module 로 옮기고 `tasks/trading.py` 가 옛 이름을 재수출 ⑶ 2단계 = 「종결 전이 승자」를 받는 한 곳이 후속을 결정. ★`_enqueue_*` 를 `src.tasks.trading` 이름으로 막는 테스트가 있어, 옮기면 그 patch 가 **조용히 무효**가 된다(`test_ws_state_handler_active_orders.py` · `test_code_risk_repository.py`) — 같은 PR 에서 표적을 옮겨라.

**상태:** 🔵 ACTIVE — 2026-11-16 등재, 미수리
**트리거 판정:** 도래

---

### BL-875

**Title:** FE 오류 문구에 **서버 사유 원문(영문·토큰)이 그대로** 보인다
**Category:** Frontend / UX 문구
**Priority:** P3
**출처:** 2026-11-16 PR #950 머지 전 리뷰 — 사용자 결정 「그대로 머지 + 후속 등재」

**증상:** #950 이 `err.message` 를 `describeApiError` 로 통일하면서 `API <status> <path>` 대신 서버 `detail` 이 보인다. 내부 경로가 사라진 것은 개선이지만 사유가 가공 없이 나온다: 401 = `저장 실패: expired`(`apps/api/src/realtime/auth.py:141-176` 의 토큰) · 422 = `Input should be greater than 0 · Field required`(필드명 없음) · 공개 waitlist 409 = `This email is already on the waitlist`(`waitlist/exceptions.py:18`) · 관리자 승인 502 = `Transport error: <예외 원문>`(`waitlist/email_service.py:110-112`) · 429 = slowapi 한도 문자열 `[모양 미확인]`. 도메인 사유는 영문과 한국어가 섞여 있다.
**권장 접근:** `describeApiError`(`apps/web/src/lib/api-client.ts:138-164`) 한 곳에서 상태 코드별 한국어 고정 문구로 매핑해라(429 선례 = `features/strategy/error-handler.ts:25-27`). 422 는 `loc` 를 살려 필드명을 붙인다. ★라우트 오류 화면 두 곳은 아직 `error.message` 를 그대로 보인다 — `apps/web/src/components/dashboard-route-error.tsx` 의 `DashboardRouteError`(`backtests` · `dashboard` · `orders` · `trading` 의 `error.tsx` 가 쓴다)와 `apps/web/src/app/(dashboard)/backtests/[id]/error.tsx`. 같은 PR 에서 맞춰라.

**상태:** 🔵 ACTIVE — 2026-11-16 등재, 미수리
**트리거 판정:** 도래

---

### BL-877

**Title:** 2026-11-16 리팩토링 PR 묶음의 **머지 전 리뷰 메모**(주석·테스트 보강 — 동작 영향 없음)
**Category:** Backend / 정리
**Priority:** P3
**출처:** 2026-11-16 PR #944~#953 빈 컨텍스트 리뷰 6건 — 전부 MERGE 판정에 붙은 메모

**내용:** ⑴ 지워진 `type: ignore` 를 설명하는 낡은 주석 1곳(`trading/repositories/order_repository.py:70-72`) ⑵ `tasks/_worker_engine.py:7-11` docstring 이 loop 사유를 과거형으로만 적는다 — `celery_app.py:328` 은 지금도 master 에서 `asyncio.run(_reclaim())` 을 부르므로 「이제 캐시해도 된다」로 읽히면 깨진다 ⑶ prefork 가드의 「디렉터리 스코프」를 고정하는 테스트가 없다 — glob 을 이름 목록으로 되돌려도 초록이다 ⑷ `fetch_attached_sl_orders` 신규 테스트 2건이 빈 목록과 `ProviderError` 유지만 단언한다(비어 있지 않은 관측 · warning 미단언) ⑸ `backtest/dispatcher.py:30` docstring 「HTTP submit 경로에서만」은 cancel 도 지나므로 낡았다 ⑹ `deploy.sh` 의 `_wait_api_health`(PR #955): 조회 **간격**을 고정하는 단언이 없다 — `sleep 2` 를 지워도 `test_deploy.py` 전건 초록이고 그러면 15회 조회가 1초 안에 끝나 원래 경합이 되살아난다. 또 대기 창(약 30초)이 `RestartSec=5` + 기동보다 길어, 첫 기동이 죽고 systemd 재기동이 성공하면 초록이 된다 — 요약에 `NRestarts` 를 찍어라.
**권장 접근:** ★주석만 바꿔도 `apps/api/src/**` 는 `release.yml` 의 `paths-ignore` 밖이라 **운영 재배포가 돈다** — 단독 PR 로 내지 말고 다음 실제 코드 변경에 묶어라. ⑶⑷ 는 테스트라 배포 없이 머지된다(⑹ 은 `tools/scripts/**` 라 배포가 돈다).

**상태:** 🔵 ACTIVE — 2026-11-16 등재, 미수리
**트리거 판정:** 도래

---

### BL-878

**Title:** 운영 CLI `live_session_admin.py` 의 `start`·`stop` 이 **코드 세션을 못 다룬다** — `stop` 은 막히는데 `flatten` 은 된다
**Category:** Backend / 운영 도구
**Priority:** P2
**출처:** 2026-11-16 [BL-876] 수리 중 형제 조립 대조(HTTP 원본 `trading/dependencies.py:get_live_signal_session_service` ↔ 스크립트 사본)

**증상:** HTTP 조립은 `build_code_risk_executor(...)` 로 `risk_service`·`risk_executor` 를 넘기는데 스크립트의 `_build_session_service`(`start`)와 `_cmd_stop` 의 인라인 조립은 둘 다 안 넘긴다(생성자 기본값 `None`). ⑴ `stop` — 코드 세션(`execution_snapshot is not None`)에서 「코드 세션 종료에는 영속 리스크 실행기가 필요합니다」로 `InvalidStrategySettings` 를 낸다(`trading/services/live_session_service.py` `deactivate`). 가짜 repo 프로브에서 `repo.deactivate`·`commit` 호출 0회 — **명령 단위로는 fail-closed 다**(PR #956 리뷰 실측). ⑵ `start` — 리스크 가드까지 가지도 못한다. `_cmd_start` 가 `source_policy` 를 안 넘겨(스키마 기본값 `None`) 코드 전략은 그 앞의 「코드 전략은 code_v1 명시 opt-in이 필요합니다」에서 멈춘다. ⑶ ★**조합이 문제다** — [BL-876] 수리로 `flatten` 이 살아났으므로 코드 세션은 CLI 로 **`stop` 은 못 하고 `flatten` 만 된다.** 스크립트 docstring 의 순서 「`stop` → `flatten`」을 지킬 수 없어, 살아 있는 세션에 청산 주문이 나가고 다음 tick 에 엔진이 재진입할 수 있다(`[가정]` — 재진입·리스크 실행기의 divergence 반응은 실행 미측정). HTTP `POST /live-sessions/{id}/positions/close` 도 같은 서비스를 활성 여부 가드 없이 부르므로 CLI 만의 새 능력은 아니다. Pine 세션은 영향 없다.
**권장 접근:** ⑴ `[확인 필요]` 의도인지 먼저 정해라 — `_cmd_stop` 주석은 「안 쓰는 의존성을 억지로 만들지 않는다」고 적지만 그 주석은 코드 세션이 생기기 전 것이다 ⑵ `stop` 을 고친다면 HTTP 와 같은 `build_code_risk_executor(session, account_service, provider)` 를 쓰고, `tests/trading/test_live_session_admin_wiring.py` 에 「코드 세션 stop 이 가드를 지난다」 케이스를 **먼저** 써라. `start` 는 그것만으로 안 열린다 — `source_policy`·`strategy_version_id` 를 받을 CLI 인자가 함께 필요하다. 그 전까지 코드 세션은 **웹 화면에서 먼저 종료한 뒤** `flatten` 해라 ⑶ ★`scripts/` 는 mypy 게이트 밖이다(`mypy src`) — [BL-876] 도 [BL-634] 때의 `stop` `TypeError` 도 그 사각에서 났다. 2026-11-16 단독 실행(`uv run mypy scripts/live_session_admin.py`) 잔여 2건은 타입 표기뿐이다(`:335` 변수 재사용 · `:419` `str` → `Literal`).

**상태:** 🔵 ACTIVE — 2026-11-16 등재, 미수리
**트리거 판정:** 도래

---

### BL-879

**Title:** native SL 귀속 결과가 **raw dict + in-band 키 `_native_historical`** 로 seam 을 넘는다 — `bind` 반환을 타입 값으로(축소 범위)
**Category:** Backend / Trading (module 깊이)
**Priority:** P3
**출처:** 2026-11-25 /improve-codebase-architecture 스캔(반증 1패스 — weakened). 원 후보 「한 module 이 귀속 + close 요청 + 체결 반영까지 끝낸다」는 반증자가 과하다고 판정했다 — 아래는 반증자가 권한 축소 범위다

**증상:** `NativeSLObservationService.bind`(`trading/services/native_sl_observation_service.py:28-31`)는 `tuple[Order, dict] | None` 을 돌려주고 docstring 이 「같은 TX에서 체결 CAS 후 commit」 순서를 호출자에게 맡긴다. 그 dict 는 Bybit raw 에 `avgPrice` 와 `"_native_historical": True` 를 끼운 것이다(`:114-117` · 정상 분기 `:220-224` 은 키를 pop). ⑴ 이 문자열 키를 다른 module 두 곳이 읽는다 — `code_risk_venue.py:393` · `code_order_observation_service.py:156`. ⑵ `code_risk_venue.py` `_sync` 가 `raw.setdefault("category","linear")`(`:384`) 뒤 `cumExecQty`·`cumExecValue`·`avgPrice` 를 raw 에서 다시 파싱한다(`:395-403`). ⑶ `code_risk_venue.py:124` 가 private `_build_bybit_v5_order_status_fetch`(`trading/providers.py:2020`)를 함수 안에서 지연 import 한다 — 같은 파일 `:23` 이 이미 `src.trading.providers` 를 top-level import 하므로 순환 회피가 아니다. ⑷ 테스트가 `bind` → private 변환 함수 → `venue._sync` 를 손으로 재생한다(`tests/trading/test_native_sl_observation.py:170-171` · `:253-256` · `:562-568`).
**권장 접근:** ⑴ `bind` 반환을 frozen dataclass(order · raw · historical · filled · value · avg_price)로 바꿔 `_native_historical` 키를 없앤다(생성 1 · pop 1 · 소비 2 — 재집계 = `grep -rn _native_historical apps/api/src`). WS 쪽은 observer 가 `observation.raw` 대신 읽을 자리(`CodeOrderObservation` 필드 또는 `_handle_code_order` 인자)가 필요하다 ⑵ `_sync:395-403` 의 재파싱을 그 필드로 대체한다 ⑶ `_build_bybit_v5_order_status_fetch` 를 공개 이름으로 올리고 옛 private 이름은 alias 로 남긴다(src 사용 = `providers.py:2067,2071` · `code_risk_venue.py:124` · 테스트 import = `test_native_sl_observation.py:12` · `test_code_risk_repository.py:498,551,588,645` · `test_provider_fetch_order.py:438,465`). ★`bind` 결과를 언패킹·인덱싱하는 테스트는 `test_native_sl_observation.py:170,185,253,411,562,642` **6곳**이다(반증자가 든 3곳 + `child, _ =` 3곳) — 같은 PR 에서 고친다. **범위 밖(건드리지 마라):** commit 소유 · `NativeSLParentPending` 처리 3곳 · discovery 경로의 이중 bind · `_submit`/`_cancel_confirm` 직접 호출 테스트 · 테스트를 REST 공개 진입점 경유로 옮기는 일(mock 이 커서 별도 PR).
**주의(동작 보존 — Bybit demo 실주문 경로):** ⑴ TX·락 경계 — `bind` 가 잡는 `pg_advisory_xact_lock`(`native_sl_observation_service.py:50` → `trading/repositories/order_repository.py:1307-1315`)은 호출자의 commit 에서 풀린다. commit 을 `bind` 안으로 옮기면 해제 시점이 바뀐다. WS/REST 경합 테스트(`test_native_sl_observation.py:556-570`)가 이 순서를 고정한다 ⑵ pending 세 갈래 — WS(`websocket_order_event_service.py:88-93`)는 `request_signal` 의 commands 를 **반환**하고, REST discovery(`code_risk_venue.py:117-122`)는 버리고 `continue` 하고, `_sync`(`:385`)는 안 잡고 전파한다. close 신호는 실제 청산 주문이 되므로 한 helper 로 접으면 청산이 중복·누락될 수 있다 ⑶ historical 비대칭 — REST `_sync:393` 은 observer 를 안 부르고 commit 없이 반환하는데 WS(`code_order_observation_service.py:156-159`)는 `_native_pnl` + commit 한다. 한쪽으로 맞추지 마라 ⑷ 이중 bind — discovery 는 `:114` 뒤 `_sync:385` 에서 한 번 더 bind 해 단조성 검사(`native_sl_observation_service.py:181-188`)를 다시 탄다. 한 번으로 줄이면 그 검사가 빠진다.
**주의(값·검증):** ⑸ Decimal — 지금은 `str(value/filled)` → `Decimal(str(raw["avgPrice"]))` 왕복이다. 타입 값으로 직접 넘길 때 `providers.py:2025-2033` 의 `zero_as_none` 과 「cancelled/rejected + filled>0 → filled」 승격을 우회하지 마라 ⑹ `setdefault("category","linear")` 는 REST 응답 보정이다 — `bind` 안으로 옮기면 WS payload 의 category 검증(`native_sl_observation_service.py:41`)이 느슨해진다.
**인접 충돌:** [BL-874] 와 `websocket_order_event_service.py`·`test_code_risk_repository.py`(`:685-686` 의 `_enqueue_*` patch)를 같이 건드린다 — 범위는 다르지만(이 항목은 enqueue 이전 단계) 병행하지 말고 순서를 정해 직렬로 해라. [BL-880] 과는 `test_native_sl_observation.py` 가 겹친다.

**상태:** 🔵 ACTIVE — 2026-11-25 등재, 미수리
**트리거 판정:** 도래

---

### BL-880

**Title:** 주문 egress 준비(자격증명 · provider 선택)가 `tasks/trading.py` 에 **두 벌 + pass-through 래퍼**로 산다 — 순수 함수 이전과 fetch·cancel 공통화(축소 범위)
**Category:** Backend / Trading (module 깊이)
**Priority:** P3
**출처:** 2026-11-25 /improve-codebase-architecture 스캔(반증 1패스 — weakened). 원 후보 「전주 7벌 → 한 module」은 반증자가 과장으로 판정했다(7곳은 같은 모양이 아니라 네 종류다) — 아래는 반증자가 권한 축소 범위다

**증상:** ⑴ 자격증명 함수가 두 벌이다 — `tasks/trading.py:214-226` `_credentials_for_account`(docstring 「유일한 worker 경로」)와 `trading/services/account_service.py:136-145` `_credentials_for` 는 본문이 같다(정책 검사 → 복호화 2회). 감사 로그 `trading_credentials_decrypted` 는 `account_service.py:154` 한 곳뿐이라 `tasks/trading.py` 경로에서는 안 남는다. ⑵ `_provider_for_account_and_leverage`(`:182-202`)는 `trading.registry.dispatch` 위의 한 줄 pass-through 이고 docstring 이 테스트 monkeypatch 용 래퍼라고 밝힌다. `_build_exchange_provider`(`:205-211`)는 그 위의 한 줄 래퍼다. ⑶ snapshot parse·drift 판정·dispatch(`:234-307`, drift 검사 `:291-300`)가 Celery 태스크 module 에 산다. ⑷ `_credentials_for_account` 호출은 7곳(`:440,850,1134,1425,1599,1798,2090`)인데 네 종류다 — execute(`:382-496`) · fetch(`:845-863`)·cancel(`:1130-1143`) · trailing/refresh/reversal(`BybitFuturesProvider()` 고정 `:1436,1618,1822` + 인자 `provider=` 주입) · sweep(`:2078-2090` 계정 루프). 진짜 중복은 fetch·cancel 2벌이다.
**권장 접근:** (a) `:158-305` 의 순수 함수(`_has_leverage` · snapshot parse · drift 판정 · dispatch)를 trading 도메인으로 옮긴다(`trading/registry.py` 옆 또는 신규 module) (b) 래퍼 `_provider_for_account_and_leverage`·`_build_exchange_provider` 를 지운다 (c) `_credentials_for_account` 와 `account_service._credentials_for` 를 순수 함수 하나로 만들어 양쪽이 쓴다 — **감사 로그 추가는 별도 PR** (d) fetch·cancel 2벌만 공통화한다. `tests/tasks/test_provider_dispatch.py`·`test_dispatch_snapshot_priority.py` 는 helper 를 직접 부르는 단위 테스트라 import 경로만 바뀐다. `_has_leverage` 는 밖에서 import 한다(`tasks/live_signal.py:4225` · `tasks/conditional_entry_janitor.py:35`) — 같은 PR 에서 import 한 줄씩 옮긴다([BL-765] 의 분할 착수가 아니다). **범위 밖(건드리지 마라):** execute 의 단계 순서 · trailing/refresh/reversal 의 고정 futures + `provider=` 주입 · sweep · `live_signal.py` 등 다른 태스크 파일의 조립.
**주의(동작 보존):** ⑴ execute 단계 순서 — 지금은 계정·정책 검사(`:380`) → submitted 전이·commit·publish(`:413-423`) → 복호화(`:435-438`) → provider dispatch(`:494`)다. 「준비됐는가」를 한 호출로 접으면 복호화·dispatch 가 submitted 전이 앞으로 당겨져, 복호화 실패가 submitted 를 안 거친 rejected 가 되고 `order_update` publish 와 `qb_active_orders` dec 타이밍이 달라진다 ⑵ 조용한 patch 실패 — 지울 세 이름을 문자열로 patch 하는 테스트가 5개 파일 27건이다(`test_fetch_order_status_task` 12 · `test_celery_task` 10 등). 옮길 `_provider_from_order_snapshot_or_fallback` 을 patch 하는 곳도 4개 파일 5건 있다. 옛 이름을 재수출로 남기면 patch 가 **조용히 무효**가 되어 실제 provider 생성 경로를 탄다([BL-874] 가 적은 것과 같은 위험). 재수출하지 말고 **지운 뒤** `grep -rnE "_provider_for_account_and_leverage|_credentials_for_account|_build_exchange_provider" apps/api/src apps/api/tests` 0건을 확인해라 — 지우면 AttributeError 로 시끄럽게 실패한다.
**주의(분류·통합):** ⑶ 예외 분류 — fetch·cancel·refresh·reversal 의 `except Exception` 은 정책 위반도 `decrypt_failed` 로 내보내고, trailing(`:1431`)은 try 밖이라 전파하고, sweep(`:2096`)은 계정 루프의 바깥 try 에 맡긴다. 사유를 통일하면 skip 문자열·로그 이벤트명·metric outcome 이 바뀐다 ⑷ 자격증명 통합 — `get_credentials_for_order`(`account_service.py:147-162`)는 계정을 다시 조회하고(쿼리 +1) `AccountNotFound` 를 raise 한다. 태스크는 이미 로드한 account 로 `account_missing` skip 을 반환한다. 그 메서드로 합치면 감사 로그량과 예외·skip 의미가 바뀐다 ⑸ drift 검사(`:289-298`)는 snapshot 과 계정이 다를 때의 우회 차단이다. trailing/refresh/reversal 은 일부러 snapshot 을 안 쓰고 futures 를 고정한다 — 이 셋을 dispatch 로 통일하지 마라 ⑹ Celery prefork — 새 module 에서 `EncryptionService(...)`·provider 를 module-level 로 만들지 마라(`apps/api/AGENTS.md`) ⑺ 워크트리에서는 celery 경유 검증을 하지 마라(메인 코드가 돈다).
**인접 충돌:** `tasks/trading.py` 의 줄이 움직인다 — [BL-868](execute 의 거부 지점 `360·378·397·440·503 행 근처`) · [BL-871](`:1576~1604`) · [BL-567] · [BL-568] 이 이 파일을 줄 번호로 인용하므로 같은 PR 에서 원장 줄 번호를 고쳐라([BL-557] 은 같은 파일의 `dec` 지점 수를 센다). [BL-874] 는 같은 파일·같은 테스트 patch 표적을 옮기므로 같은 회차에 병행하지 마라. [BL-879] 와는 `test_native_sl_observation.py` 가 겹친다.

**상태:** 🔵 ACTIVE — 2026-11-25 등재, 미수리
**트리거 판정:** 도래

---

### BL-881

**Title:** WS private stream 의 0-깊이 adapter `StateHandler`·`Reconciler` 와 운영이 안 타는 legacy `handler` 경로 — order 분배 규칙이 두 곳에 있다
**Category:** Backend / Trading (module 깊이)
**Priority:** P3
**출처:** 2026-12-03 /improve-codebase-architecture 스캔(반증 2렌즈 통과). 동결 결정으로 리팩토링 회차에서 손대지 않음 — BL-874 군집과 직렬
**증상:** `trading/websocket/state_handler.py:16`(파일 23줄)·`reconciliation.py:11`(18줄)은 callback 을 감싸 이름만 바꾼다(로직은 이미 `WebSocketOrderEventService`·`WebSocketReconciliationService`). `bybit_private_stream.py` `_receive_loop` 에는 `message_handler` 가 없을 때의 legacy order 분기(`handler=`)가 남아, src 호출자는 0건이고 `tests/trading/websocket/test_bybit_private_stream_loops.py` 5건만 그 경로를 잰다. 같은 분배·격리를 `position_fanout.py` `PrivateTopicRouter` 가 운영에서 한다.
**권장 접근:** ⑴ `PrivateTopicRouter` 가 `OrderEventCallback` 을 직접 받게 하고 `StateHandler` 삭제 ⑵ `StreamReconciler` Protocol → `Callable[[UUID], Awaitable[None]]`, `Reconciler` 삭제 ⑶ legacy `handler` 경로 삭제 ⑷ ADR-018 에 「현행 구현 = websocket_* service」 주석 1줄(결정 불변).
**주의(동작 보존):** 30s debounce·항목별 예외 격리(`ws_handler_failed`) 동일해야 한다. 고칠 테스트가 후보 목록보다 많다 — `test_bybit_private_stream.py:84-124`(`reconciler.run` 단언) · `test_bybit_private_stream_loops.py:155-161` · `test_position_fanout.py:66-93`(`state_handler.handle_order_event`). 워크트리에서 celery 경유 검증 금지.
**인접 충돌:** [BL-874] 와 `tasks/websocket_task.py` 가 겹친다(`:352`·`:378` 조립부). 같은 회차에 병행하지 마라.

**상태:** 🔵 ACTIVE — 2026-12-03 등재, 미수리
**트리거 판정:** 도래

---

### BL-882

**Title:** code_v1 동결 실행 설정 계약(1h·next_bar_open·1X)이 세 곳에 **서로 다른 조건**으로 — coordinator 만 `leverage≥1` 을 본다
**Category:** Backend / Trading (module 깊이)
**Priority:** P3
**출처:** 2026-12-03 /improve-codebase-architecture 스캔(반증 2렌즈 통과). 실주문(demo) 경로라 리팩토링 회차에서 손대지 않음
**증상:** `trading/services/live_session_service.py:145-150`(register) 과 `tasks/code_live_signal.py:104-106`(tick) 은 `StrategySettings` 파싱 후 `interval=="1h"`·`fill_timing=="next_bar_open"`·`leverage==1` 을 본다. `trading/services/code_live_execution_service.py:86-92` 는 raw dict 로 `leverage` int ≥1·`margin_mode` 만 본다. 정책 상수의 주인 `trading/code_execution_snapshot.py` 는 `execution_settings` 를 전혀 안 보고 dict 를 그대로 돌려준다.
**권장 접근:** `code_execution_snapshot.py` 에 `read_code_execution_settings(snapshot, *, interval) -> StrategySettings`(`CodeSnapshotError`) 를 두고 세 곳이 부른다. 호출자별 예외 타입·메시지는 번역해 유지.
**주의(동작 보존):** coordinator 가 엄격해진다(`leverage≥1` → `==1`·fill_timing·interval). 현행 흐름에선 tick(`:105`)이 `on_intent` 보다 먼저 같은 조건을 강제해 통과 집합이 같다 — `on_intent` 호출자는 `code_evaluation_service.py:220` 하나, coordinator 생성은 `code_live_signal.py:161` 하나. coordinator 는 interval 을 모르므로 `session.interval` 을 넘겨야 한다. 픽스처: `test_code_product_journey.py:233` · `test_code_symbol_admission_commits.py:121,156` · `test_code_risk_executor.py:62-70`.
**인접 충돌:** [BL-878] 과 같은 register 경로를 읽지만 범위가 다르다(CLI 조립).

**상태:** 🔵 ACTIVE — 2026-12-03 등재, 미수리
**트리거 판정:** 도래

---

### BL-886

**Title:** `conditional_entry_recovery.py` 가 OrderService 를 따로 조립한다(평가기 목록은 `build_loss_evaluators` 로 공유됨) — 조립 인자가 바뀌면 이 경로만 어긋난다
**Category:** Backend / Trading (module 깊이)
**Priority:** P3
**출처:** 2026-12-03 /improve-codebase-architecture 스캔(반증 2렌즈 통과)
**증상:** 손실 평가기 목록은 `trading/kill_switch.py` `build_loss_evaluators` 한 곳이 만들고 조립 3곳(`trading/dependencies.py` · `live_signal.py` 빌더 · 복구 task)이 쓴다. 라이브 시그널 두 경로는 `tasks/live_signal.py` `_build_placement_order_service` 를 함께 쓴다. 남은 것은 `tasks/conditional_entry_recovery.py` 의 `OrderService(...)` 직접 조립 1벌이다 — private `_CeleryOrderDispatcher`·`_StrategySessionsAdapter` 를 `trading.dependencies` 에서 import 한다.
**권장 접근:** 복구 task 가 `_build_placement_order_service` 와 같은 빌더를 쓰게 한다(빌더를 `live_signal.py` 밖 공유 자리로 옮긴다).
**주의(동작 보존):** `test_conditional_entry_recovery.py` 가 `recovery_module.OrderService` 를 patch 한다 — 조립을 옮기면 patch 가 조용히 무효가 된다. `live_signal.py` 의 `noqa: F401` 선-import 는 import 실패 시점을 고정한다 — 남겨라.
**인접 충돌:** [BL-880] 과 인접(자격증명·provider 준비 — OrderService 조립은 범위 밖). `tasks/trading.py` 는 안 건드린다.

**상태:** 🟡 PARTIAL — 2026-12-07 평가기 목록·dispatch 경로 통합(#1013). recovery 조립 잔여
**트리거 판정:** 도래

---

### BL-889

**Title:** 온보딩의 첫 결과가 −99.67% 다 — 샘플 전략이 사이징을 선언하지 않아 자본 10,000 으로 1 BTC 를 산다
**Category:** Frontend + Backend / 첫 경험
**Priority:** P2
**출처:** 2026-12-07 로컬 실화면 점검(실행 `97aad34f` · `93c89ca1` 의 `sizing_source=fallback`)

**증상:** ⑴ 온보딩 샘플 `ema-crossover.pine` 에 사이징 선언이 없어 fallback 수량 1.0 으로 돈다. 리포트 스스로 「실제로는 불가능한 결과」라 적고, 대시보드 「최근 수익률 −99.67%」가 첫 화면에 남는다. fallback 자체는 TradingView 기본(고정 1계약)과 같아 고칠 곳이 아니다. ⑵ 3단계 장식 패널의 「6mo · +18.4%」는 가짜 숫자다(실제 실행은 30일). ⑶ 실패 문구가 `OHLCV fetch failed: No fixture ... apps/api/data/fixtures/...` 로 내부 경로를 보인다. ⑷ 4단계 「최적화 실행」이 `/optimizer` 로 가며 방금 만든 전략·백테스트 맥락을 잃는다.
**권장 접근:** ⑴⑵⑶ 은 2026-12-07 수리(샘플 자본 10% 선언 · 패널 「예시」/`30d` · 3단계 실패 문구). 남은 것은 ⑷ — `/optimizer` 는 쿼리로 백테스트를 받는 경로가 없다(`optimizer-page-view.tsx` 가 `useState("")` 로 시작). 받는 경로를 만든 뒤 4단계 링크에 `backtestId` 를 싣는다. ★⑶ 은 [BL-875] 의 `describeApiError` 자리가 아니었다(진행률의 `Backtest.error` 원문) — 같은 원문을 백테스트 상세(`backtest-detail-view.tsx` 의 실패 본문)가 아직 그대로 보인다.

**상태:** 🟡 PARTIAL — 2026-12-07 ⑴⑵⑶ 수리, ⑷ 잔여
**트리거 판정:** 도래

---

### BL-890

**Title:** 청산 요청은 주문 **접수**까지만 확인한다 — 거래소 포지션이 실제로 닫혔는지는 재조회하지 않는다
**Category:** Backend / Trading 표시 정합
**Priority:** P2
**출처:** 2026-12-07 기획안 반증(코드 대조)

**증상:** `apps/api/src/trading/services/close_service.py:203-209` 는 reduce-only 시장가 주문이 **접수**되면 `reduce-only market close accepted` 로 응답하고 거래소 포지션을 다시 조회하지 않는다 `[가정 — 코드 대조만, 실주문 재현은 하지 않았다. 화면이 이를 「닫힘」으로 읽는지는 확인 필요]`. 「청산 미확인」 상태가 계산되지 않아 화면이 이를 알릴 수 없다. 딸린 사실: 세션 이벤트 목록이 20행에서 잘린다 `[출처 미확정 — 화면 관측]`.
**권장 접근:** 청산 뒤 포지션 재조회 결과를 상태로 남긴다. 데모 계정에서 재현한 뒤 범위를 정한다.

**상태:** 🔵 ACTIVE — 2026-12-07 등재, 미수리
**트리거 판정:** 도래 — 재현이 먼저다

---

### BL-891

**Title:** 2026-12-07 실화면 점검의 작은 UX 결함 묶음(임포트 · 옵티마이저 · 공유 · 계정 등록)
**Category:** Frontend / UX
**Priority:** P3
**출처:** 2026-12-07 로컬 실화면 점검

**내용:** ⑴ 전략 저장 직후 `…/edit?tab=webhook` 으로 떨어진다 — 다음 행동은 백테스트다. ⑵ 파싱 상태어가 화면마다 다르다(임포트 「지원됨」 · 편집·백테스트 폼 「변환 가능」). ⑶ 미지원 인자를 「미지원 **함수** N개」라 부른다(`apps/web/src/features/strategy/components/new/parse-result-panel.tsx:324`). ⑷ 옵티마이저 상세에 최적 조합을 전략에 반영하거나 그 값으로 백테스트를 여는 행동이 없다(`<main>` 의 버튼·링크 3개). 대상 백테스트 선택지는 `BTC/USDT · 1h · <id>` 뿐이다. ⑸ 공유는 한 번 누르면 공개 링크가 바로 만들어진다 — 공개 범위와 회수 경로가 그 자리에 없다. ⑹ 거래소 계정 등록 다이얼로그에 Bybit 데모 키 발급 안내가 없다. ⑺ 「테스트 주문 (dogfood-only)」 — 내부 용어가 제목이다. ⑻ 심볼 표기가 `BTCUSDT` 와 `BTC/USDT` 로 섞인다. ⑼ 조사 오류 「평균 샤프 지수을」. ⑽ 온보딩 `<main>` 중첩 · 버튼 aria-label 이 보이는 글자와 다르다.

**상태:** 🔵 ACTIVE — 2026-12-07 등재, 미수리
**트리거 판정:** 도래

---

### BL-894

**Title:** 최소 주문금액 가드가 선물 주문을 **현물** 시장의 한도로 판정한다
**Category:** Backend / Trading (주문 가드)
**Priority:** P2
**출처:** 2026-12-26 리팩토링 탐색의 부산물(코드 대조 — 거래소 응답은 재지 않았다)

**증상:** `BybitFuturesProvider.fetch_min_notional`(`apps/api/src/trading/providers.py`)은 `exchange.market(symbol)` 에 심볼을 그대로 넘긴다. 같은 클래스의 다른 조회가 거치는 `_to_bybit_linear_symbol` 이 없다. 세션·웹훅 심볼은 `BTC/USDT` 로 정규화돼 있고 `OrderService._execute_inner`(`trading/services/order_service.py`)는 `req.symbol` 을 그대로 준다 ⇒ ccxt 가 **현물** 시장을 돌려주고 선물 주문이 현물 최소 금액(`minOrderAmt`)으로 판정된다. 기존 테스트(`tests/trading/test_min_notional_guard.py`)는 `BTC/USDT:USDT` 만 써서 이 차이를 못 본다.
**영향:** 거래소가 받을 주문을 막거나, 거절할 주문을 통과시킬 수 있다. 두 한도의 실제 차이와 발생 빈도는 미측정 `[확인 필요]`.
**권장 접근:** 심볼만 고치면 가드가 **꺼진다** — ccxt 4.5.49 의 선물 시장은 `limits.cost.min` 이 항상 `None` 이고, 이 가드는 `None` 이면 건너뛴다. 선물 한도를 거래소 원본(`lotSizeFilter`)의 어느 값에서 읽을지 확인하는 것이 먼저다.

**상태:** 🔵 ACTIVE — 2026-12-26 등재, 미수리
**트리거 판정:** 도래

---

### BL-895

**Title:** 수동 청산 확인창 — 요청 중에 닫으면 행 잠금이 풀리고 결과가 다른 포지션 창에 뜰 수 있다 · 표가 비면 결과창이 확인 없이 사라진다
**Category:** Frontend / Trading
**Priority:** P2
**출처:** 2026-12-26 리팩토링 탐색의 부산물(코드 대조 — 화면 재현은 하지 않았다)

**증상:** 두 포지션 표가 함께 쓰는 `apps/web/src/features/live-sessions/components/close-position-dialog.tsx` 에 둘이 있다. ⑴ 「취소」는 `isPending` 이면 막히지만 `Dialog` 의 `onOpenChange`(Esc · 바깥 클릭)는 막히지 않는다. 요청 중에 닫으면 `target` 이 비어 `useClosePosition` 의 `mutationKey` 가 사라지고, 행의 `useIsMutating` 잠금이 응답 전에 풀릴 수 있다. `handleSubmit` 은 응답 뒤에 지금 대상이 요청한 대상인지 보지 않으므로, 그 사이 다른 행의 창을 열면 앞 요청의 결과가 그 창에 뜨거나 그 창이 닫힌다. ⑵ `open-positions-table.tsx`·`account-positions-table.tsx` 의 빈 상태 조기 return 에는 창이 없다 — 마지막 포지션이 사라지면 결과창이 「확인」 전에 없어진다. `close-outcome-panel.tsx` 머리말의 「`확인` 을 누를 때까지 남는다」와 어긋난다.
**영향:** 청산 주문은 멱등 키 없이 나간다(`close_service.py` 의 `idempotency_key=None`) — 잠금이 풀리면 같은 포지션에 청산을 두 번 낼 수 있다. 감소전용이라 반대 포지션은 생기지 않지만, 어느 포지션의 결과인지와 남은 미체결 진입 안내를 놓칠 수 있다.
**권장 접근:** 두 증상을 재현하는 테스트를 먼저 쓴다. FE 단독으로 착수할 수 있다. 접수 뒤 포지션 재조회는 [BL-890] 이 다룬다.

**상태:** 🔵 ACTIVE — 2026-12-26 등재, 미수리
**트리거 판정:** 도래

---

### BL-896

**Title:** 온보딩 3단계에서 백테스트 **생성 요청**이 실패하면 화면 안에 다시 시도할 방법이 없다
**Category:** Frontend / 첫 경험
**Priority:** P2
**출처:** 2026-12-26 리팩토링 탐색의 부산물(코드 대조 — 화면 재현은 하지 않았다)

**증상:** `apps/web/src/features/onboarding/components/step-3-backtest.tsx` 의 `Step3Backtest` 에서 생성 요청의 `onError` 는 `submitError` 만 세운다. `backtestId` 가 `null` 이라 진행 상태가 없고, 「다시 시도」 버튼의 조건인 `isFailed` 가 거짓이다. `hasTriggeredRef` 는 `true` 로 남아 effect 도 다시 요청하지 않는다. 동시에 `isIdle` 이 참이 되어 오류 옆에 「전략이 준비되면 자동으로 실행됩니다.」가 함께 뜬다.
**영향:** 첫 사용자가 일시 오류 한 번에 막힌다. 벗어나는 길은 「← 이전」이나 새로고침뿐이다.
**권장 접근:** 생성 요청 실패에도 「다시 시도」를 보인다. FE 한 파일로 착수할 수 있다. [BL-889] ⑶ 이 고친 것은 **실행된** 백테스트의 실패 문구라 이 경로와 겹치지 않는다.

**상태:** 🔵 ACTIVE — 2026-12-26 등재, 미수리
**트리거 판정:** 도래

---

### BL-897

**Title:** `api_error` 킬 스위치가 설정·env 예시에만 있고 구현이 없다
**Category:** Backend / Trading (리스크 가드)
**Priority:** P2
**출처:** 2026-12-26 리팩토링 탐색의 부산물(코드 대조)

**증상:** `apps/api/src/core/config.py` 의 `kill_switch_api_error_streak`(「연속 API error N회 도달 시 … 발동」)를 읽는 코드가 없다. `trading/kill_switch.py` 의 `build_loss_evaluators` 는 누적 손실·일일 손실 평가기만 만들고, `api_error` 결과를 내는 곳도 없다. 그런데 `.env.example`·`.env.prod.example`(「API 오류를 빠르게 차단」)·알림 문구(`notifications/dispatcher.py`)·화면 라벨(`features/trading/labels.ts`)·`docs/domain/domain-overview.md` 는 이 스위치가 있는 것처럼 적는다.
**영향:** 운영자가 없는 보호를 있다고 믿는다([BL-840] 과 같은 모양).
**권장 접근:** 구현할지 걷어낼지 사용자 결정이 먼저다. 걷어낸다면 `tests/common/test_env_example_contract.py` 가 설정과 `.env.example` 을 대조하므로 같은 PR 에서 함께 지운다.

**상태:** 🔵 ACTIVE — 2026-12-26 등재, 미수리
**트리거 판정:** 도래 — 구현/제거 결정이 먼저다

---

### BL-898

**Title:** 라이브 태스크 import 가드가 부모 패키지 `__init__` 을 따라가지 않아 **거짓 초록**이다
**Category:** Backend / 테스트 가드
**Priority:** P3
**출처:** 2026-12-26 리팩토링 탐색의 부산물(실제 import 로 확인)

**증상:** `apps/api/tests/tasks/test_live_signal_import_blast_radius.py` 의 `_runtime_import_closure` 는 import 문에 적힌 모듈만 따라가고, Python 이 함께 실행하는 부모 패키지의 `__init__.py` 는 세지 않는다. `strategy/pine_v2/__init__.py` 가 `compat`·`virtual_strategy` 를 top-level 로 올리므로, 새 프로세스에서 `src.tasks.live_signal` 을 import 하면 금지 목록의 `event_loop`·`interpreter`·`stdlib` 셋이 모두 적재된다. 테스트는 그대로 초록이다. 같은 파일이 재는 `conditional_entry_planner`·`entry_completeness` 는 부모까지 세도 0건이다.
**영향:** 이 가드가 막으려는 사고 — 인터프리터 편집 중간 상태가 celery 태스크를 **미등록**으로 만드는 것 — 이 지금도 가능하다.
**권장 접근:** 폐포가 부모를 세게 고치면 곧바로 red 다. 원인 쪽(`pine_v2/__init__.py`)은 연구가 소스 해시를 고정한 경로라 [BL-892] 와 같은 조건에 묶인다 — 그 전에 가드를 고친다면 현재 상태를 어떻게 허용할지부터 정한다.

**상태:** 🔵 ACTIVE — 2026-12-26 등재, 미수리
**트리거 판정:** 도래 — 가드 수리는 단독 착수 가능
