import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertCircle, ArrowLeft, ShieldAlert } from "lucide-react";
import { AdminUsageClient } from "@/components/admin/admin-usage-client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAdminAiCascadeOverview } from "@/lib/admin/ai-settings";
import { getAdminUsageReport } from "@/lib/admin/usage";
import { requireAdminUser } from "@/lib/auth/admin";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";

const defaultDict = getDictionary("pl");

export const metadata: Metadata = {
  title: defaultDict.adminUsage.pageTitle,
};

async function AdminUsageGate() {
  const [auth, locale] = await Promise.all([
    requireAdminUser(),
    getServerLocale(),
  ]);
  const dict = getDictionary(locale);

  if (auth.status === "unauthenticated") {
    redirect("/login?next=/admin/usage");
  }

  if (auth.status === "unconfigured") {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md items-center bg-background px-4 py-10 shadow-[0_0_40px_rgba(25,29,26,0.06)]">
        <Card className="w-full border-savings/35">
          <CardHeader className="items-center text-center">
            <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-savings-soft text-savings">
              <AlertCircle className="h-6 w-6" />
            </span>
            <CardTitle>{dict.adminFlyers.unconfiguredTitle}</CardTitle>
            <CardDescription>
              {dict.adminFlyers.unconfiguredDescription}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/plan"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-[#155738]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{dict.adminFlyers.backToApp}</span>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (auth.status === "forbidden") {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md items-center bg-background px-4 py-10 shadow-[0_0_40px_rgba(25,29,26,0.06)]">
        <Card className="w-full border-destructive/30">
          <CardHeader className="items-center text-center">
            <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
              <ShieldAlert className="h-6 w-6" />
            </span>
            <CardTitle>{dict.adminFlyers.forbiddenTitle}</CardTitle>
            <CardDescription>
              {dict.adminFlyers.forbiddenDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {auth.email && (
              <p className="rounded-xl bg-secondary px-3 py-2 text-center font-mono text-xs text-foreground">
                {auth.email}
              </p>
            )}
            <Link
              href="/plan"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-[#155738]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{dict.adminFlyers.backToApp}</span>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md items-center bg-background px-4 py-10 shadow-[0_0_40px_rgba(25,29,26,0.06)]">
        <Card className="w-full border-savings/35">
          <CardHeader className="items-center text-center">
            <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-savings-soft text-savings">
              <AlertCircle className="h-6 w-6" />
            </span>
            <CardTitle>{dict.adminFlyers.unconfiguredTitle}</CardTitle>
            <CardDescription>
              {dict.adminFlyers.unconfiguredDescription}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/plan"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-[#155738]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{dict.adminFlyers.backToApp}</span>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [initialReport, initialAiSettings] = await Promise.all([
    getAdminUsageReport(admin, {
      period: "today",
      sort: "tokens_desc",
    }),
    getAdminAiCascadeOverview(admin),
  ]);

  return (
    <AdminUsageClient
      adminEmail={auth.email}
      initialReport={initialReport}
      initialAiSettings={initialAiSettings}
    />
  );
}

export default function AdminUsagePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-dvh w-full max-w-5xl space-y-4 bg-background px-4 py-6">
          <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="h-32 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-32 animate-pulse rounded-2xl bg-secondary" />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
          </div>
          <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <AdminUsageGate />
    </Suspense>
  );
}
