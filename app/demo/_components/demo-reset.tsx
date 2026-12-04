"use client";

import { LoaderCircle, RotateCcw } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { refreshAll } from "@/lib/hooks";
import { useSharedT } from "@/lib/i18n/shared";
import { ApiError, resetDemo } from "@/lib/api-client";

export function DemoReset({ onReset }: { onReset?: () => void }) {
  const { t, locale } = useSharedT();
  const onHome = onReset === undefined;
  const question = t(onHome ? "homeResetQuestion" : "demoResetQuestion");
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const restoreFocus = useRef(false);
  const focusTrigger = useCallback((button: HTMLButtonElement | null) => {
    if (button && restoreFocus.current) {
      button.focus();
      restoreFocus.current = false;
    }
  }, []);
  const focusCancel = useCallback((button: HTMLButtonElement | null) => {
    button?.focus();
  }, []);

  function closeConfirmation() {
    restoreFocus.current = true;
    setConfirming(false);
    setError(false);
  }

  async function reset() {
    setError(false);
    setPending(true);
    try {
      await resetDemo();
      if (onReset) {
        onReset();
      } else {
        await refreshAll();
        toast.success(t("homeResetSuccess"));
      }
      closeConfirmation();
    } catch (error) {
      if (onHome) {
        const apiMessage = error instanceof ApiError && error.status !== 408;
        const message = error instanceof Error && (locale === "en" || apiMessage) ? error.message : t("homeResetError");
        toast.error(message);
      } else {
        setError(true);
      }
    } finally {
      setPending(false);
    }
  }

  return confirming ? (
    <div
      className={onHome ? "flex flex-wrap items-center gap-x-2" : "relative flex flex-wrap items-center justify-end gap-1.5"}
      role="group"
      aria-label={onHome ? question : t("demoConfirmReset")}
    >
      <span className={onHome ? "text-sm font-medium" : "mr-1 text-xs font-medium"}>{question}</span>
      <div className="flex items-center gap-1">
        <Button type="button" variant="destructive" className={onHome ? "min-h-11 min-w-11 px-3" : undefined} onClick={reset} disabled={pending}>
          {onHome && pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          {t(pending ? "resetting" : "reset")}
        </Button>
        <Button ref={focusCancel} type="button" variant="ghost" className={onHome ? "min-h-11 min-w-11 px-3" : undefined} onClick={closeConfirmation} disabled={pending}>
          {t("cancel")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="shadow-soft absolute top-full right-0 mt-2 w-max max-w-[80vw] rounded-lg bg-card p-2 text-xs text-foreground">
          {t("demoResetError")}
        </p>
      )}
    </div>
  ) : (
    <Button ref={focusTrigger} type="button" variant={onHome ? "ghost" : "outline"} className={onHome ? "min-h-11 px-3 text-muted-foreground" : undefined} onClick={() => setConfirming(true)}>
      <RotateCcw aria-hidden="true" />
      {t("demoReset")}
    </Button>
  );
}
