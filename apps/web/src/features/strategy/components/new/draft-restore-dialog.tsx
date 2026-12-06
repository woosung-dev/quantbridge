"use client";

// 새 전략 만들기 — 이전 세션 초안 복원 Dialog. 순수 표현이다.
// 열림 조건(shouldPromptRestore && !restorePromptHidden)은 NewStrategyWizard 가 계산한다.

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/format";

interface DraftRestoreDialogProps {
  open: boolean;
  /** 초안이 없으면 undefined — 설명이 빈 채로 남는다(기존 동작). */
  savedAt: number | undefined;
  onHide: () => void;
  onDiscard: () => void;
  onRestore: () => void;
}

export function DraftRestoreDialog({
  open,
  savedAt,
  onHide,
  onDiscard,
  onRestore,
}: DraftRestoreDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        // 창을 닫는 동작은 기존 초안을 버리거나 새 입력을 시작한 결정이 아니다.
        if (!nextOpen) onHide();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>이어서 작성하시겠어요?</DialogTitle>
          <DialogDescription>
            {savedAt !== undefined && `${formatDateTime(savedAt)}에 작성 중이던 초안이 있습니다.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <button className="btn btn-ghost" type="button" onClick={onDiscard}>
            새로 시작
          </button>
          <button className="btn btn-primary" type="button" onClick={onRestore}>
            이어서 작성
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
