"use client";

import { useSharedT } from "@/lib/i18n/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type ShellNavItem = {
  label: string;
  /** In-page target, e.g. "#repairs". */
  href: string;
  icon?: ReactNode;
  count?: number;
  /** "alert" counts are ember: something wants attention. */
  tone?: "alert" | "plain";
};

/**
 * Sidebar sections that follow the page: the section on screen is highlighted
 * while scrolling, and a click highlights instantly (no waiting for the scroll).
 */
export function ShellNav({ items }: { items: ShellNavItem[] }) {
  const { t } = useSharedT();
  const [active, setActive] = useState(items[0]?.href);
  const clickedAt = useRef(0);
  const ids = items.map(({ href }) => href.slice(1)).join(",");

  useEffect(() => {
    const idList = ids.split(",");

    function update() {
      // A click owns the highlight while the smooth scroll travels.
      if (Date.now() - clickedAt.current < 1200) return;
      const targets = idList
        .map((id) => document.getElementById(id))
        .filter((element): element is HTMLElement => element !== null);
      if (!targets.length) return;
      const scroller = document.documentElement;
      if (window.scrollY < 8) {
        setActive(`#${targets[0].id}`);
        return;
      }
      // At the very bottom the last section can't reach the reading line: pick it.
      if (window.innerHeight + window.scrollY >= scroller.scrollHeight - 4) {
        setActive(`#${targets.at(-1)!.id}`);
        return;
      }
      const line = window.innerHeight * 0.35;
      let current = targets[0];
      for (const target of targets) {
        if (target.getBoundingClientRect().top - line <= 0) current = target;
      }
      setActive(`#${current.id}`);
    }

    update();
    // Content height changes as data loads; recheck then too.
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, [ids]);

  return (
    <nav aria-label={t("sections")} className="flex flex-col gap-0.5">
      {items.map((item) => (
        <a
          key={item.href}
          href={item.href}
          onClick={() => { clickedAt.current = Date.now(); setActive(item.href); }}
          aria-current={active === item.href ? "location" : undefined}
          className="pressable relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-[#19191b] hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-[current=location]:bg-[#232325] aria-[current=location]:text-foreground aria-[current=location]:shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
        >
          {item.icon != null && <span aria-hidden="true" className="grid w-4 place-items-center text-faint [&_svg]:size-4 [&_svg]:stroke-[1.5]">{item.icon}</span>}
          <span className="flex-1">{item.label}</span>
          {item.count != null && (
            <span
              className={
                item.tone === "alert"
                  ? "tabular font-mono text-xs text-brand-text"
                  : "tabular font-mono text-xs text-faint"
              }
            >
              {item.count}
            </span>
          )}
        </a>
      ))}
    </nav>
  );
}
