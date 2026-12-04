"use client";

import { useId } from "react";
import { useSharedT } from "@/lib/i18n/shared";
import { photoUrl } from "@/lib/api-client";

/** Small square thumbnails that open the full photo in a new tab. */
export function PhotoStrip({ ids, label, size = 72 }: { ids: string[]; label?: string; size?: number }) {
  const { t, locale } = useSharedT();
  const labelId = useId();
  const photoLabel = locale === "pl" ? t("photo") : label ?? t("photo");
  if (!ids.length) return null;
  return (
    <div>
      {label && <p id={labelId} className="mb-2 text-xs text-muted-foreground">{label}</p>}
      <ul aria-labelledby={label ? labelId : undefined} className="flex flex-wrap gap-2">
        {ids.map((id, i) => (
          <li key={id}>
            <a href={photoUrl(id)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border bg-muted focus-visible:outline-2 focus-visible:outline-ring">
              {/* eslint-disable-next-line @next/next/no-img-element -- photos are served by our own API, not static assets */}
              <img src={photoUrl(id)} alt={`${photoLabel} ${i + 1}`} width={size} height={size} loading="lazy" className="object-cover" style={{ width: size, height: size }} />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
