"use client";

import { useSharedT, sharedStrings } from "@/lib/i18n/shared";
import { format, type Locale } from "@/lib/i18n/locale";
import { tenantPlural } from "@/lib/i18n/tenant";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { deadlineState } from "@/lib/deadlines";
import type { Ticket } from "@/types";
import { formatSlot } from "./format";

/** Re-render once a minute so "Late by …" stays current. */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function formatLateBy(ms: number, locale: Locale = "en"): string {
  const hours = Math.max(1, Math.round(ms / 3_600_000));
  const strings = sharedStrings[locale];
  if (hours < 48) return format(strings[`hours_${tenantPlural(locale, hours)}`], { count: hours });
  const days = Math.round(hours / 24);
  return format(strings[`days_${tenantPlural(locale, days)}`], { count: days });
}

/** "Book by Tue 14:00" / "Fix by Thu 14:00", red "Late by 5 h", or muted "Met". */
export function DeadlineChip({ ticket, now: fixedNow }: { ticket: Ticket; now?: number }) {
  const { t, locale } = useSharedT();
  const ticking = useNow();
  const d = deadlineState(ticket, fixedNow ?? ticking);
  if (d.stage === "met") {
    return <span className="text-xs text-faint">{d.late ? t("metLate", { duration: formatLateBy(d.late_by_ms, locale) }) : t("met")}</span>;
  }
  const { day, time } = formatSlot(d.due_at, locale);
  const label = d.late
    ? t("lateBy", { duration: formatLateBy(d.late_by_ms, locale) })
    : t(d.stage === "book" ? "bookBy" : "fixBy", { day: day.split(" ")[0], time });
  const tone = d.late ? "bg-destructive/14 text-[#ff7a7e]" : "bg-[#232325] text-muted-foreground";
  return (
    <Badge variant="secondary" className={`h-auto gap-1.5 rounded-md px-2 py-0.5 font-normal leading-tight tabular-nums ${tone}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label}
    </Badge>
  );
}
