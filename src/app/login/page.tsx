import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import {
  LoginFooterNote,
  LoginTopBar,
} from "@/components/auth/login-page-chrome";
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
        <LoginTopBar />

        <Suspense
          fallback={
            <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
          }
        >
          <LoginFormSection searchParams={searchParams} />
        </Suspense>
      </div>

      <LoginFooterNote />
    </div>
  );
}
