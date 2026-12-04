"use client";

import { useSharedT } from "@/lib/i18n/shared";
import { Badge } from "@/components/ui/badge";

export function PartnerPill({ isPartner, contracted = false }: { isPartner: boolean; contracted?: boolean }) {
  const { t } = useSharedT();
  const tone = isPartner
    ? "bg-[#232325] text-foreground"
    : "bg-muted text-muted-foreground";

  return (
    <Badge variant="secondary" className={`h-auto rounded-md px-2 py-0.5 font-normal leading-tight ${tone}`}>
      {t(contracted ? "contracted" : isPartner ? "partner" : "nonPartner")}
    </Badge>
  );
}
