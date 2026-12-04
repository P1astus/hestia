"use client";

import { useSharedT } from "@/lib/i18n/shared";
import type { Invoice } from "@/types";
import { Badge } from "@/components/ui/badge";

export function InvoicePill({ invoice, label }: { invoice: Pick<Invoice, "status">; label?: string }) {
  const { t } = useSharedT();
  const base = "h-auto rounded-md px-2 py-0.5 font-normal leading-tight";
  const paid = invoice.status === "paid";
  const tone = paid
    ? "bg-success/12 text-success"
    : "bg-muted text-muted-foreground";

  return (
    <Badge variant="secondary" className={`${base} ${tone}`}>
      {label ?? t(paid ? "paid" : "notPaid")}
    </Badge>
  );
}
