// 두 포지션 표가 함께 쓰는 수동 청산 흐름 — 대상·뮤테이션·결과 상태와 확인창.
"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  isAccepted,
  outcomeFromError,
  outcomeFromResponse,
  type CloseOutcome,
} from "../close-outcome";
import { useClosePosition, type ClosePositionVariables } from "../hooks";
import { CloseOutcomePanel } from "./close-outcome-panel";

export function useClosePositionDialog() {
  const [target, setTarget] = useState<ClosePositionVariables | null>(null);
  const closePosition = useClosePosition(target ?? undefined);
  const [outcome, setOutcome] = useState<CloseOutcome | null>(null);

  const handleSubmit = async () => {
    if (!target) return;
    try {
      const next = outcomeFromResponse(await closePosition.mutateAsync());
      // 잔량도 없고 조회도 성공했으면 더 말할 것이 없다. 그때만 조용히 닫는다.
      if (next.kind === "clean") {
        setTarget(null);
        return;
      }
      setOutcome(next);
    } catch (error) {
      // ★`ApiError.message` 는 `API 422 /api/v1/…` 라 사람에게 아무것도 알려주지 않는다.
      //   서버가 `detail` 에 실제 사유를 싣는다(`no_open_position`·`settings_unset` 등).
      //   409 잔량은 문장 말고 주문 목록까지 들고 온다.
      setOutcome(outcomeFromError(error));
    }
  };

  return {
    target,
    request: (next: ClosePositionVariables) => {
      setOutcome(null);
      setTarget(next);
    },
    dialogProps: {
      open: target !== null,
      outcome,
      isPending: closePosition.isPending,
      onSubmit: () => void handleSubmit(),
      onCancel: () => setTarget(null),
      onDismiss: () => {
        setOutcome(null);
        setTarget(null);
      },
    },
  };
}

export function ClosePositionDialog({
  open,
  outcome,
  isPending,
  onSubmit,
  onCancel,
  onDismiss,
  description,
}: ReturnType<typeof useClosePositionDialog>["dialogProps"] & { description: ReactNode }) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onDismiss();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>포지션 청산</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <CloseOutcomePanel outcome={outcome} />
        <DialogFooter className="gap-2">
          {outcome !== null && isAccepted(outcome) ? (
            // 주문은 이미 나갔다. 남은 동작은 「읽었다」뿐이고 재제출은 오답이다.
            <Button variant="outline" onClick={onDismiss}>
              확인
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={onCancel} disabled={isPending}>
                취소
              </Button>
              <Button variant="destructive" onClick={onSubmit} disabled={isPending}>
                청산 실행
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
