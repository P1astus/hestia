"use client";

import { Check, ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { setCostType } from "@/lib/api-client";
import { COST_TYPE_LABEL } from "@/lib/cost-type";
import { refreshAll } from "@/lib/hooks";
import { adminErrorMessage, useAdminT } from "@/lib/i18n/admin";
import type { CostType, Ticket } from "@/types";

const costTypes = Object.keys(COST_TYPE_LABEL) as CostType[];

export function CostTypeChip({ costType }: { costType: CostType | undefined }) {
  const { t } = useAdminT();
  const type = costType ?? "running";
  const tone = type === "warranty" ? "bg-brand/14 text-brand-text" : "bg-[#232325] text-muted-foreground";
  return (
    <Badge variant="secondary" className={`h-auto gap-1.5 rounded-md px-2 py-0.5 font-normal leading-tight ${tone}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {t(`cost_${type}`)}
    </Badge>
  );
}

export function CostTypeControl({ ticket, developer }: {
  ticket: Ticket;
  developer?: string | null;
}) {
  const { t, locale } = useAdminT();
  const [pending, setPending] = useState(false);
  const hintId = useId();
  const costType = ticket.cost_type ?? "running";
  const issued = Boolean(ticket.invoice_id);
  const note = costType === "running" ? null : t(`costNote_${costType}`);

  async function change(type: CostType) {
    if (pending || issued || type === costType) return;
    setPending(true);
    try {
      await setCostType(ticket.id, type, "admin");
      await refreshAll();
      toast.success(t("costTypeUpdated"));
    } catch (error) {
      toast.error(adminErrorMessage(error, locale, t("costTypeError")));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2 px-4 py-3" aria-busy={pending}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{t("costType")}</p>
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild disabled={issued}>
            <Button type="button" variant="outline" size="sm" aria-label={t("changeCostType")}
              aria-describedby={issued ? hintId : undefined}>
              {t("change")} <ChevronDown aria-hidden="true" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={4} collisionPadding={8}
              className="z-60 min-w-36 rounded-lg border bg-popover p-1 text-sm text-popover-foreground">
              <DropdownMenu.RadioGroup value={costType}>
                {costTypes.map((type) => (
                  <DropdownMenu.RadioItem key={type} value={type} disabled={pending}
                    onSelect={() => void change(type)}
                    className="relative flex min-h-9 cursor-pointer items-center rounded-md py-1.5 pr-3 pl-8 outline-none data-disabled:cursor-default data-disabled:opacity-45 data-highlighted:bg-muted data-highlighted:outline-1 data-highlighted:-outline-offset-1 data-highlighted:outline-ring">
                    <DropdownMenu.ItemIndicator className="absolute left-2">
                      <Check aria-hidden="true" className="size-4" />
                    </DropdownMenu.ItemIndicator>
                    {t(`cost_${type}`)}
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <CostTypeChip costType={costType} />
        {costType === "warranty" && developer && <span className="text-xs text-muted-foreground">{t("developer", { name: developer })}</span>}
      </div>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      {issued && <p id={hintId} className="text-xs text-muted-foreground">{t("invoiceAlreadyIssued")}</p>}
    </div>
  );
}
