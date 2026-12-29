"use client";

import { useLocale } from "./locale-provider";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/i18n";

const OPTIONS: readonly { value: Locale; label: string }[] = [
  { value: "pl", label: "PL" },
  { value: "ua", label: "UA" },
] as const;

export function LanguageSwitcher({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { locale, setLocale } = useLocale();

  return (
    <div
      role="group"
      aria-label="PL / UA"
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-card p-0.5",
        compact ? "h-8" : "h-10",
        className
      )}
    >
      {OPTIONS.map((option) => {
        const active = locale === option.value;
        return (
          <button
            key={option.value}
            id={`lang-switch-${option.value}${compact ? "-compact" : ""}`}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (!active) {
                setLocale(option.value);
              }
            }}
            className={cn(
              "rounded-full font-semibold transition-colors cursor-pointer",
              compact
                ? "h-6.5 px-2 text-[11px] leading-none"
                : "h-8.5 px-3.5 text-xs",
              active
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
