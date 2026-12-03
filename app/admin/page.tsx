import { LayoutDashboard } from "lucide-react";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { LoadingBlock, PageHeader } from "@/components/index";
import { BRAND } from "@/lib/brand";
import { OperationsTabs } from "./_components/operations-tabs";
import { ResetDemoButton } from "./_components/reset-demo-button";

export const metadata = { title: "Operations" };

export default function AdminPage() {
  return (
    <AppShell
      context="All homes"
      nav={[{ label: "Operations", href: "#operations", icon: <LayoutDashboard /> }]}
      person={{ name: BRAND.operations, role: "Property management" }}
      topRight={<ResetDemoButton />}
    >
      <PageHeader
        bar={false}
        title="Operations"
        subtitle="Every repair, company and invoice across all homes"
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
