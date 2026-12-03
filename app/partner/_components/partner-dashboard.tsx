"use client";

import { CalendarDays, CircleHelp, ClipboardCheck, Star } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, RatingMeter } from "@/components/index";
import { BRAND } from "@/lib/brand";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCompanies, useViewer } from "@/lib/hooks";
import { DoneJobs, PartnerJobs } from "./partner-jobs";
import { PartnerReviews, PartnerSupport } from "./partner-relations";

const tabs = [
  { title: "Jobs", value: "jobs", icon: CalendarDays },
  { title: "Done", value: "done", icon: ClipboardCheck },
  { title: "Reviews", value: "reviews", icon: Star },
  { title: "Support", value: "support", icon: CircleHelp },
];

export function PartnerDashboard() {
  const viewer = useViewer("c_warmhaus");
  const companies = useCompanies();
  const company = companies.data?.find(({ id }) => id === viewer);

  return (
    <AppShell
      context={company?.is_partner ? `${BRAND.name} partner` : "Company"}
      nav={[{ label: "Jobs", href: "#partner-tabs", icon: <CalendarDays /> }]}
      sidebarExtra={company && (
        <div className="rounded-xl border bg-card p-4">
          <p className="mb-3 text-xs font-medium text-muted-foreground">Your rating</p>
          <RatingMeter rating={company.rating} />
        </div>
      )}
      person={company ? { name: company.name, role: company.is_partner ? "Partner company" : "Company" } : undefined}
    >
      <PageHeader
        bar={false}
        title={company?.name ?? "Company"}
        subtitle={company?.is_partner ? `Jobs from ${BRAND.name}, with the tenant's details shared after they agree` : "Jobs from Hestia"}
      />
      <main className="fade-in mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6">
        {companies.error ? <ErrorBlock message={companies.error.message} onRetry={() => void companies.mutate()} />
          : !companies.data ? <LoadingBlock />
          : !company ? <EmptyState title="Company unavailable" description="No company matches this viewer" />
          : (
            <Tabs id="partner-tabs" key={viewer} defaultValue="jobs" className="gap-6">
              <TabsList aria-label="Company dashboard" className="grid w-full grid-cols-4 rounded-xl border bg-card p-1 group-data-horizontal/tabs:h-auto sm:w-fit">
                {tabs.map(({ title, value, icon: Icon }) => (
                  <TabsTrigger key={value} value={value} className="h-9 min-h-9 min-w-11 rounded-lg px-2 text-xs sm:px-4 sm:text-sm [&_svg]:text-muted-foreground">
                    <Icon aria-hidden="true" className="hidden sm:block" />
                    {title}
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
    </AppShell>
  );
}
