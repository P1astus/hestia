import { formatDateTime } from "@/components/format";
import { type adminStrings, useAdminT } from "@/lib/i18n/admin";
import { localized } from "@/lib/i18n/locale";
import type { TicketEvent } from "@/types";

const tones = {
  neutral: "bg-muted-foreground",
  progress: "bg-primary",
  attention: "bg-warning",
  emergency: "bg-destructive",
  success: "bg-highlight",
};

const types = new Map<string, readonly [keyof typeof adminStrings.en, keyof typeof tones]>([
  ["reported", ["event_reported", "neutral"]],
  ["clarified", ["event_clarified", "progress"]],
  ["triaged", ["event_triaged", "progress"]],
  ["needs_human", ["event_needs_human", "attention"]],
  ["emergency", ["event_emergency", "emergency"]],
  ["no_partner", ["event_no_partner", "attention"]],
  ["matched", ["event_matched", "progress"]],
  ["owner_approval_requested", ["event_owner_approval_requested", "attention"]],
  ["approved", ["event_approved", "success"]],
  ["rejected", ["event_rejected", "attention"]],
  ["calling_company", ["event_calling_company", "progress"]],
  ["call_started", ["event_call_started", "progress"]],
  ["company_contacted", ["event_calling_company", "progress"]],
  ["slots_proposed", ["event_slots_proposed", "progress"]],
  ["booked", ["event_booked", "success"]],
  ["accepted", ["event_accepted", "success"]],
  ["invoiced", ["event_invoiced", "neutral"]],
  ["paid_from_wallet", ["event_paid_from_wallet", "success"]],
  ["forwarded_to_tenant", ["event_forwarded_to_tenant", "progress"]],
  ["invoice_paid", ["event_invoice_paid", "success"]],
  ["rated", ["event_rated", "success"]],
  ["company_removed", ["event_company_removed", "emergency"]],
  ["potential_partner", ["event_potential_partner", "success"]],
]);

export function TicketTimeline({ events }: { events: TicketEvent[] }) {
  const { t, locale } = useAdminT();
  const orderedEvents = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  return (
    <ol className="shadow-soft rounded-2xl bg-card px-4 py-5 text-card-foreground sm:px-5">
      {orderedEvents.map(({ at, actor, type, message, message_pl }, index) => {
        const [label, tone] = types.get(type) ?? ["event_update", "neutral"];
        return (
          <li
            key={`${at}-${actor}-${type}-${index}`}
            className="relative ps-5 pb-5 before:absolute before:inset-s-[4px] before:top-2.5 before:-bottom-2.5 before:border-s before:border-muted-foreground/25 last:pb-0 last:before:hidden"
          >
            <span aria-hidden="true" className={`absolute inset-s-0 top-1.5 size-2.5 rounded-full ${tones[tone]}`} />
            <p className="text-sm font-medium leading-5">{t(label)}</p>
            <p className="mt-0.5 text-sm leading-relaxed wrap-anywhere">{localized(locale, message, message_pl)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              <time dateTime={at}>{formatDateTime(at, locale)}</time> · {t(`actor_${actor}`)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
