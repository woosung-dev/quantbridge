"""진입점을 새 프로세스에서 import 하면 등록된 모든 테이블의 FK 대상도 등록되는가.

FK 대상 테이블이 `SQLModel.metadata` 에 없으면 SQLAlchemy 가 flush 순서를 정하다 죽는다
(`NoReferencedTableError`). conftest 와 alembic env 만 보는 `tests/test_metadata_table_coverage.py`
는 celery worker 가 무엇을 등록하는지 말하지 않는다.

★자식 프로세스에서 잰다. pytest 안에서는 conftest 가 이미 모든 모델을 등록해 항상 초록이다.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

from src.tasks.celery_app import celery_app

_BACKEND_ROOT = Path(__file__).resolve().parents[2]
_MARKER = "QB-FK-TARGETS "

_CHILD_SCRIPT = f"""
import importlib, json, sys
for name in sys.argv[1:]:
    importlib.import_module(name)
from sqlmodel import SQLModel
tables = SQLModel.metadata.tables
targets = {{
    fk.target_fullname.rsplit(".", 1)[0] for table in tables.values() for fk in table.foreign_keys
}}
print({_MARKER!r} + json.dumps([sorted(tables), sorted(targets)]))
"""


@pytest.mark.parametrize(
    "modules",
    [
        pytest.param(tuple(celery_app.conf.include), id="celery-worker"),
        pytest.param(("src.trading.models",), id="trading-models"),
        pytest.param(("src.strategy.pine_v2.exit_order_mapping",), id="exit-order-mapping"),
        pytest.param(("src.trading.services.code_evaluation_service",), id="code-evaluation"),
        pytest.param(("scripts.entry_completeness_report",), id="entry-completeness-cli"),
    ],
)
def test_every_fk_target_is_registered_in_a_fresh_process(modules: tuple[str, ...]) -> None:
    proc = subprocess.run(
        [sys.executable, "-c", _CHILD_SCRIPT, *modules],
        cwd=_BACKEND_ROOT,
        env=os.environ.copy(),
        capture_output=True,
        text=True,
        timeout=180,
    )
    assert proc.returncode == 0, f"{modules} import 실패\n{proc.stderr}"
    (payload,) = [line for line in proc.stdout.splitlines() if line.startswith(_MARKER)]
    tables, targets = json.loads(payload.removeprefix(_MARKER))

    # 빈 집합끼리 비교해 통과하는 길을 막는다.
    assert "trading.orders" in tables
    assert {"users", "strategies", "trading.exchange_accounts"} <= set(targets)
    assert set(targets) <= set(tables), (
        f"미등록 FK 대상: {sorted(set(targets) - set(tables))} — "
        "FK 를 선언하는 models.py 가 대상 모델을 직접 import 해야 한다."
    )
