import { Suspense } from "react";
import { PartnerDashboard, PartnerDashboardFallback } from "./_components/partner-dashboard";

export default function PartnerPage() {
  return (
    <Suspense fallback={<PartnerDashboardFallback />}>
      <PartnerDashboard />
    </Suspense>
  );
}
