import { Camera, X } from "lucide-react";
import Image from "next/image";
import { useId, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import type { TenantKey } from "@/lib/i18n/tenant";
import { useTenantT } from "@/lib/i18n/use-locale";
import { downscaleImage } from "@/lib/image";

const maxPhotos = 3;

export function PhotoPicker({ photos, onChange, preparing, onPreparingChange }: {
  photos: string[];
  onChange: (photos: string[]) => void;
  preparing: boolean;
  onPreparingChange: (preparing: boolean) => void;
}) {
  const { t } = useTenantT();
  const [errors, setErrors] = useState<TenantKey[]>([]);
  const countId = useId();

  async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (preparing || !files.length) return;

    onPreparingChange(true);
    setErrors([]);
    try {
      const images = files.filter((file) => file.type.startsWith("image/"));
      const remaining = maxPhotos - photos.length;
      const results = await Promise.allSettled(images.slice(0, remaining).map((file) => downscaleImage(file)));
      const added = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      if (added.length) onChange([...photos, ...added]);

      const messages: TenantKey[] = [];
      if (images.length < files.length) messages.push("chooseImage");
      if (added.length < results.length) messages.push("cannotOpenPhoto");
      if (images.length > remaining) messages.push("tooManyPhotos");
      setErrors(messages);
    } finally {
      onPreparingChange(false);
    }
  }

  function removePhoto(index: number) {
    onChange(photos.filter((_, position) => position !== index));
    setErrors([]);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{t("photos")}</p>
        <p id={countId} aria-live="polite" className="font-mono text-xs text-white/65">{t("photoCount", { count: photos.length, max: maxPhotos })}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <div key={index} className="relative min-h-[78px] overflow-hidden rounded-[10px] border border-white/10">
            <Image src={photo} alt={t("attachedPhoto", { number: index + 1 })} fill unoptimized className="object-cover" />
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={t("removePhoto", { number: index + 1 })}
              disabled={preparing}
              onClick={() => removePhoto(index)}
              className="absolute top-1 right-1 rounded-lg bg-black/70 text-white hover:bg-black/85 hover:text-white focus-visible:ring-white"
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        ))}
        {photos.length < maxPhotos && (
          <label className="relative grid min-h-[78px] place-content-center justify-items-center gap-1 rounded-[10px] border border-dashed border-white/30 text-xs focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white">
            <Camera className="size-4 text-white/65" aria-hidden="true" />
            <span>{preparing ? t("preparing") : t("addPhoto")}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              aria-label={t("addPhoto")}
              aria-describedby={countId}
              disabled={preparing}
              onChange={addPhotos}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        )}
      </div>
      {preparing && <p role="status" className="sr-only">{t("preparingPhotos")}</p>}
      {errors.length > 0 && <p role="alert" className="text-sm text-destructive">{errors.map((key) => t(key, { max: maxPhotos })).join(". ")}</p>}
    </div>
  );
}
