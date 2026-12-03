# QuantBridge — 시스템 아키텍처

> **목적:** C4 Level 1~2 (System Context + Container) 다이어그램 + 인증/인가 경계.
> **SSOT:** 컴포넌트 코드는 `apps/web/`, `apps/api/`. 인프라는 `docker-compose.yml`, `.github/workflows/ci.yml`.
> 데이터 흐름 시퀀스는 [`data-flow.md`](./data-flow.md), 도메인 경계는 [`domain-overview.md`](../domain/domain-overview.md).
> **인터랙티브 다이어그램(Archify, 2026-09-04 · 흐름 3장 2026-09-05):** 구조 — [`diagrams/system-runtime.html`](./diagrams/system-runtime.html) · [`diagrams/data-model.html`](./diagrams/data-model.html) · [`diagrams/repo-structure.html`](./diagrams/repo-structure.html) / 흐름 — [`diagrams/backtest-roundtrip.html`](./diagrams/backtest-roundtrip.html)(시퀀스) · [`diagrams/ohlcv-pipeline.html`](./diagrams/ohlcv-pipeline.html)(데이터플로) · [`diagrams/backtest-lifecycle.html`](./diagrams/backtest-lifecycle.html)(상태 머신) — 스펙은 같은 이름의 `.archify.json`, 재생성은 `archify deliver`. GitHub 은 HTML 을 렌더하지 않으므로 클론 후 브라우저로 연다.

---

## 1. C4 Level 1 — System Context

```mermaid
flowchart LR
    User[👤 트레이더]
    QB[QuantBridge\nWeb Application]
    Auth[Better Auth\n(Next 앱 내부)]
    TV[TradingView\nPine Script source]
    CCXT_EX[Bybit Demo private API\n+공개 시장 데이터]

    User -->|로그인| Auth
    User -->|전략·백테스트| QB
    QB -->|JWKS 공개키 검증| Auth
    User -.->|Pine 코드 복사| TV
    QB -->|공개 OHLCV 수집·Demo 주문 실행| CCXT_EX
```

### 외부 의존성

| 시스템                          | 역할                                     | 의존 도메인           |
| ------------------------------- | ---------------------------------------- | --------------------- |
| Better Auth (자체 호스팅)       | 사용자 인증 (세션 쿠키 · JWT · JWKS)     | auth                  |
| TradingView                     | Pine Script 코드 원본 (사용자 수동 복사) | strategy (input only) |
| Bybit Demo / 공개 시장 데이터 | Demo 주문·private 계정 조회, OHLCV·funding 수집 | trading, market_data |

---

## 2. C4 Level 2 — Container Diagram

```mermaid
flowchart TB
    subgraph Browser["Browser"]
        FE[Next.js 16\nFrontend\nReact + Tailwind + shadcn/ui]
    end

    subgraph Backend["Backend Container Group"]
        API[FastAPI\nAPI Server\nasync, JWT 검증]
        Worker[Celery Worker\nprefork pool\n백테스트/최적화 실행]
        Beat[Celery Beat\n주기 작업 스케줄러]
    end

    subgraph Data["Data Layer"]
        DB[(PostgreSQL 15\n+ TimescaleDB 확장)]
        Redis[(Redis 7\nCelery 브로커 + 캐시)]
    end

    subgraph External["External"]
        Auth[Better Auth\n/api/auth/*]
        Exch[Bybit Demo private API\n+공개 시장 데이터]
    end

    FE -- HTTPS REST --> API
    FE -. WebSocket .-> API
    FE -- 세션 쿠키 --> Auth
    Auth -- JWKS --> API

    API -- AsyncSession --> DB
    API -- enqueue task --> Redis

    Worker -- consume --> Redis
    Worker -- AsyncSession\n(per-call engine + persistent _WORKER_LOOP) --> DB
    Beat -- schedule --> Redis

    Worker -- Bybit Demo private 호출\n(주문·private WS) --> Exch
    API -- 계정 조회·공개 데이터 호출 --> Exch
```

### 컨테이너 책임

| 컨테이너 | 책임                                                                                                                      | 이미지/런타임                       | 포트 |
| -------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ---- |
| Frontend | Next.js 16 SSR/CSR, Better Auth 서버, React Query, Zustand                                                                | `node:26-alpine`                    | 3000 |
| API      | FastAPI async, JWT 검증, Webhook 수신, 백테스트 dispatch                                                                  | `python:3.14-slim` + `uv`           | 8000 |
| Worker   | Celery prefork, pine_v2 AST 인터프리터 백테스트 실행, OHLCV 수집 (지표도 pine_v2 직접 계산 — vectorbt 는 2026-08-06 제거) | API와 동일 이미지                   | —    |
| Beat     | Celery beat scheduler (stale reclaim, market_data sync)                                                                   | API와 동일 이미지                   | —    |
| DB       | PostgreSQL 15 + TimescaleDB 확장                                                                                          | `timescale/timescaledb:2.14.2-pg15` | 5432 |
| Redis    | Celery 브로커(DB1) + 결과 백엔드(DB2) + 분산 락·rate limit·pub/sub(DB3). 캐시 DB0 은 소비자 0건이라 뺐다(2026-08-15)      | `redis:7-alpine` (noeviction · AOF) | 6379 |

> Frontend 개발 서버는 `pnpm dev`로 직접 실행한다. Worker와 Beat는 compose 서비스로 실행한다.
> ★이 표의 **API 행은 컨테이너가 아니다** — 로컬은 `mise run be`(호스트 uvicorn), 서버는 **호스트 uvicorn systemd 유닛**이고 로컬·서버 compose 어디에도 api 롤이 없다([BL-865] 컨테이너화 대기 · 실제 토폴로지는 §9). Frontend 는 로컬에선 `pnpm dev`, 서버에서만 컨테이너다(`infra/compose/docker-compose.frontend.yml`).

---

## 3. 인증/인가 경계

```mermaid
sequenceDiagram
    actor User
    participant FE as Next.js (Better Auth)
    participant Auth as Better Auth (/api/auth)
    participant API as FastAPI
    participant DB

    User->>FE: 로그인
    FE->>Auth: 인증
    Auth-->>FE: 세션 쿠키 (+ /api/auth/token 으로 JWT)
    FE->>API: GET /strategies\nAuthorization: Bearer <JWT>
    API->>Auth: JWKS 조회 (kid 캐시)
    Auth-->>API: 공개 키 → 서명·exp·iss·aud 검증
    API->>DB: SELECT * FROM strategies WHERE user_id=...
    DB-->>API: rows
    API-->>FE: 200 + payload

    Note over Auth,API: 웹훅 없음 — 사용자 행은 첫 인증 요청에서 생긴다(JIT)
    API->>API: users upsert (auth_subject = JWT sub)
    API->>DB: INSERT INTO users
```

### 인증 규칙

- 모든 보호된 엔드포인트: `Depends(get_current_user)` → JWT 검증 → user 컨텍스트 주입
- TradingView webhook: HMAC 서명 + timestamp 검증 (replay 방지)
- 인가: Service 레이어가 `user_id` 인자로 행 소유자 일치 검증
- CORS(`main.py`, 2026-09-06): 허용 origin 은 **`FRONTEND_URL` 하나** · 메서드 6종·요청 헤더 3종(`Authorization`·`Content-Type`·`Idempotency-Key`) **명시** · `expose_headers` 로 `X-RateLimit-*`·`Retry-After`·`X-Idempotency-Replayed` 를 브라우저에 노출 · preflight 캐시 600s. 같은 `FRONTEND_URL` 이 WS `Origin` 검사(`realtime/router.py`)에도 쓰인다. 회귀 = `tests/test_main_cors.py`

### 인가 경계

| 위치       | 책임                                            |
| ---------- | ----------------------------------------------- |
| Router     | JWT 검증 (Depends) + user_id 추출               |
| Service    | 행 소유자 검증 (`user_id` 일치) + 비즈니스 가드 |
| Repository | 권한 무관, DB 접근만                            |

---

## 4. 비동기 작업 흐름 (백테스트 예시)

```mermaid
flowchart LR
    Client[Client]
    Router[backtest/router]
    Service[BacktestService]
    Disp[TaskDispatcher]
    Redis[(Redis Queue)]
    Worker[Celery Worker]
    Engine[pine_v2 event-loop 엔진]
    Repo[BacktestRepository]
    DB[(PostgreSQL)]

    Client -->|POST /backtests| Router
    Router --> Service
    Service -->|create QUEUED| Repo
    Repo --> DB
    Service --> Disp
    Disp -->|enqueue| Redis
    Service -->|202 + backtest_id| Client

    Worker -->|consume| Redis
    Worker -->|guard #1| Repo
    Worker -->|RUNNING| Repo
    Worker --> Engine
    Engine -->|metrics + trades| Worker
    Worker -->|guard #3| Repo
    Worker -->|COMPLETED + insert trades\n단일 트랜잭션| Repo
    Repo --> DB

    Client -->|GET /backtests/:id/progress\n(polling)| Router
```

### 디스패처 추상화

`TaskDispatcher` Protocol (`apps/api/src/common/task_dispatcher.py`):

- `CeleryDispatcher` — 프로덕션
- `NoopDispatcher` — 테스트 (큐 없이 즉시 실행 안 함)
- `FakeDispatcher` — 단위 테스트용 spy

Sprint 5+ Optimizer / Stress Test도 동일 dispatcher 재사용.

---

## 5. 에러 전파 경로

```mermaid
flowchart TB
    Domain[Domain Logic\n예외 발생]
    DomainExc[AppException 서브클래스\n+ code 보유]
    Service[Service\n번역 / propagate]
    Router[Router]
    Handler[Global Exception Handler\n@app.exception_handler]
    Client[Client\nJSON: status + code + message]

    Domain --> DomainExc
    DomainExc --> Service
    Service -->|propagate or wrap| Router
    Router -->|raise| Handler
    Handler -->|HTTP status + structured JSON| Client
```

### 에러 코드 구조 (Sprint 3 §4.4)

```json
{
  "code": "strategy.has_backtests",
  "message": "Strategy has dependent backtests; archive instead.",
  "details": {}
}
```

| 도메인 코드 prefix | 예시                                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------- |
| `auth.*`           | `auth.invalid_token`, `auth.unauthenticated`                                                        |
| `strategy.*`       | `strategy.not_found`, `strategy.has_backtests`, `strategy.unsupported_pine`                         |
| `backtest.*`       | `backtest.not_found`, `backtest.invalid_state_transition`, `backtest.cancellation_already_terminal` |
| `market_data.*`    | (Sprint 5 도입)                                                                                     |

### IntegrityError 번역 (Sprint 4 D5)

- asyncpg `ForeignKeyViolationError` → `isinstance(exc.orig, _AsyncpgFKViolation)` 매칭
- SQLAlchemy 래핑 고려 (`exc.orig` + `exc.orig.__cause__` 양쪽 체크)
- 도메인 예외로 변환 (예: `StrategyHasBacktests`)
- 그 외 IntegrityError는 propagate

---

## 5.5 Provider Lifecycle (Sprint 5 M3 ✅)

`OHLCVProvider` 추상 인터페이스는 두 가지 구현체와 두 가지 lifecycle 패턴을 갖는다.

| Provider            | 사용처                            | Lifecycle                                    | 의존성                                     |
| ------------------- | --------------------------------- | -------------------------------------------- | ------------------------------------------ |
| `FixtureProvider`   | dev/test 기본, CI                 | stateless (instance per request)             | CSV (`apps/api/data/fixtures/ohlcv/*.csv`) |
| `TimescaleProvider` | 운영 (`OHLCV_PROVIDER=timescale`) | per-request, but `CCXTProvider` is singleton | DB cache + CCXTProvider                    |

### CCXTProvider singleton 패턴

CCXT exchange 객체는 내부 connection pool/rate limiter를 보유 — request마다 생성하면 누수 + rate limit 무력화. **단일 인스턴스를 lifecycle 동안 공유**하고 close()로 정리.

```mermaid
graph TB
    subgraph HTTP["HTTP (FastAPI process)"]
        Lifespan["lifespan() startup<br/>app.state.ccxt_provider = CCXTProvider(exchange)"]
        ReqA["request A → get_ohlcv_provider()"]
        ReqB["request B → get_ohlcv_provider()"]
        ReqA --> Singleton["app.state.ccxt_provider"]
        ReqB --> Singleton
        Lifespan -.shutdown.-> CloseHTTP["await ccxt_provider.close()"]
    end

    subgraph Worker["Celery Worker (prefork child process)"]
        TaskFire["task fire → get_ccxt_provider_for_worker()"]
        Lazy["_ccxt_provider is None?<br/>→ CCXTProvider(exchange) 첫 호출 시 생성"]
        SingletonW["module-level _ccxt_provider"]
        Reuse["다음 task → 이미 생성된 singleton 재사용"]
        WorkerShutdown["worker_shutdown signal<br/>→ asyncio.run(close())"]
        TaskFire --> Lazy
        Lazy --> SingletonW
        Reuse --> SingletonW
        SingletonW -.shutdown.-> WorkerShutdown
    end

    style Singleton fill:#9333ea,color:#fff
    style SingletonW fill:#9333ea,color:#fff
```

### Prefork 안전성 (D3 교훈 + Sprint 18 BL-080 보강)

- `_ccxt_provider`는 **모듈 import 시점에 생성하지 않음** (worker 자식 프로세스 fork 전).
- 첫 `get_ccxt_provider_for_worker()` 호출 시점(= task 실행 시점, fork 후)에 lazy init.
- ccxt async loop는 fork된 자식 프로세스 컨텍스트에서 새로 만들어짐 → 부모 process 상태 오염 없음.
- worker pool 정책: **prefork 고정**. gevent/eventlet은 ccxt async + asyncpg와 비호환.
- **Sprint 18 BL-080 — 영속 `_WORKER_LOOP`**: worker child fork 후 `worker_process_init` signal 에서 `init_worker_loop()` 가 1회 `asyncio.new_event_loop()` 생성하여 child lifetime 동안 모든 task 가 동일 loop 사용. `_ccxt_provider` 의 ccxt async client / `_pool` (Redis lock) / `_SEND_SEMAPHORE` 등 module-level async object 가 같은 loop 에 bind 되어 stale loop reference 차단. 상세 §7.5.

### Test 격리

`tests/conftest.py`의 `_force_fixture_provider` autouse fixture가 모든 테스트에서 `settings.ohlcv_provider = "fixture"`를 강제 — 의도치 않은 외부 CCXT 호출 차단.

---

## 6. 트랜잭션 경계

| 경계                                                   | 위치                      | 패턴                                                                      |
| ------------------------------------------------------ | ------------------------- | ------------------------------------------------------------------------- |
| 단일 도메인                                            | Service 한 메서드 내      | `repo.<ops>` 후 `repo.commit()` 한 번                                     |
| 크로스 도메인 (예: Strategy delete with backtest 조회) | Service 동일 session 주입 | `dependencies.py`에서 같은 session으로 두 repo 조립                       |
| 백테스트 완료 + trades insert                          | Worker `_execute()`       | `complete()` + `insert_trades_bulk()` 단일 트랜잭션 (atomicity 주석 명시) |

---

## 7. 캐싱 전략 (현재/계획)

| 대상             | 위치                                            | TTL                       | 상태                               |
| ---------------- | ----------------------------------------------- | ------------------------- | ---------------------------------- |
| Better Auth JWKS | API 메모리 (PyJWKClient, kid 별)                | lifespan 3600s            | ✅                                 |
| OHLCV bars       | TimescaleDB `ts.ohlcv` hypertable (DB-as-cache) | TTL 없음 (immutable past) | ✅ Sprint 5 M3 (TimescaleProvider) |
| 백테스트 결과    | DB only (캐시 없음)                             | —                         | ✅                                 |
| 전략 list        | DB only                                         | —                         | ✅                                 |
| 실시간 가격      | Zustand (FE)                                    | 세션                      | ⏳ Sprint 7+ WebSocket             |

---

### 프런트엔드 구독·파생 계산 경계

- 신원만 필요한 앱 셸은 `getServerSession`(랜딩은 세션을 조회하지 않는다 — `/ → /strategies` 는 `proxy.ts` 가 맡고 `/` 는 정적 프리렌더된다), FastAPI prefetch는 `getServerAuth`를 사용한다.
  요청 단위 세션 캐시는 공유하고 prefetch의 세션 확인·JWT 발급은 병렬로 시작한다.
- 공용 `TradingChart`는 마지막으로 적용한 데이터·옵션·마커 참조를 시리즈별로 비교한다.
  비교 오버레이만 바뀌면 다른 시리즈의 변환·`setData`를 반복하지 않는다. 옵션·마커 변경은
  시간축을 다시 맞추지 않으며, 테마·높이 변경 시 인스턴스 재생성 계약은 유지한다.
- Monaco 옵션은 읽기 전용 상태가 바뀔 때만 다시 전달한다. 범용 debounce는 공유 훅이 소유한다.
- 선택형 AI 초안·온보딩 후속 단계·주문 상세는 사용 시점에 로드한다. AI 초안은 처음 연 뒤
  마운트를 유지해 입력 상태를 보존한다. 코드 전략의 목록·계정 조회는 병렬로 시작한다.
- 평가 산식과 측정 조건은 [FE 성능 평가](../development/frontend-performance.md)를 따른다.
- 전략 편집의 원문 구독은 `EditorSourceSection`과 `DiagnosticsStrip`이 소유한다.
  `EditorView`는 전략 ID·변경 여부만 구독하고, 저장 시 `useEditStore.getState()`로 최신 원문을 읽는다.
  소스 영역은 `memo`로 부모의 저장·삭제 상태 변경과 분리한다.
- 리포트의 매수 후 보유 곡선은 원본 `buy_and_hold_curve` 참조가 바뀔 때만 변환한다.
  거래 목록 로딩 상태가 바뀌어도 차트에 같은 배열을 전달한다.
- Recharts 래퍼 5종은 `hooks/use-chart-width.ts`의 callback ref로 실제 DOM 연결 시 너비를 측정한다.
  너비가 0이면 `ResizeObserver`로 최초 양수 너비를 기다리고, 준비·분리 시 관찰자를 해제한다.
  데이터가 늦게 도착해 DOM이 생기는 경우에도 측정하며, 기존 `next/dynamic` 청크 진입점은 유지한다.
- 옵티마이저 파라미터 안정성은 파라미터별 `Map`으로 값별 합계·유효 건수를 모은 뒤 축을 정렬한다.
  셀 N개·파라미터 P개·고유 값 V개에서 집계는 O(P×N), 정렬은 O(P×V log V)다.
  축퇴 셀의 축 보존·유효 셀만 평균·동률이면 작은 값 우선이라는 출력 계약을 유지한다.

- 위저드 초안은 `useDraftSnapshot` 구독자 전체가 `storage` 리스너 하나를 공유한다.
  첫 구독 때 연결하고 마지막 구독 해제 때 제거하며, 같은 창의 저장·삭제와 다른 탭의 변경은
  동일한 알림 경로로 전달한다. 계정별 키·TTL·저장소 접근 실패 시 null 반환은 유지한다.
- 거래 요약은 한 번 순회해 청산 승패·유한 수익률 합계/극값·보유 시간을 모은다.
  미청산 분리와 손익분기 패배 분류를 유지하며, 중앙값은 새로 모은 보유 시간 배열만 정렬한다.
  옵티마이저 그리드·베이지안·유전 차트도 극값을 반복 계산해 대량 배열의 함수 인자 수 제한을 피한다.

---

## 7.5 Celery prefork-safe 패턴 (Sprint 18 BL-080 ✅)

> 상세 회고: `docs/dev-log/2026-05-02-sprint18-bl080-architectural.md`. 표준 reference: [`apps/api/src/tasks/_worker_loop.py`](../../apps/api/src/tasks/_worker_loop.py) + `apps/api/src/tasks/celery_app.py:_init_worker_state_after_fork`. 위반 audit: `tests/tasks/test_no_module_level_loop_bound_state.py` (Sprint 19 BL-084).

### 문제 본질

Celery prefork worker 의 매 task 가 `asyncio.run()` 으로 새 event loop 를 만들면, asyncpg connection 의 `BaseProtocol._on_waiter_completed` callback 이 _생성 당시 loop_ 에 capture 되어 stale binding 형성. `engine.dispose()` 후에도 internal transport waiter 가 GC 안 됨 → 2nd task 의 새 loop 에서 동일 connection (또는 새 connection 의 internal cache) 사용 시 `RuntimeError("Future ... attached to a different loop")` 또는 `InterfaceError("another operation is in progress")`.

라이브 evidence: Sprint 17 의 `scan_stuck_orders` 즉시 3회 = 1/3 success. 같은 ForkPoolWorker child 의 2nd+ task fail.

### 해결책 (Option C — Persistent worker loop)

worker child fork 직후 1회 `asyncio.new_event_loop()` 영속 loop 보유. 모든 task entry point 가 `asyncio.run()` 대신 `_WORKER_LOOP.run_until_complete(coro)` 사용 → asyncpg/SQLAlchemy 의 모든 async state 가 같은 loop 에 bind.

라이브 evidence: Sprint 18 후 mixed 30 tasks (scan + reconcile + reclaim x10 cycles) → 30/30 succeeded by single ForkPoolWorker-2 / 0 raised.

### Lifecycle hook (codex G.0 P1 #4)

```mermaid
sequenceDiagram
    participant M as Master process
    participant C as Worker child (prefork)
    participant L as _WORKER_LOOP
    participant T as Task (scan/reconcile/...)

    M->>C: fork()
    Note over C: worker_process_init signal
    C->>L: init_worker_loop() — asyncio.new_event_loop()
    C->>C: reset_redis_lock_pool()
    Note over C,L: child READY (loop persistent)

    loop 매 task (250 까지)
        Redis-->>C: task delivered
        C->>L: run_in_worker_loop(coro)
        L->>T: run_until_complete(coro)
        T->>L: 결과
        L-->>C: 반환
    end

    Note over C: worker_max_tasks_per_child=250 도달
    Note over C: worker_process_shutdown signal
    C->>L: shutdown_worker_loop() — pending cancel + asyncgens drain + close
    C->>M: child 종료, master 새 child fork
```

- `worker_process_init` (prefork child fork 후 1회) → `init_worker_loop()` + `reset_redis_lock_pool()` (parent fork 의 stale FD 폐기).
- `worker_process_shutdown` (prefork child shutdown) → `shutdown_worker_loop()`. Cleanup 순서: pending task cancel → `loop.shutdown_asyncgens()` → `loop.shutdown_default_executor()` → `loop.close()` (codex G.2 P2 #3).
- `worker_shutdown` 은 master process / solo pool 만 시그널 — `_WORKER_LOOP.is_running()` 검사 후 cleanup skip (codex G.2 P1 #1: solo ws-stream task in-flight race 회피).

### 의무 규약

1. **모든 prefork child task entry point** 는 `run_in_worker_loop(coro)` 사용. `asyncio.run()` 직접 호출 금지.
2. **예외 (master process 만)**: `celery_app.py:_on_worker_ready` (Celery `@worker_ready.connect` 는 master process 1회 발화) — `asyncio.run()` 그대로 유지 (codex G.0 P1 #5).
3. `run_in_worker_loop()` 는 nested running loop (pytest-asyncio / celery_eager) 안에서 호출 시 `RuntimeError` raise + `coro.close()`. silent fallback 금지 (codex G.0 P1 #6 + G.2 P3 #1).
4. **per-task `create_worker_engine_and_sm()` + finally `engine.dispose()` 규칙 보존** (Sprint 17 패턴) — connection pool stale connection 누수 방어.
5. **Module-level async state (`asyncio.Semaphore/Lock/Event/Queue`) 추가 금지** — AST audit gate (`tests/tasks/test_no_module_level_loop_bound_state.py`) 가 차단. 신규 추가 시 `_ALLOWLIST` 갱신 + PR 리뷰 의무 (Sprint 19 BL-084).
6. `worker_max_tasks_per_child=250` (Sprint 18 보수). RSS slope 측정([BL-828] — `docker stats` 24h 표본) 후 `=1000` 검토.

### 영향받은 task entry point (9개)

`asyncio.run(coro)` → `run_in_worker_loop(coro)`:

- `orphan_scanner.py:scan_stuck_orders_task`
- `trading.py:execute_order_task`, `:fetch_order_status_task`
- `websocket_task.py:run_bybit_private_stream`, `:reconcile_ws_streams`
- `backtest.py:run_backtest_task`, `:reclaim_stale_running_task`
- `funding.py:fetch_funding_rates_task`
- `dogfood_report.py:dogfood_daily_report_task`
- `stress_test_tasks.py:run_stress_test_task`

---

## 8. Observability (Sprint 10/12 도입 ✅)

> 구현 메트릭의 정본은 [`apps/api/src/common/metrics.py`](../../apps/api/src/common/metrics.py)다. 외부 수집·운영 알림의 배포 결정은 [`PRD.md`](../PRD.md) §0 **결정 ⑵**(Beta 외부 공개 안 연다)가 정본이다.

| 영역     | 현재 상태                                                             | 도입 sprint           |
| -------- | --------------------------------------------------------------------- | --------------------- |
| 로그     | stdlib `logging` + structured `extra={...}` 점진 도입                 | Sprint 9+             |
| 메트릭   | Prometheus `prometheus_client` (`/metrics`, Celery multiprocess 지원) | Sprint 9 Phase D 이후 |
| 알림     | Slack webhook (best-effort, BoundedSemaphore(8) + 15s timeout)        | Sprint 12 Phase A     |
| 트레이싱 | 미적용 — H2 후반 OpenTelemetry 검토                                   | TODO                  |
| 대시보드 | 외부 수집·대시보드 배포는 미결정                                      | PRD §0 결정 ⑵         |

### 메트릭 카탈로그

**Backtest / Trading (Sprint 9~10):**

- `qb_backtest_duration_seconds` Histogram
- `qb_order_rejected_total{exchange, reason}` Counter
- `qb_kill_switch_triggered_total{trigger_type}` Counter
- `qb_active_orders` Gauge
- `qb_ccxt_request_duration_seconds{exchange, endpoint}` Histogram
- `qb_ccxt_request_errors_total{exchange, endpoint, error_class}` Counter — 4×10×34 ≈ 1,360 series (10k 한도 내, error_class allowlist 33 + "Other")
- `qb_rate_limit_throttled_total{scope, endpoint}` Counter
- `qb_redlock_acquire_total{outcome}` Counter
- `qb_redis_lock_pool_healthy` Gauge

**WebSocket (Sprint 12 Phase C):**

- `qb_ws_orphan_event_total` Counter — 도착 축
- `qb_ws_orphan_discarded_total{reason}` Counter — 폐기 축. `reason` 은
  `terminal_event_lost`(머니-패스 손실 — reconciler 가 회수 대상) / `non_terminal_ignored`(무해).
  ★종전 `qb_ws_orphan_buffer_size` Gauge 는 [BL-448](../backlog.md) 에서 **삭제**했다 —
  5초 재생 버퍼를 읽는 프로덕션 경로가 없어(`replay_orphan` 호출자 0) 버퍼째 걷어냈다.
- `qb_ws_reconcile_unknown_total` Counter
- `qb_ws_reconcile_skipped_total` Counter
- `qb_ws_duplicate_enqueue_total` Counter
- `qb_ws_reconnect_total` Counter
- `qb_ws_subscribe_rejected_total` Counter

**Alert (Sprint 19 BL-081):**

- `qb_pending_alerts` Gauge — In-flight fire-and-forget alert tasks. Sprint 18 영속 `_WORKER_LOOP` 채택 후 alert task 가 cross-task 경계 살아남을 수 있어 unbounded 누적 risk 방어. **per-process** (Prometheus default registry 는 process-local) — 다중 worker 시 각 worker 별 in-flight count. >50 임계 시 Slack/Grafana alert 권장 (Sprint 20+ BL-089).

### 카디널리티 가드

- 민감 정보 label 금지 (user_id, strategy_id, account_id, api_key)
- exchange / trigger_type / reason / outcome 은 모두 enum 으로 카디널리티 한도 명시
- prometheus_client 는 fork-safe → Celery prefork 워커가 동일 counter 참조

### 알림 정책

- KillSwitch event save 직후 Slack alert task 발송 (best-effort, alert 실패가 KillSwitch 로직 차단 안 함)
- module-level `_PENDING_ALERTS` set 으로 task strong reference 보존
- per-call httpx client + tenacity 503 retry

---

## 9. 배포 토폴로지 (계획)

> 프로덕션 토폴로지 선택과 배포 trigger는 [`PRD.md`](../PRD.md) §0 **결정 3건**이 정본이다.

~~현재: `docker compose up -d` (dev only). 프로덕션 배포 옵션 미정.~~ → **2026-09-04 정정.** 실제 토폴로지는 오라클 A1(aarch64) 한 대다 — Cloudflare Tunnel(`cloudflared`, host 네트워크) + Access OTP 뒤에 FE 컨테이너(standalone, 루프백 3200)와 **호스트 systemd `quantbridge-api.service` 의 uvicorn**(루프백 8100)이 있고, Celery 워커 3 + beat 스케줄러 1 + db + redis 는 compose 2층(`docker-compose.yml` + `.server.yml`)이고 코드는 GHCR 이미지(`sha-<7>`) 안이다 — ~~소크 3층 · `.soak/src` mount~~ 는 2026-09-10 [ADR-043] 로 종료됐다. 배포 = `tools/scripts/deploy.sh`. 절차 정본 = [`../operations/frontend-deploy.md`](../operations/frontend-deploy.md) · [`../operations/backend-deploy.md`](../operations/backend-deploy.md). 실자금·외부 공개는 제품 범위 밖이다([`PRD.md`](../PRD.md) §0).

---

## 변경 이력

- **2026-04-16** — 초안 작성 (Sprint 5 Stage A)
- **2026-09-04** — 컨테이너 표 3셀 정정(python 3.12 · timescaledb 2.14.2 · Redis DB 분할) · §9 배포 토폴로지를 실측으로 교체 · Archify 인터랙티브 다이어그램 3장(`diagrams/`) 연결
