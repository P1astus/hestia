import { ArrowRight, Home, LayoutDashboard, Phone, Smartphone, Wrench } from "lucide-react";
import Link from "next/link";
import { HearthBackdrop, RefractFilter } from "@/components/hearth-backdrop";
import { HestiaMark, HestiaWordmark } from "@/components/hestia-mark";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { ResetDemoButton } from "./admin/_components/reset-demo-button";

const steps = [
  {
    title: "One sentence",
    body: "The tenant writes what's wrong in their own words. No form, no category picker.",
  },
  {
    title: "The right company",
    body: "AI reads the problem. A formula, not the AI, picks the company: 50% reviews, 30% price, 20% distance, partners first.",
  },
  {
    title: "Booked with consent",
    body: "The tenant taps a time. Their contact goes to the company only after they agree. No calendar? Our voice agent calls and asks.",
  },
  {
    title: "Paid and rated",
    body: "The job is paid from the owner's wallet with no commission, then rated. Bad scores drop a company from matching.",
  },
];

const views = [
  { name: "Owner", description: "Approve costs, see every repair and the wallet", href: "/owner?as=p_maria", icon: Home },
  { name: "Tenant", description: "Report a problem and book a time on the phone", href: "/tenant?as=p_lena", icon: Smartphone },
  { name: "Partner", description: "Receive jobs, mark them done, send the invoice", href: "/partner?as=c_warmhaus", icon: Wrench },
  { name: "Operations", description: "Every ticket, company and invoice in one place", href: "/admin", icon: LayoutDashboard },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="glass sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/" className="pressable inline-flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
            <HestiaWordmark />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1">
            <a href="#how" className="hidden min-h-9 items-center rounded-lg px-3 text-sm text-muted-foreground hover:text-foreground sm:inline-flex">How it works</a>
            <a href="#views" className="hidden min-h-9 items-center rounded-lg px-3 text-sm text-muted-foreground hover:text-foreground sm:inline-flex">Views</a>
            <Button asChild size="sm" className="ml-2"><Link href="/demo" prefetch={false}>Live demo</Link></Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 sm:px-8 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1fr_auto] lg:gap-20 lg:py-12">
          <div className="stagger max-w-xl">
            <p className="font-mono text-xs text-brand-text">For landlords and property managers</p>
            <h1 className="mt-5 text-[clamp(40px,6vw,68px)] leading-[1.04] font-medium tracking-[-0.03em]">
              Repairs,<br />done for you
            </h1>
            <p className="mt-6 max-w-[36rem] text-lg leading-8 text-muted-foreground">
              {BRAND.description} Companies pay no commission.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/demo" prefetch={false}>Open the live demo <ArrowRight aria-hidden="true" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/owner?as=p_maria" prefetch={false}>See the owner view</Link>
              </Button>
            </div>
          </div>
          <PhonePreview />
        </section>

        <section id="how" aria-labelledby="how-heading" className="border-t">
          <div className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-24 sm:px-8">
            <h2 id="how-heading" className="max-w-[22ch] text-[clamp(28px,3.4vw,36px)] leading-tight font-medium tracking-[-0.02em]">
              From &ldquo;it&rsquo;s broken&rdquo; to fixed, paid and rated
            </h2>
            <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, index) => (
                <li key={step.title} className="flex flex-col bg-background p-6">
                  <span aria-hidden="true" className="font-mono text-xs text-faint tabular-nums">0{index + 1}</span>
                  <h3 className="mt-6 font-medium lg:mt-10">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="views" aria-labelledby="views-heading" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pb-24 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="views-heading" className="text-[clamp(28px,3.4vw,36px)] leading-tight font-medium tracking-[-0.02em]">
              Four views, one live state
            </h2>
            <Button asChild variant="outline"><Link href="/demo" prefetch={false}>All four side by side</Link></Button>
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
                    <span className="block font-medium">{name}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
                  </span>
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-muted-foreground sm:px-8">
          <span className="flex items-center gap-2.5"><HestiaMark className="size-4" />Prototype · every person, home and company in the demo is fictional</span>
          <ResetDemoButton />
        </div>
      </footer>
    </div>
  );
}

/** The one bright moment: a still of the tenant app, in its own liquid glass. */
function PhonePreview() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-[300px] shrink-0 select-none sm:w-[320px]">
      <RefractFilter />
      <div className="relative isolate h-[600px] overflow-hidden rounded-[44px] border border-white/10 bg-[#120e0c] p-4 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)] sm:h-[640px]">
        <HearthBackdrop seed="p_lena" contained />
        <div className="relative z-10 flex h-full flex-col text-[#f5f3f0]">
          <div className="flex items-center justify-between px-2 pt-2">
            <span className="flex items-center gap-1.5 text-[13px] font-medium"><HestiaMark className="size-4" />Hestia</span>
            <span className="grid size-7 place-items-center rounded-full bg-white/15 text-[11px] font-medium">SB</span>
          </div>
          <p className="mt-6 px-2 font-mono text-[11px] text-white/60">Lindenweg 8 · Flat 2</p>
          <p className="mt-1 px-2 text-[26px] leading-tight font-medium tracking-[-0.02em]">Your home</p>

          <div className="lg-glass lg-refract mt-5 rounded-[26px] p-4">
            <p className="font-mono text-[11px] text-[#ffb27a]">Next visit</p>
            <p className="tabular mt-2 text-[34px] leading-none font-medium tracking-[-0.03em]">9:00</p>
            <p className="mt-1 text-[14px] text-white/70">Mon · Heating cold in every room</p>
            <div className="mt-3 grid grid-cols-6 gap-1">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <span key={index} className={`h-1 rounded-full ${index < 3 ? "bg-white/80" : "bg-white/10"}`} />
              ))}
            </div>
            <div className="mt-3.5 flex items-center gap-2.5 rounded-[18px] bg-black/20 p-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#f5f3f0] text-[11px] font-semibold text-[#1a1310]">WH</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">WarmHaus Heizungstechnik</span>
                <span className="block text-[11px] text-white/60">Partner</span>
              </span>
              <span className="inline-flex h-8 items-center gap-1 rounded-full bg-brand pr-3 pl-2.5 text-[12px] font-medium text-[#1a1310]">
                <Phone className="size-3 fill-current" strokeWidth={0} />Call
              </span>
            </div>
          </div>

          <div className="lg-glass mt-3 rounded-[22px] p-3.5">
            <p className="text-[14px] font-medium">Dripping kitchen tap</p>
            <p className="mt-0.5 text-[12px] text-white/60">WarmHaus offered 3 times</p>
            <span className="mt-3 flex h-9 items-center justify-center rounded-xl bg-[#ededed] text-[13px] font-medium text-[#141415]">Pick a time</span>
          </div>

          <div className="mt-auto flex items-center gap-2.5 pb-1">
            <div className="lg-glass flex h-14 flex-1 items-center justify-around rounded-full text-[11px] text-white/60">
              <span className="text-white">Home</span><span>Visits</span><span>Messages</span>
            </div>
            <span className="lg-glass grid size-14 place-items-center rounded-full text-2xl font-light">+</span>
          </div>
        </div>
      </div>
    </div>
  );
}
