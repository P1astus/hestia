import { Badge } from "@/components/ui/badge";

export function PartnerPill({ isPartner }: { isPartner: boolean }) {
  const tone = isPartner
    ? "bg-[#232325] text-foreground"
    : "bg-muted text-muted-foreground";

  return (
    <Badge variant="secondary" className={`h-auto rounded-md px-2 py-0.5 font-normal leading-tight ${tone}`}>
      {isPartner ? "Partner" : "Non-partner"}
    </Badge>
  );
}
