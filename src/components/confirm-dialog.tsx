"use client";

import * as AlertDialog from "@radix-ui/react-alert-dialog";
import type { ReactNode } from "react";

interface Props {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm(): void;
  /** The side panel the action belongs to; the dialog sits over it so the map stays visible. */
  side: "left" | "right";
}

const PLACEMENT = {
  left: { overlay: "left-0", content: "left-2" },
  right: { overlay: "right-0", content: "right-2" },
} as const;

/** Destructive-action confirmation. AlertDialog focuses Cancel first, so Enter does not delete. */
export function ConfirmDialog({ trigger, title, description, confirmLabel, onConfirm, side }: Props) {
  const place = PLACEMENT[side];
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
                <AlertDialog.Overlay className={`fixed inset-y-0 z-40 w-80 bg-black/30 ${place.overlay}`} />
        <AlertDialog.Content className={`fixed top-16 z-50 w-76 rounded-lg bg-white p-4 shadow-xl focus:outline-none ${place.content}`}>
          <AlertDialog.Title className="text-base font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-gray-600">
            {description}
          </AlertDialog.Description>
          <div className="mt-5 flex justify-end gap-2">
            <AlertDialog.Cancel className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none">
              Cancel
            </AlertDialog.Cancel>
            <AlertDialog.Action
              onClick={onConfirm}
              className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {confirmLabel}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
