"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useTenantT } from "@/lib/i18n/use-locale";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function TenantSheet({
  open, onClose, restoreFocus, title, description, busy = false, children,
}: {
  open: boolean;
  onClose: () => void;
  restoreFocus: () => void;
  title: string;
  description: string;
  busy?: boolean;
  children: ReactNode;
}) {
  const { t, locale } = useTenantT();
  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next && !busy) onClose(); }}>
      <SheetContent
        side="bottom"
        lang={locale}
        showCloseButton={false}
        className="lg-glass lg-refract !fixed mx-auto mb-3 max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-[436px] origin-bottom-right gap-0 overflow-hidden rounded-[34px] border-0 bg-[rgb(30_24_22/0.72)] text-[#f5f3f0] duration-500 ease-[var(--ease-sheet)] data-open:zoom-in-90 data-closed:zoom-out-90 sm:max-h-[88dvh]"
        onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}
        onInteractOutside={(event) => { if (busy) event.preventDefault(); }}
        onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}
      >
        <SheetHeader className="shrink-0 gap-1 px-6 pt-6 pb-3 pr-16">
          <SheetTitle className="text-[22px] font-medium tracking-[-0.01em] text-[#f5f3f0]">{title}</SheetTitle>
          <SheetDescription className="max-h-24 overflow-y-auto wrap-anywhere text-white/65">{description}</SheetDescription>
        </SheetHeader>
        <SheetClose asChild>
          <Button variant="ghost" size="icon" type="button" disabled={busy} className="absolute top-4 right-4 size-9 rounded-full bg-white/10 text-white hover:bg-white/15" aria-label={t("close")}>
            <X aria-hidden="true" />
          </Button>
        </SheetClose>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
