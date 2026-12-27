// AlertRuleForm — 제출이 검증에서 막히면 오류가 난 손실 한도 입력으로 포커스가 간다.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mutateAsync = vi.fn();
vi.mock("../../hooks", () => ({
  useCreateAlertRule: () => ({ mutateAsync, isPending: false }),
}));

import { AlertRuleForm } from "../alert-rule-form";

// jsdom 은 scrollIntoView 를 구현하지 않는다.
const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockReset();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: scrollIntoView,
  });
});
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

it("손실 한도를 비운 채 저장하면 그 입력으로 포커스가 이동한다", async () => {
  render(<AlertRuleForm sessionId="session-1" activeRuleTypes={[]} />);
  const input = screen.getByRole("textbox", { name: "손실 한도 (%)" });
  expect(input).not.toHaveFocus();

  fireEvent.click(screen.getByRole("button", { name: "알림 규칙 저장" }));

  expect(await screen.findByText("손실 한도를 입력해주세요.")).toBeInTheDocument();
  await waitFor(() => expect(input).toHaveFocus());
  expect(mutateAsync).not.toHaveBeenCalled();
});

it("포커스를 옮기기 전에 손실 한도 입력을 고정 상단바 아래로 띄운다", async () => {
  // 대리 지표다. jsdom 은 레이아웃을 계산하지 않아 실제로 가리는지는 브라우저에서만 잴 수 있다.
  render(<AlertRuleForm sessionId="session-1" activeRuleTypes={[]} />);
  const input = screen.getByRole("textbox", { name: "손실 한도 (%)" });
  expect(input).toHaveClass("scroll-mt-[calc(var(--topbar-h)+48px)]");
  const focus = vi.spyOn(input, "focus");

  fireEvent.click(screen.getByRole("button", { name: "알림 규칙 저장" }));

  await waitFor(() => expect(focus).toHaveBeenCalledWith({ preventScroll: true }));
  expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
  expect(scrollIntoView.mock.contexts[0]).toBe(input);
  expect(scrollIntoView.mock.invocationCallOrder[0]!).toBeLessThan(
    focus.mock.invocationCallOrder[0]!,
  );
});
