import type { CSSProperties } from "react";

/**
 * Hand-picked light palettes for the tenant app's backdrop. Each person gets
 * one, chosen from their id, so their home always has the same glow.
 */
const palettes = [
  { name: "Ember", colors: ["#ff7a2e", "#9e3a55", "#5a3ac8", "#ffb547"] },
  { name: "Rose", colors: ["#e8577e", "#b0452f", "#6a3db8", "#ff9a6b"] },
  { name: "Sea", colors: ["#2f9fb3", "#3a5fc8", "#7a3aa8", "#5fd0b0"] },
  { name: "Moss", colors: ["#7fae4a", "#3f8a6e", "#b5682e", "#d6c25a"] },
  { name: "Dusk", colors: ["#c25ad6", "#e0784a", "#3a4fc8", "#ff9f80"] },
] as const;

export function paletteFor(seed: string) {
  // FNV-1a: spreads similar ids across the palettes.
  let hash = 2166136261;
  for (const char of seed) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return palettes[hash % palettes.length];
}

export function HearthBackdrop({ seed, contained = false }: { seed: string; contained?: boolean }) {
  const [h1, h2, h3, h4] = paletteFor(seed).colors;
  return (
    <div aria-hidden="true" className={contained ? "hearth hearth-contained" : "hearth"} style={{ "--h1": h1, "--h2": h2, "--h3": h3, "--h4": h4 } as CSSProperties}>
      <i /><i /><i /><i />
    </div>
  );
}

/** The SVG filter the glass uses to bend what is behind its edges (Chromium). */
export function RefractFilter() {
  return (
    <svg width="0" height="0" aria-hidden="true" className="absolute">
      <filter id="hestia-refract" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.006 0.009" numOctaves="2" seed="11" result="noise" />
        <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale="60" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
