import { useAdminT } from "@/lib/i18n/admin";
import { Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { searchCompaniesOnWeb, type WebSearchResponse } from "@/lib/api-client";
import type { Property, Trade } from "@/types";

export function WebResults({ trade, property }: { trade: Trade; property: Property }) {
  const { t, locale } = useAdminT();
  const [pending, setPending] = useState(false);
  const [response, setResponse] = useState<WebSearchResponse | null>(null);
  const message = response?.note === "Web search unavailable"
    ? t("webUnavailable")
    : response?.results.length === 0 ? t("webNoResults") : null;
  const linkClass = "inline-flex min-h-11 items-center text-sm font-medium text-brand-text underline underline-offset-4 wrap-anywhere";

  async function search() {
    setPending(true);
    try {
      setResponse(await searchCompaniesOnWeb(trade, property.postcode, property.city));
    } catch {
      setResponse({ results: [], note: "Web search unavailable" });
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-label={t("webSuggestions")} className="space-y-2">
      <Button type="button" variant="link" className="min-h-11 whitespace-normal px-0 text-left"
        disabled={pending} onClick={() => void search()}>
        <Search aria-hidden="true" className="size-4" />
        {t("webSearch", { trade: locale === "en" ? t(`trade_${trade}`).toLowerCase() : t(`trade_${trade}`) })}
      </Button>
      <div role="status" className="text-sm text-muted-foreground">
        {pending ? t("webSearching") : message}
      </div>
      {!pending && !!response?.results.length && (
        <ul className="space-y-2">
          {response.results.map((result, index) => (
            <li key={`${result.source_url}:${index}`} className="space-y-1 rounded-2xl border bg-card p-3">
              <p className="text-xs font-medium text-muted-foreground">{t("webUnverified")}</p>
              <p className="font-medium wrap-anywhere">{result.name}</p>
              {result.address && <p className="text-sm text-muted-foreground wrap-anywhere">{result.address}</p>}
              <div className="flex flex-wrap gap-x-4">
                {result.phone && <a className={linkClass} href={`tel:${result.phone.replace(/[^+\d]/g, "")}`}>{result.phone}</a>}
                {result.website && <a className={linkClass} href={result.website} target="_blank" rel="noopener">{t("website")}</a>}
                <a className={linkClass} href={result.source_url} target="_blank" rel="noopener">{t("source")}</a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
