import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { HestiaWordmark } from "./hestia-mark";

/**
 * Page title block. With `bar` (the default) it also renders the slim top bar
 * with the Hestia wordmark, for pages that don't sit inside the AppShell.
 */
export function PageHeader({
  title,
  subtitle,
  right,
  bar = true,
  className,
}: {
  title: string;
  subtitle?: ReactNode;
  right?: ReactNode;
  bar?: boolean;
  className?: string;
}) {
  return (
    <>
      {bar && (
        <header className="app-chrome glass sticky top-0 z-20 border-b">
          <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <Link
              href="/"
              className="pressable inline-flex min-h-11 shrink-0 items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <HestiaWordmark />
            </Link>
          </div>
        </header>
      )}
      <div className={cn("mx-auto flex w-full max-w-6xl flex-wrap items-end justify-between gap-x-6 gap-y-4 px-4 pt-8 pb-6 sm:px-6 lg:pt-10", className)}>
        <div className="min-w-0">
          <h1 className="large-title wrap-anywhere">{title}</h1>
          {subtitle != null && <div className="mt-2 text-[15px] text-muted-foreground">{subtitle}</div>}
        </div>
        {right != null && <div className="flex min-w-0 flex-wrap items-center gap-2">{right}</div>}
      </div>
    </>
  );
}
