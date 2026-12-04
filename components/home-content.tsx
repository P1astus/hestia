"use client";

import { ArrowRight, Home, LayoutDashboard, Phone, Smartphone, Wrench } from "lucide-react";
import Link from "next/link";
import { HestiaMark, HestiaWordmark } from "@/components/hestia-mark";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";
import { LanguageToggle } from "@/components/language-toggle";
import { formatSlot } from "@/components/format";
import { tenantPlural } from "@/lib/i18n/tenant";
import { BRAND } from "@/lib/brand";
import { useSharedT } from "@/lib/i18n/shared";
import { DemoReset } from "@/app/demo/_components/demo-reset";

const steps = ["Report", "Company", "Booking", "Payment"] as const;

const views = [
  { name: "owner", description: "homeViewOwner", href: "/owner?as=p_maria", icon: Home },
  { name: "tenant", description: "homeViewTenant", href: "/tenant?as=p_lena", icon: Smartphone },
  { name: "partner", description: "homeViewPartner", href: "/partner?as=c_warmhaus", icon: Wrench },
  { name: "operations", description: "homeViewOperations", href: "/admin", icon: LayoutDashboard },
] as const;

export function HomeHeader() {
  const { t } = useSharedT();

  return (
    <header className="glass sticky top-0 z-30 border-b">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-8">
        <Link href="/" className="pressable inline-flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
          <HestiaWordmark />
        </Link>
        <nav aria-label={t("homeNav")} className="flex items-center gap-1">
          <a href="#how" className="hidden min-h-9 items-center rounded-lg px-3 text-sm text-muted-foreground hover:text-foreground sm:inline-flex">{t("homeHow")}</a>
          <a href="#views" className="hidden min-h-9 items-center rounded-lg px-3 text-sm text-muted-foreground hover:text-foreground sm:inline-flex">{t("homeViews")}</a>
          <LanguageToggle className="shrink-0" />
          <Button asChild size="sm" className="ml-2"><Link href="/demo" prefetch={false}>{t("liveDemo")}</Link></Button>
        </nav>
      </div>
    </header>
  );
}

export function HomeHero({ children }: { children: ReactNode }) {
  const { t } = useSharedT();

  return (
    <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 sm:px-8 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1fr_auto] lg:gap-20 lg:py-12">
      <div className="stagger max-w-xl">
        <p className="font-mono text-xs text-brand-text">{t("homeAudience")}</p>
        <h1 className="mt-5 text-[clamp(40px,6vw,68px)] leading-[1.04] font-medium tracking-[-0.03em]">
          {t("homeHeroFirst")}<br />{t("homeHeroSecond")}
        </h1>
        <p className="mt-6 max-w-[36rem] text-lg leading-8 text-muted-foreground">
          {t("homeDescription")}
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/demo" prefetch={false}>{t("homeOpenDemo")} <ArrowRight aria-hidden="true" /></Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/owner?as=p_maria" prefetch={false}>{t("homeOwnerView")}</Link>
          </Button>
        </div>
      </div>
      {children}
    </section>
  );
}

export function HomeHow() {
  const { t } = useSharedT();

  return (
    <section id="how" aria-labelledby="how-heading" className="border-t">
      <div className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-24 sm:px-8">
        <h2 id="how-heading" className="max-w-[22ch] text-[clamp(28px,3.4vw,36px)] leading-tight font-medium tracking-[-0.02em]">
          {t("homeHowTitle")}
        </h2>
        <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step} className="flex flex-col bg-background p-6">
              <span aria-hidden="true" className="font-mono text-xs text-faint tabular-nums">0{index + 1}</span>
              <h3 className="mt-6 font-medium lg:mt-10">{t(`homeStep${step}`)}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`homeStep${step}Body`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function HomeViews() {
  const { t } = useSharedT();

  return (
    <section id="views" aria-labelledby="views-heading" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pb-24 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="views-heading" className="text-[clamp(28px,3.4vw,36px)] leading-tight font-medium tracking-[-0.02em]">
          {t("homeViewsTitle")}
        </h2>
        <Button asChild variant="outline"><Link href="/demo" prefetch={false}>{t("homeOpenViews")}</Link></Button>
      </div>
      <ul className="mt-10 grid gap-3 sm:grid-cols-2">
        {views.map(({ name, description, href, icon: Icon }) => (
          <li key={href} className="min-w-0">
            <Link
              href={href}
              prefetch={false}
              className="pressable group flex h-full items-center gap-4 rounded-2xl border bg-card px-5 py-5 hover:border-foreground/15 hover:bg-[#1c1c1e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground group-hover:text-foreground">
                <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.5} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{t(name)}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{t(description)}</span>
              </span>
              <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeFooter() {
  const { t } = useSharedT();

  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-muted-foreground sm:px-8">
        <span className="flex items-center gap-2.5"><HestiaMark className="size-4" />{t("homeFooter")}</span>
        <DemoReset />
      </div>
    </footer>
  );
}

export function PhonePreview({ children, filter }: { children: ReactNode; filter: ReactNode }) {
  const { t, locale } = useSharedT();
  const { day, time } = formatSlot("2026-11-23T08:00:00Z", locale);
  const weekday = day.split(" ")[0];
  const offeredTimes = 3;

  return (
    <div aria-hidden="true" className="relative mx-auto w-[300px] shrink-0 select-none sm:w-[320px]">
      {filter}
      <div className="relative isolate h-[600px] overflow-hidden rounded-[44px] border border-white/10 bg-[#120e0c] p-4 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)] sm:h-[640px]">
        {children}
        <div className="relative z-10 flex h-full flex-col text-[#f5f3f0]">
          <div className="flex items-center justify-between px-2 pt-2">
            <span className="flex items-center gap-1.5 text-[13px] font-medium"><HestiaMark className="size-4" />{BRAND.name}</span>
            <span className="grid size-7 place-items-center rounded-full bg-white/15 text-[11px] font-medium">SB</span>
          </div>
          <p className="mt-6 px-2 font-mono text-[11px] text-white/60">Lindenweg 8 · {t("homePreviewUnit")}</p>
          <p className="mt-1 px-2 text-[26px] leading-tight font-medium tracking-[-0.02em]">{t("homePreviewTitle")}</p>

          <div className="lg-glass lg-refract mt-5 rounded-[26px] p-4">
            <p className="font-mono text-[11px] text-[#ffb27a]">{t("homePreviewNext")}</p>
            <p className="tabular mt-2 text-[34px] leading-none font-medium tracking-[-0.03em]">{time.replace(/^0/, "")}</p>
            <p className="mt-1 text-[14px] text-white/70">{weekday} · {t("homePreviewHeating")}</p>
            <div className="mt-3 grid grid-cols-6 gap-1">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <span key={index} className={`h-1 rounded-full ${index < 3 ? "bg-white/80" : "bg-white/10"}`} />
              ))}
            </div>
            <div className="mt-3.5 flex items-center gap-2.5 rounded-[18px] bg-black/20 p-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#f5f3f0] text-[11px] font-semibold text-[#1a1310]">WH</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">WarmHaus Heizungstechnik</span>
                <span className="block text-[11px] text-white/60">{t("partner")}</span>
              </span>
              <span className="inline-flex h-8 items-center gap-1 rounded-full bg-brand pr-3 pl-2.5 text-[12px] font-medium text-[#1a1310]">
                <Phone className="size-3 fill-current" strokeWidth={0} />{t("homePreviewCall")}
              </span>
            </div>
          </div>

          <div className="lg-glass mt-3 rounded-[22px] p-3.5">
            <p className="text-[14px] font-medium">{t("homePreviewTap")}</p>
            <p className="mt-0.5 text-[12px] text-white/60">{t(`homePreviewTimes_${tenantPlural(locale, offeredTimes)}`, { count: offeredTimes })}</p>
            <span className="mt-3 flex h-9 items-center justify-center rounded-xl bg-[#ededed] text-[13px] font-medium text-[#141415]">{t("homePreviewPickTime")}</span>
          </div>

          <div className="mt-auto flex items-center gap-2.5 pb-1">
            <div className="lg-glass flex h-14 flex-1 items-center justify-around rounded-full text-[11px] text-white/60">
              <span className="text-white">{t("homePreviewHome")}</span><span>{t("homePreviewVisits")}</span><span>{t("homePreviewMessages")}</span>
            </div>
            <span className="lg-glass grid size-14 place-items-center rounded-full text-2xl font-light">+</span>
          </div>
        </div>
      </div>
    </div>
  );
}
