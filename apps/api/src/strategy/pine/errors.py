"""Pine Script 공유 오류 타입."""

from __future__ import annotations


class PineError(Exception):
    """모든 Pine 관련 오류의 기반 클래스."""

    def __init__(
        self,
        message: str,
        *,
        line: int | None = None,
        column: int | None = None,
    ) -> None:
        super().__init__(message)
        self.line = line
        self.column = column
