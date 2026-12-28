import { Suspense } from "react";
import Link from "next/link";
import { LogIn, ShieldCheck, ShoppingBasket } from "lucide-react";
import { isAdminUser } from "@/lib/auth/admin";
import { getDictionary } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "./bottom-nav";

const dict = getDictionary("pl");

async function HeaderAuthStatus() {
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
      <div className="flex items-center gap-1.5">
        {isAdmin && (
          <Link
            id="header-admin-flyers-link"
            href="/admin/flyers"
            aria-label={dict.nav.adminFlyers}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-primary/30 bg-accent px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>{dict.nav.adminShort}</span>
          </Link>
        )}
        <Link
          id="header-profile-pill"
          href="/profile"
          className="flex h-9 max-w-[116px] items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
          <span className="truncate">{userEmail.split("@")[0]}</span>
        </Link>
      </div>
    );
  }

  return (
    <Link
      id="header-login-link"
      href="/login"
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-[#155738]"
    >
      <LogIn className="h-3.5 w-3.5" />
      <span>{dict.profile.signInCta}</span>
    </Link>
  );
}

export function MobileShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background shadow-[0_0_40px_rgba(25,29,26,0.06)]">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border/80 bg-background/95 px-4 py-3 backdrop-blur-md">
        <Link
          id="header-brand-link"
          href="/plan"
          className="flex items-center gap-2.5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-2xs">
            <ShoppingBasket className="h-5 w-5" strokeWidth={2.1} />
          </span>
          <div className="flex flex-col">
            <span className="text-sm font-bold leading-tight tracking-tight text-foreground">
              {dict.app.name}
            </span>
            <span className="text-[11px] font-medium leading-tight text-muted-foreground">
              {dict.app.tagline}
            </span>
          </div>
        </Link>

        <Suspense
          fallback={
            <div className="h-9 w-24 animate-pulse rounded-full bg-secondary" />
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
