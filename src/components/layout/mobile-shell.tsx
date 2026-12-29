import { Suspense } from "react";
import Link from "next/link";
import { LogIn, ShieldCheck } from "lucide-react";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { isAdminUser } from "@/lib/auth/admin";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "./bottom-nav";
import { HeaderBrand } from "./header-brand";

async function HeaderAuthStatus() {
  const dict = getDictionary(await getServerLocale());
  let userEmail: string | null = null;
  let isAdmin = false;

  const supabase = await createClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userEmail = user?.email ?? null;
    isAdmin = Boolean(
      user?.email && user.email_confirmed_at && isAdminUser(user.email)
    );
  }

  if (userEmail) {
    return (
      <div className="flex shrink-0 items-center gap-1.5">
        <LanguageSwitcher compact />
        {isAdmin && (
          <Link
            id="header-admin-flyers-link"
            href="/admin/flyers"
            aria-label={dict.nav.adminFlyers}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-primary/30 bg-accent px-2 text-[11px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{dict.nav.adminShort}</span>
          </Link>
        )}
        <Link
          id="header-profile-pill"
          href="/profile"
          className="flex h-8 max-w-[92px] items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
          <span className="truncate">{userEmail.split("@")[0]}</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <LanguageSwitcher compact />
      <Link
        id="header-login-link"
        href="/login"
        className="inline-flex h-8 items-center gap-1 rounded-full bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground transition-colors hover:bg-[#155738]"
      >
        <LogIn className="h-3.5 w-3.5" />
        <span>{dict.profile.signInCta}</span>
      </Link>
    </div>
  );
}

export function MobileShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background shadow-[0_0_40px_rgba(25,29,26,0.06)]">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border/80 bg-background/95 px-3.5 py-2.5 backdrop-blur-md">
        <HeaderBrand />

        <Suspense
          fallback={
            <div className="h-8 w-28 animate-pulse rounded-full bg-secondary" />
          }
        >
          <HeaderAuthStatus />
        </Suspense>
      </header>

      <main className="flex-1 px-4 pt-5 safe-content-pad">{children}</main>

      <BottomNav />
    </div>
  );
}
