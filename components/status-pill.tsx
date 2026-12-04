"use client";

import { useSharedT } from "@/lib/i18n/shared";
import type { TicketStatus } from "@/types";
import { Badge } from "@/components/ui/badge";

const tones = {
  grey: "bg-[#232325] text-muted-foreground",
  blue: "bg-[#232325] text-foreground",
  green: "bg-success/12 text-success",
  orange: "bg-brand/14 text-brand-text",
  red: "bg-destructive/14 text-[#ff7a7e]",
};

const statuses = {
  reported: "grey",
  needs_human: "orange",
  emergency: "red",
  matched: "grey",
  awaiting_owner: "orange",
  scheduled: "blue",
  done: "green",
  invoiced: "grey",
  paid: "green",
} satisfies Record<TicketStatus, keyof typeof tones>;

export function StatusPill({ status }: { status: TicketStatus }) {
  const { t } = useSharedT();
  const tone = statuses[status];

  return (
    <Badge variant="secondary" className={`h-auto gap-1.5 rounded-md px-2 py-0.5 font-normal leading-tight ${tones[tone]}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {t(status)}
    </Badge>
  );
}
