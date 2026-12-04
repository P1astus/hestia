"use client";

import { CalendarDays, CircleHelp, ClipboardCheck, Star } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, PageHeader } from "@/components/index";
import { usePartnerT } from "@/lib/i18n/partner";
import { PartnerError, PartnerLoading, PartnerRating } from "./partner-ui";
import { BRAND } from "@/lib/brand";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCompanies, useViewer } from "@/lib/hooks";
import { DoneJobs, PartnerJobs } from "./partner-jobs";
import { PartnerReviews, PartnerSupport } from "./partner-relations";

const tabs = [
  { value: "jobs", icon: CalendarDays },
  { value: "done", icon: ClipboardCheck },
  { value: "reviews", icon: Star },
  { value: "support", icon: CircleHelp },
] as const;

export function PartnerDashboard() {
  const { t, locale } = usePartnerT();
  const viewer = useViewer("c_warmhaus");
  const companies = useCompanies();
  const company = companies.data?.find(({ id }) => id === viewer);

  return (
    <AppShell
      context={company?.is_partner ? t("brandPartner", { brand: BRAND.name }) : t("company")}
      nav={[{ label: t("jobs"), href: "#partner-tabs", icon: <CalendarDays /> }]}
      sidebarExtra={company && (
        <div className="rounded-xl border bg-card p-4">
          <p className="mb-3 text-xs font-medium text-muted-foreground">{t("yourRating")}</p>
          <PartnerRating rating={company.rating} />
        </div>
      )}
      person={company ? { name: company.name, role: company.is_partner ? t("partnerCompany") : t("company") } : undefined}
    >
      <div lang={locale}>
        <PageHeader
          bar={false}
          title={company?.name ?? t("company")}
          subtitle={company?.is_partner ? t("partnerSubtitle", { brand: BRAND.name }) : t("companySubtitle")}
        />
        <main className="fade-in mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6">
          {companies.error ? <PartnerError error={companies.error} onRetry={() => void companies.mutate()} />
            : !companies.data ? <PartnerLoading />
            : !company ? <EmptyState title={t("companyUnavailable")} description={t("noMatchingCompany")} />
            : (
              <Tabs id="partner-tabs" key={viewer} defaultValue="jobs" className="gap-6">
                <TabsList aria-label={t("dashboard")} className="grid w-full grid-cols-4 rounded-xl border bg-card p-1 group-data-horizontal/tabs:h-auto sm:w-fit">
                  {tabs.map(({ value, icon: Icon }) => (
                    <TabsTrigger key={value} value={value} className="h-9 min-h-9 min-w-11 rounded-lg px-2 text-xs sm:px-4 sm:text-sm [&_svg]:text-muted-foreground">
                      <Icon aria-hidden="true" className="hidden sm:block" />
                      {t(value)}
                    </TabsTrigger>
                  ))}
                </TabsList>
                <TabsContent value="jobs"><PartnerJobs companyId={company.id} /></TabsContent>
                <TabsContent value="done"><DoneJobs companyId={company.id} /></TabsContent>
                <TabsContent value="reviews"><PartnerReviews company={company} /></TabsContent>
                <TabsContent value="support"><PartnerSupport /></TabsContent>
              </Tabs>
            )}
        </main>
      </div>
    </AppShell>
  );
}

export function PartnerDashboardFallback() {
  const { t, locale } = usePartnerT();

  return (
    <div lang={locale}>
      <PageHeader title={t("company")} />
      <main className="mx-auto w-full max-w-7xl px-4 pb-12 sm:px-6"><PartnerLoading /></main>
    </div>
  );
}
