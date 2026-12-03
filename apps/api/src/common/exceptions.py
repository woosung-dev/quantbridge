"""도메인 공통 예외 계층 — `AppException` 베이스 + NotFound/PermissionDenied/Validation/
UnsupportedPineScript 하위 클래스.
"""

from fastapi import status


class AppException(Exception):
    """베이스 도메인 예외. 하위 클래스에서 status_code/code/detail 지정.

    `code`는 머신 판독용 에러 코드 (spec §4.4). 설정 시 HTTP 응답 body가
    `{"detail": {"code": "<code>", "detail": "<message>"}}` 형태로 직렬화되어
    Frontend가 분기 처리 가능. 미설정 시 기존 `{"detail": "<message>"}` 형태 유지.
    """

    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    code: str | None = None
    detail: str = "Internal server error"

    def __init__(self, detail: str | None = None) -> None:
        if detail is not None:
            self.detail = detail
        super().__init__(self.detail)

    def extra_detail(self) -> dict[str, object]:
        """`code` 가 설정된 응답의 `detail` 객체에 `code`·`detail` 뒤로 덧붙일 필드.

        기본은 없음. 구조화 필드를 응답에 싣는 하위 클래스가 override 한다
        (예: `StrategyNotRunnable.unsupported_builtins`).
        """
        return {}


class NotFoundError(AppException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Resource not found"


class PermissionDeniedError(AppException):
    status_code = status.HTTP_403_FORBIDDEN
    detail = "Permission denied"


class ValidationError(AppException):
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    detail = "Validation failed"


class UnsupportedPineScriptError(AppException):
    """ADR-003 결정 2: Pine 스크립트에 미지원 함수가 있으면 부분 실행하지 않고 전체 Unsupported."""

    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    detail = "Pine script contains unsupported features"
