"use client";

import { useSharedT } from "@/lib/i18n/shared";
import type { Company, Invoice } from "@/types";
import { formatDate } from "./format";
import { formatMoney } from "./money";

/**
 * The wallet's paid invoices as a printed slip: the real object the
 * "paid from your wallet" figure counts.
 */
export function WalletReceipt({ invoices, companies }: { invoices: Invoice[]; companies: Company[] }) {
  const { t, locale } = useSharedT();
  const lines = invoices.slice(0, 3);
  return (
    <div
      aria-hidden="true"
      className="w-full rounded-t-md bg-[#efede8] px-3.5 pt-3 pb-5 font-mono text-[11px] leading-4 text-[#2a2825] shadow-[0_8px_24px_rgb(0_0_0/0.35)] [mask-image:linear-gradient(#000,#000),radial-gradient(circle_at_6px_0,transparent_4px,#000_4.5px)] [mask-position:0_0,0_100%] [mask-repeat:no-repeat,repeat-x] [mask-size:100%_calc(100%-6px),12px_6px]"
    >
      <p className="flex justify-between text-[#6b6862]"><span>{t("walletReceipt")}</span><span>{t("receiptPaid")}</span></p>
      <div className="my-2 border-t border-dashed border-[#2a2825]/30" />
      {lines.map((invoice) => (
        <p key={invoice.id} className="flex justify-between gap-3">
          <span className="truncate">{formatDate(invoice.paid_at ?? invoice.issued_at, locale)} · {companies.find(({ id }) => id === invoice.company_id)?.name ?? t("company")}</span>
          <span className="tabular shrink-0">{formatMoney(invoice.amount_eur, locale)}</span>
        </p>
      ))}
    </div>
  );
}
