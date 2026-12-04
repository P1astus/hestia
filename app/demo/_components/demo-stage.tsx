"use client";

import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Monitor,
} from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { HestiaWordmark } from "@/components/hestia-mark";
import { LanguageToggle } from "@/components/language-toggle";
import { useSharedT, type sharedStrings } from "@/lib/i18n/shared";
import { Button } from "@/components/ui/button";
import { DemoPane } from "./demo-pane";
import { DemoReset } from "./demo-reset";

const panes = [
  { id: "tenant", role: "tenant", name: "Sophie Brandt", href: "/tenant?as=p_lena", width: 390, layout: "row-span-2" },
  { id: "partner", role: "partner", name: "WarmHaus Heizungstechnik", href: "/partner?as=c_warmhaus", width: 1024, layout: "" },
  { id: "owner", role: "owner", name: "Thomas Krüger", href: "/owner?as=p_maria", width: 1024, layout: "" },
  { id: "admin", role: "demoOperations", name: null, href: "/admin", width: 1280, layout: "col-span-2" },
] as const;

type PaneId = (typeof panes)[number]["id"];

const steps: { pane: PaneId; hint: keyof typeof sharedStrings.en }[] = [
  { pane: "tenant", hint: "demoHintReport" },
  { pane: "admin", hint: "demoHintMatch" },
  { pane: "tenant", hint: "demoHintBook" },
  { pane: "partner", hint: "demoHintRepair" },
  { pane: "owner", hint: "demoHintPay" },
  { pane: "tenant", hint: "demoHintRate" },
];

const wideScreen = "(min-width: 1200px)";

function subscribeToWidth(callback: () => void) {
  const query = window.matchMedia(wideScreen);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function isWideScreen() {
  return window.matchMedia(wideScreen).matches;
}

export function DemoStage() {
  const { t } = useSharedT();
  const wide = useSyncExternalStore(subscribeToWidth, isWideScreen, () => false);
  const [stepIndex, setStepIndex] = useState(0);
  const [focused, setFocused] = useState<PaneId | null>(null);
  const [frameVersion, setFrameVersion] = useState(0);
  const step = steps[stepIndex];

  function handleReset() {
    setFrameVersion((version) => version + 1);
    setFocused(null);
    setStepIndex(0);
  }

  function changeStep(delta: number) {
    setFocused(null);
    setStepIndex((index) => index + delta);
  }

  return (
    <div className="flex min-h-dvh flex-col min-[1200px]:h-dvh min-[1200px]:overflow-hidden">
      <header className="glass sticky top-0 z-10 grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 border-b px-4 py-3 min-[1200px]:grid-cols-[1fr_auto_1fr] min-[1200px]:px-6">
        <h1 className="flex items-center gap-3 text-sm font-medium">
          <Link href="/" className="pressable inline-flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-ring"><HestiaWordmark /></Link>
          <span className="hidden text-muted-foreground sm:inline">{t("liveDemo")}</span>
        </h1>
        <nav aria-label={t("demoSteps")} className="col-span-2 row-start-2 mt-3 flex items-center justify-center gap-2 min-[1200px]:col-span-1 min-[1200px]:col-start-2 min-[1200px]:row-start-1 min-[1200px]:mt-0">
          <Button
            type="button"
            variant="ghost"
            disabled={stepIndex === 0}
            onClick={() => changeStep(-1)}
          >
            <ChevronLeft aria-hidden="true" />
            {t("demoBack")}
          </Button>
          <p aria-live="polite" className="flex items-center justify-center gap-2.5 text-center text-sm font-medium min-[1200px]:w-[420px]">
            <span className="font-mono text-xs text-faint tabular-nums">{stepIndex + 1}/{steps.length}</span>
            {t(step.hint)}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={stepIndex === steps.length - 1}
            onClick={() => changeStep(1)}
          >
            {t("demoNext")}
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
        <div className="col-span-2 row-start-3 flex flex-wrap items-center justify-between gap-2 pt-2 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:justify-end sm:pt-0 min-[1200px]:col-start-3">
          <LanguageToggle className="shrink-0" />
          <DemoReset onReset={handleReset} />
        </div>
      </header>

      {wide ? (
        <main aria-label={t("demoRepairViews")} className="grid min-h-0 flex-1 grid-cols-[clamp(270px,21vw,400px)_repeat(2,minmax(0,1fr))] grid-rows-2 gap-4 px-5 pt-4 pb-5 min-[1600px]:gap-6 min-[1600px]:px-7">
          {panes.map(({ id, role, name, href, width, layout }) => {
            const phone = id === "tenant";
            const isFocused = focused === id;
            return (
              <DemoPane
                key={`${id}-${frameVersion}`}
                label={name ? `${t(role)} · ${name}` : t(role)}
                src={`${href}${href.includes("?") ? "&" : "?"}embed=1`}
                width={width}
                phone={phone}
                current={step.pane === id}
                focused={isFocused}
                hidden={focused !== null && !isFocused && !phone}
                className={isFocused ? (phone ? "col-span-3 row-span-2 w-full max-w-[660px] justify-self-center" : "col-span-2 row-span-2") : layout}
                onToggleFocus={() => setFocused((pane) => pane === id ? null : id)}
              />
            );
          })}
        </main>
      ) : (
        <main className="mx-auto w-full max-w-md px-5 py-14 min-[1200px]:hidden">
          <div className="rounded-2xl border bg-card p-6">
            <Monitor aria-hidden="true" className="mb-4 size-6 text-brand-text" />
            <h2 className="large-title leading-tight">{t("demoWideTitle")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("demoWideBody")}
            </p>
            <ul className="mt-5 divide-y border-t">
              {panes.map(({ id, role, name, href }) => (
                <li key={id}>
                  <a href={href} className="flex items-center justify-between gap-2 rounded-md py-3 text-sm font-medium hover:text-brand-text focus-visible:outline-2 focus-visible:outline-primary">
                    {name ? `${t(role)} · ${name}` : t(role)}
                    <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </main>
      )}
    </div>
  );
}
