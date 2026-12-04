import { Suspense } from "react";
import { OwnerDashboard, OwnerPageFallback } from "./_components/owner-dashboard";

export default function OwnerPage() {
  return (
    <Suspense fallback={<OwnerPageFallback />}>
      <OwnerDashboard />
    </Suspense>
  );
}
