import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import {
  LoginFooterNote,
  LoginTopBar,
} from "@/components/auth/login-page-chrome";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { getDictionary } from "@/lib/i18n";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const dict = getDictionary("pl");

export const metadata: Metadata = {
  title: dict.profile.signInCta,
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string; error_code?: string; next?: string }>;
}

async function LoginFormSection({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; error_code?: string; next?: string }>;
}) {
  const { error, error_code, next } = await searchParams;
  const safeNext = sanitizeNextPath(next);
  const { isConfigured } = getSupabaseConfig();

  if (isConfigured) {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        redirect(safeNext);
      }
    }
  }

  return (
    <LoginForm
      isSupabaseConfigured={isConfigured}
      initialError={error_code || error}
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
