"use client";

import { LayoutDashboard } from "lucide-react";
import { Suspense, useEffect } from "react";
import { AppShell } from "@/components/app-shell";
import { LoadingBlock, PageHeader } from "@/components/index";
import { BRAND } from "@/lib/brand";
import { useAdminT } from "@/lib/i18n/admin";
import { OperationsTabs } from "./operations-tabs";
import { ResetDemoButton } from "./reset-demo-button";

export function OperationsPage() {
  return <OperationsContent />;
}

function OperationsContent() {
  const { t } = useAdminT();
  const title = t("operations");
  useEffect(() => {
    document.title = `${title} · ${BRAND.name}`;
  }, [title]);

  return (
    <AppShell
      context={t("allHomes")}
      nav={[{ label: title, href: "#operations", icon: <LayoutDashboard /> }]}
      person={{ name: t("operationsName"), role: t("propertyManagement") }}
      topRight={<ResetDemoButton />}
    >
      <PageHeader
        bar={false}
        title={title}
        subtitle={t("subtitle")}
        right={<div className="app-chrome hidden lg:block"><ResetDemoButton /></div>}
      />
      <main id="operations" className="fade-in mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6">
        <Suspense fallback={<LoadingBlock />}>
          <OperationsTabs />
        </Suspense>
      </main>
    </AppShell>
  );
}
