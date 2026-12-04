"use client";

import { Button } from "@/components/ui/button";
import type { TenantKey } from "@/lib/i18n/tenant";
import { useTenantT } from "@/lib/i18n/use-locale";

export function TenantLoading({ lines = 3 }: { lines?: number }) {
  const { t } = useTenantT();
  return (
    <div role="status" className="lg-glass rounded-2xl p-4">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
        {Array.from({ length: lines }, (_, index) => (
          <div key={index} className={`h-3 rounded-full bg-white/10 ${index === 0 ? "w-2/5" : "w-full"}`} />
        ))}
      </div>
    </div>
  );
}

export function TenantError({ message, onRetry }: { message: TenantKey; onRetry: () => void }) {
  const { t } = useTenantT();
  return (
    <div className="lg-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
      <p role="alert" className="min-w-0 text-sm wrap-anywhere text-[#ff7a7e]">{t(message)}</p>
      <Button type="button" variant="secondary" className="min-h-11" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  );
}

export function TenantPageLoading() {
  const { locale } = useTenantT();
  return <main lang={locale} className="mx-auto w-full max-w-[436px] px-4 pt-6"><TenantLoading lines={2} /></main>;
}
