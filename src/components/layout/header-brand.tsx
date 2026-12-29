"use client";

import Link from "next/link";
import { ShoppingBasket } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";

export function HeaderBrand() {
  const { dict } = useLocale();

  return (
    <Link
      id="header-brand-link"
      href="/plan"
      className="flex min-w-0 items-center gap-2"
    >
      <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-2xs">
        <ShoppingBasket className="h-4.5 w-4.5" strokeWidth={2.1} />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-bold leading-tight tracking-tight text-foreground">
          {dict.app.name}
        </span>
        <span className="truncate text-[10px] font-medium leading-tight text-muted-foreground">
          {dict.app.tagline}
        </span>
      </div>
    </Link>
  );
}
