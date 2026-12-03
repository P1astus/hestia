import type { Invoice } from "@/types";
import { Badge } from "@/components/ui/badge";

export function InvoicePill({ invoice, label }: { invoice: Pick<Invoice, "status">; label?: string }) {
  const base = "h-auto rounded-md px-2 py-0.5 font-normal leading-tight";
  const paid = invoice.status === "paid";
  const tone = paid
    ? "bg-success/12 text-success"
    : "bg-muted text-muted-foreground";

  return (
    <Badge variant="secondary" className={`${base} ${tone}`}>
      {label ?? (paid ? "Paid" : "Not paid")}
    </Badge>
  );
}
