import { Suspense } from "react";
import { TenantPageLoading } from "./_components/tenant-feedback";
import { TenantView } from "./_components/tenant-view";

export default function TenantPage() {
  return (
    <Suspense fallback={<TenantPageLoading />}>
      <TenantView />
    </Suspense>
  );
}
