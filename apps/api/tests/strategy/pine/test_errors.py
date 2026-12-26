"""PineError 테스트."""

from __future__ import annotations

from src.strategy.pine.errors import PineError


def test_pine_error_base() -> None:
    """PineError는 Exception의 서브클래스여야 한다."""
    err = PineError("base error")
    assert isinstance(err, Exception)
    assert str(err) == "base error"


def test_pine_error_line_column() -> None:
    """PineError는 line과 column 속성을 가진다."""
    err = PineError("msg", line=3, column=7)
    assert err.line == 3
    assert err.column == 7


def test_pine_error_defaults_none() -> None:
    """line과 column의 기본값은 None이어야 한다."""
    err = PineError("msg")
    assert err.line is None
    assert err.column is None
