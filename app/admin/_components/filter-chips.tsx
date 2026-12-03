"use client";

import { Button } from "@/components/ui/button";

export function FilterChips<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value | null;
  onChange: (value: Value) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Button
          key={option.value}
          type="button"
          variant="outline"
          aria-pressed={option.value === value}
          className="h-9 min-w-11 rounded-lg bg-card px-3 text-[13px] text-muted-foreground hover:text-foreground aria-pressed:border-foreground/15 aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}
