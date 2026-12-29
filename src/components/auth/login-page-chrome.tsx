"use client";

import Link from "next/link";
import { ArrowLeft, ShoppingBasket } from "lucide-react";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useLocale } from "@/components/i18n/locale-provider";

export function LoginTopBar() {
  const { dict } = useLocale();

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Link
          id="login-back-link"
          href="/plan"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{dict.auth.backToApp}</span>
        </Link>
        <LanguageSwitcher compact />
      </div>

      <div className="mt-6 mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-xs">
          <ShoppingBasket className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            {dict.app.name}
          </h1>
          <p className="text-xs font-medium text-muted-foreground">
            {dict.app.tagline}
          </p>
        </div>
      </div>
    </>
  );
}

export function LoginFooterNote() {
  const { dict } = useLocale();

  return (
    <p className="mt-8 text-center text-xs leading-relaxed text-muted-foreground">
      {dict.auth.footerNote}
    </p>
  );
}
