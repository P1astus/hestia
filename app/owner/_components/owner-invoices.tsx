"use client";

import { LoaderCircle, ReceiptText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorBlock, InvoicePill, LoadingBlock, Money, formatDate } from "@/components/index";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { forwardInvoice } from "@/lib/api-client";
import { refreshAll, useInvoices } from "@/lib/hooks";
import { ownerErrorMessage, useOwnerT } from "@/lib/i18n/owner";
import type { Company, Invoice, Person, Unit } from "@/types";

function WalletInvoicePill({ invoice }: { invoice: Invoice }) {
  const { t } = useOwnerT();
  const payment = invoice.status === "paid" ? t("paid") : t("unpaid");
  const billingLabel = {
    owner: invoice.status === "paid" ? t("paidFromWallet") : payment,
    tenant: `${invoice.forwarded_at ? t("forwardedToTenant") : t("billedToTenant")} · ${payment}`,
    developer: `${t("billedToDeveloper")} · ${payment}`,
    insurance: `${t("billedToInsurance")} · ${payment}`,
  };
  return <InvoicePill invoice={invoice} label={billingLabel[invoice.payer]} />;
}

export function OwnerInvoices({ ownerId, units, companies, people, lookupError, retryLookups }: {
  ownerId: string;
  units?: Unit[];
  companies?: Company[];
  people?: Person[];
  lookupError?: Error;
  retryLookups: () => Promise<unknown>;
}) {
  const { t, locale } = useOwnerT();
  const invoices = useInvoices({ owner_id: ownerId });
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const error = invoices.error ?? lookupError;

  async function chargeTenant(id: string) {
    setPendingId(id);
    try {
      await forwardInvoice(id);
      await refreshAll();
      setConfirmId(null);
      toast.success(t("invoiceForwarded"));
    } catch (error) {
      toast.error(ownerErrorMessage(locale, error as Error));
    } finally {
      setPendingId(null);
    }
  }

  const rows = invoices.data?.map((invoice) => {
    const unit = units?.find(({ id }) => id === invoice.unit_id);
    return {
      invoice,
      unit: unit?.label ?? t("unitUnavailable"),
      company: companies?.find(({ id }) => id === invoice.company_id)?.name ?? t("companyUnavailable"),
      tenant: people?.find(({ id }) => id === unit?.tenant_id)?.name,
      date: (invoice.payer === "owner" ? invoice.paid_at : null) ?? invoice.issued_at,
    };
  });

  function renderActions(invoice: Invoice, tenant?: string) {
    if (invoice.payer !== "owner" || invoice.status !== "paid") return null;
    if (confirmId !== invoice.id) {
      return (
        <Button variant="outline" size="sm" disabled={pendingId !== null} onClick={() => setConfirmId(invoice.id)}>
          {t("chargeTenant")}
        </Button>
      );
    }
    const pending = pendingId === invoice.id;
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">{t("chargeExplanation", { tenant: tenant ?? t("theTenant") })}</p>
        <div className="flex flex-wrap gap-2">
          <Button className="min-h-11" disabled={pending} onClick={() => void chargeTenant(invoice.id)}>
            {pending && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
            {pending ? t("charging") : t("confirmCharge")}
          </Button>
          <Button variant="ghost" className="min-h-11" disabled={pending} onClick={() => setConfirmId(null)}>{t("cancel")}</Button>
        </div>
      </div>
    );
  }

  return (
    <section id="wallet" aria-labelledby="invoices-heading" className="scroll-mt-20 space-y-3">
      <div className="space-y-1">
        <h2 id="invoices-heading" tabIndex={-1} className="scroll-mt-20 text-base font-medium">{t("repairInvoices")}</h2>
        <p className="text-sm text-muted-foreground">{t("walletDescription")}</p>
      </div>
      {error ? <ErrorBlock message={ownerErrorMessage(locale, error)} onRetry={() => void Promise.all([invoices.mutate(), retryLookups()])} />
        : !rows || !units || !companies ? <LoadingBlock />
        : !rows.length ? <EmptyState icon={<ReceiptText className="size-5" />} title={t("noInvoices")} description={t("noInvoicesDescription")} />
        : (
          <>
            <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
              <Table aria-label={t("repairInvoices")}>
                <TableHeader className="[&_th]:h-11 [&_th]:px-3 [&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground [&_th:first-child]:pl-5">
                  <TableRow>
                    <TableHead>{t("unit")}</TableHead><TableHead>{t("company")}</TableHead><TableHead>{t("jobDate")}</TableHead>
                    <TableHead>{t("amount")}</TableHead><TableHead>{t("status")}</TableHead><TableHead>{t("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="[&_td]:px-3 [&_td]:py-3.5 [&_td:first-child]:pl-5 [&_tr]:transition-colors [&_tr:hover]:bg-white/[0.025]">
                  {rows.map(({ invoice, unit, company, tenant, date }) => (
                    <TableRow key={invoice.id}>
                      <TableCell className="whitespace-normal text-muted-foreground">{unit}</TableCell>
                      <TableCell className="whitespace-normal">{company}</TableCell>
                      <TableCell><time dateTime={date}>{formatDate(date, locale)}</time></TableCell>
                      <TableCell className="tabular-nums"><Money locale={locale} value={invoice.amount_eur} /></TableCell>
                      <TableCell><WalletInvoicePill invoice={invoice} /></TableCell>
                      <TableCell className="whitespace-normal">{renderActions(invoice, tenant)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
              {rows.map(({ invoice, unit, company, tenant, date }) => (
                <article key={invoice.id} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-medium wrap-anywhere">{unit}</h3>
                    <Money locale={locale} value={invoice.amount_eur} className="font-medium tabular-nums" />
                  </div>
                  <p className="text-sm wrap-anywhere text-muted-foreground">{company}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <time dateTime={date} className="text-sm text-muted-foreground">{formatDate(date, locale)}</time>
                    <WalletInvoicePill invoice={invoice} />
                  </div>
                  {renderActions(invoice, tenant)}
                </article>
              ))}
            </div>
          </>
        )}
    </section>
  );
}
