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
  reported: { label: "Reported", tone: "grey" },
  needs_human: { label: "Needs a person", tone: "orange" },
  emergency: { label: "Emergency", tone: "red" },
  matched: { label: "Matched", tone: "grey" },
  awaiting_owner: { label: "Waiting for owner", tone: "orange" },
  scheduled: { label: "Scheduled", tone: "blue" },
  done: { label: "Done", tone: "green" },
  invoiced: { label: "Invoiced", tone: "grey" },
  paid: { label: "Paid", tone: "green" },
} satisfies Record<TicketStatus, { label: string; tone: keyof typeof tones }>;

export function StatusPill({ status }: { status: TicketStatus }) {
  const { label, tone } = statuses[status];

  return (
    <Badge variant="secondary" className={`h-auto gap-1.5 rounded-md px-2 py-0.5 font-normal leading-tight ${tones[tone]}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label}
    </Badge>
  );
}
