"use client";

import { useSharedT } from "@/lib/i18n/shared";
import type { TicketStatus } from "@/types";
import { cn } from "@/lib/utils";

/** Six stages of a repair, from report to payment. */
export const REPAIR_STAGES = ["Reported", "Matched", "Booked", "Done", "Invoiced", "Paid"] as const;

const stageOf: Record<TicketStatus, number> = {
  reported: 1,
  needs_human: 1,
  emergency: 1,
  matched: 2,
  awaiting_owner: 2,
  scheduled: 3,
  done: 4,
  invoiced: 5,
  paid: 6,
};

/**
 * The Hestia capsule track: one pill per stage, filled as the repair moves on.
 * Light grey while in progress, green once paid, ember while a person is needed.
 */
export function RepairProgress({ status, className, labels, progressLabel }: {
  status: TicketStatus;
  className?: string;
  labels?: readonly [string, string, string, string, string, string];
  progressLabel?: (stage: number, total: number, label: string) => string;
}) {
  const { t } = useSharedT();
  const stage = stageOf[status];
  const stageLabels = labels ?? [t("reported"), t("matched"), t("booked"), t("done"), t("invoiced"), t("paid")];
  const label = stageLabels[stage - 1];
  const total = stageLabels.length;
  const complete = status === "paid";
  const blocked = status === "needs_human" || status === "emergency" || status === "awaiting_owner";
  const fill = complete ? "bg-success" : blocked ? "bg-brand" : "bg-foreground/80";

  return (
    <span
      role="img"
      aria-label={progressLabel?.(stage, total, label) ?? t("progress", { step: stage, total, label })}
      className={cn("grid w-full max-w-44 grid-cols-6 gap-1", className)}
    >
      {REPAIR_STAGES.map((label, index) => (
        <span
          key={label}
          aria-hidden="true"
          className={cn(
            "h-1 rounded-full transition-colors duration-500",
            index < stage ? fill : "bg-white/10",
          )}
        />
      ))}
    </span>
  );
}
