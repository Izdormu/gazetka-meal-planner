import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ShoppingBasket } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { getDictionary } from "@/lib/i18n";
import { getSupabaseConfig } from "@/lib/supabase/config";

const dict = getDictionary("pl");

export const metadata: Metadata = {
  title: dict.profile.signInCta,
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string; next?: string }>;
}

async function LoginFormSection({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const safeNext = sanitizeNextPath(next);
  const { isConfigured } = getSupabaseConfig();

  return (
    <LoginForm
      isSupabaseConfigured={isConfigured}
      initialError={error}
      nextPath={safeNext}
    />
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between bg-background px-4 py-6 shadow-[0_0_40px_rgba(25,29,26,0.06)]">
      <div>
        <Link
          id="login-back-link"
          href="/plan"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{dict.auth.backToApp}</span>
        </Link>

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

        <Suspense
          fallback={
            <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
          }
        >
          <LoginFormSection searchParams={searchParams} />
        </Suspense>
      </div>

      <p className="mt-8 text-center text-xs leading-relaxed text-muted-foreground">
        {dict.auth.footerNote}
      </p>
    </div>
  );
}
