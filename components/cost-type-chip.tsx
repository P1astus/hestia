"use client";

import { useSharedT } from "@/lib/i18n/shared";
import { Badge } from "@/components/ui/badge";
import { COST_TYPE_LABEL } from "@/lib/cost-type";
import type { CostType } from "@/types";

export function CostTypeChip({ costType }: { costType: CostType | undefined }) {
  const { t, locale } = useSharedT();
  const type = costType ?? "running";
  const tone = type === "warranty" ? "bg-brand/14 text-brand-text" : "bg-[#232325] text-muted-foreground";
  return (
    <Badge variant="secondary" className={`h-auto gap-1.5 rounded-md px-2 py-0.5 font-normal leading-tight ${tone}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {locale === "pl" ? t(type) : COST_TYPE_LABEL[type]}
    </Badge>
  );
}
