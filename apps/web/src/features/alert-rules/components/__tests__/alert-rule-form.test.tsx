// AlertRuleForm — 제출이 검증에서 막히면 오류가 난 손실 한도 입력으로 포커스가 간다.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const mutateAsync = vi.fn();
vi.mock("../../hooks", () => ({
  useCreateAlertRule: () => ({ mutateAsync, isPending: false }),
}));

import { AlertRuleForm } from "../alert-rule-form";

it("손실 한도를 비운 채 저장하면 그 입력으로 포커스가 이동한다", async () => {
  render(<AlertRuleForm sessionId="session-1" activeRuleTypes={[]} />);
  const input = screen.getByRole("textbox", { name: "손실 한도 (%)" });
  expect(input).not.toHaveFocus();

  fireEvent.click(screen.getByRole("button", { name: "알림 규칙 저장" }));

  expect(await screen.findByText("손실 한도를 입력해주세요.")).toBeInTheDocument();
  await waitFor(() => expect(input).toHaveFocus());
  expect(mutateAsync).not.toHaveBeenCalled();
});
