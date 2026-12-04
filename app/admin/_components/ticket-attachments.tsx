import { PhotoStrip } from "@/components/photo-strip";
import { useAdminT } from "@/lib/i18n/admin";
import type { Ticket } from "@/types";

export function TicketPhotosAndAnswers({ ticket }: { ticket: Ticket }) {
  const { t } = useAdminT();
  const { photos = [], answers = [], work_photos } = ticket;
  const { before = [], after = [] } = work_photos ?? {};

  return (
    <>
      {(photos.length > 0 || answers.length > 0) && (
        <div className="space-y-3 px-4 py-3">
          <PhotoStrip ids={photos} label={t("tenantPhotos")} />
          {answers.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">{t("tenantAnswers")}</p>
              <ul className="space-y-1">
                {answers.map(({ q, a }, index) => <li key={index} className="wrap-anywhere">{q} — {a}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
      {(before.length > 0 || after.length > 0) && (
        <div className="space-y-3 px-4 py-3">
          <p className="font-medium">{t("workPhotos")}</p>
          <PhotoStrip ids={before} label={t("before")} />
          <PhotoStrip ids={after} label={t("after")} />
        </div>
      )}
    </>
  );
}
