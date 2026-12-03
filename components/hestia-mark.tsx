import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

/** The Hestia mark: an H built from three capsules, flat in the ember accent. */
export function HestiaMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={cn("size-6 shrink-0 text-brand", className)} fill="currentColor">
      <rect x="5" y="4" width="7.5" height="24" rx="3.75" />
      <rect x="19.5" y="4" width="7.5" height="24" rx="3.75" />
      <rect x="8" y="12.75" width="16" height="6.5" rx="3.25" />
    </svg>
  );
}

export function HestiaWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <HestiaMark />
      <span className="text-[17px] font-semibold tracking-[-0.01em]">{BRAND.name}</span>
    </span>
  );
}
