import Link from "next/link";
import type { ReactNode } from "react";
import { HestiaWordmark } from "./hestia-mark";
import { LanguageToggle } from "./language-toggle";
import { ShellNav, type ShellNavItem } from "./shell-nav";

export type { ShellNavItem };

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/**
 * The desktop frame for the owner, partner and operations views: a quiet
 * sidebar (brand, context, sections, who is signed in) and the work area.
 * `.app-chrome` hides when the page is embedded in the /demo stage.
 */
export function AppShell({
  context,
  nav,
  person,
  sidebarExtra,
  topRight,
  children,
}: {
  context?: ReactNode;
  nav: ShellNavItem[];
  person?: { name: string; role: string };
  sidebarExtra?: ReactNode;
  topRight?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh flex-1 lg:grid lg:grid-cols-[248px_minmax(0,1fr)] [[data-embed]_&]:block">
      <aside className="app-chrome sticky top-0 hidden h-dvh flex-col border-r bg-sidebar px-3 py-4 lg:flex">
        <Link
          href="/"
          className="pressable mb-6 inline-flex h-10 items-center rounded-lg px-2.5 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <HestiaWordmark />
        </Link>
        {context != null && <div className="px-2.5 pb-2 text-xs text-faint">{context}</div>}
        <ShellNav items={nav} />
        {sidebarExtra != null && <div className="mt-6 px-0.5">{sidebarExtra}</div>}
        <div className="mt-auto px-2.5 py-3"><LanguageToggle /></div>
        {person != null && (
          <div className="flex items-center gap-2.5 border-t px-2.5 pt-4">
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[#232325] text-xs font-medium text-foreground">
              {initials(person.name)}
            </span>
            <span className="min-w-0 text-sm leading-tight">
              <span className="block truncate font-medium">{person.name}</span>
              <span className="block truncate text-xs text-faint">{person.role}</span>
            </span>
          </div>
        )}
      </aside>
      <div className="flex min-w-0 flex-col">
        <div className="app-chrome glass sticky top-0 z-20 flex min-h-14 items-center justify-between gap-3 border-b px-4 lg:hidden">
          <Link href="/" className="pressable inline-flex min-h-11 items-center rounded-xl focus-visible:outline-2 focus-visible:outline-ring">
            <HestiaWordmark />
          </Link>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-2">
            <LanguageToggle />
            {topRight}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
