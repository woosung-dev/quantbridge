import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const useExchangeAccountsMock = vi.fn();

vi.mock("../../hooks", () => ({
  useDeleteExchangeAccount: () => ({ mutate: vi.fn(), isPending: false }),
  useExchangeAccounts: () => useExchangeAccountsMock(),
}));
vi.mock("../register-exchange-account-dialog", () => ({
  RegisterExchangeAccountDialog: () => <button type="button">계정 추가</button>,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import { ExchangeAccountsPanel } from "../exchange-accounts-panel";

describe("ExchangeAccountsPanel", () => {
  it("legacy 계정은 보존해 표시하되 운영 차단과 삭제 전용 상태를 알린다", () => {
    useExchangeAccountsMock.mockReturnValue({
      data: [
        {
          id: "bybit-demo",
          exchange: "bybit",
          mode: "demo",
          label: "운영 계정",
          api_key_masked: "****",
          exchange_uid: null,
          read_only: null,
          created_at: "2026-08-30T00:00:00Z",
        },
        {
          id: "legacy-live",
          exchange: "bybit",
          mode: "live",
          label: "기존 라이브",
          api_key_masked: "****",
          exchange_uid: null,
          read_only: null,
          created_at: "2026-08-30T00:00:00Z",
        },
      ],
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    });

    render(<ExchangeAccountsPanel />);

    expect(screen.getByText("운영 차단")).toBeInTheDocument();
    expect(screen.getByText("기존 계정은 보존되며 삭제만 할 수 있습니다.")).toBeInTheDocument();
    // 확인 단계 없이 지워지는 버튼이라 이름이 어느 계정인지 말해야 한다.
    expect(screen.getByRole("button", { name: "운영 계정 계정 삭제" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "기존 라이브 계정 삭제" })).toBeInTheDocument();
  });

  it("라벨이 없는 계정의 삭제 버튼은 가려진 API 키로 계정을 구분한다", () => {
    const account = {
      exchange: "bybit",
      mode: "demo",
      label: null,
      exchange_uid: null,
      read_only: null,
      created_at: "2026-08-30T00:00:00Z",
    };
    useExchangeAccountsMock.mockReturnValue({
      data: [
        { ...account, id: "a", api_key_masked: "AAAA****1111" },
        { ...account, id: "b", api_key_masked: "BBBB****2222" },
      ],
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    });

    render(<ExchangeAccountsPanel />);

    expect(screen.getByRole("button", { name: "AAAA****1111 계정 삭제" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "BBBB****2222 계정 삭제" })).toBeInTheDocument();
  });
});
