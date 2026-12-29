import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertCircle, ArrowLeft, ShieldAlert } from "lucide-react";
import { AdminFlyersClient } from "@/components/admin/admin-flyers-client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireAdminUser } from "@/lib/auth/admin";
import { getWarsawTodayIso, listManagedFlyers } from "@/lib/flyers/lifecycle";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";

const defaultDict = getDictionary("pl");

export const metadata: Metadata = {
  title: defaultDict.adminFlyers.pageTitle,
};

function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

async function AdminFlyersGate() {
  const [auth, locale] = await Promise.all([
    requireAdminUser(),
    getServerLocale(),
  ]);
  const dict = getDictionary(locale);

  if (auth.status === "unauthenticated") {
    redirect("/login?next=/admin/flyers");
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

  const todayIso = getWarsawTodayIso();
  const nextWeekIso = addDaysIso(todayIso, 6);
  const admin = createAdminClient();
  const initialFlyers = admin ? await listManagedFlyers(admin, todayIso) : [];

  return (
    <AdminFlyersClient
      adminEmail={auth.email}
      defaultValidFrom={todayIso}
      defaultValidTo={nextWeekIso}
      todayIso={todayIso}
      initialFlyers={initialFlyers}
    />
  );
}

export default function AdminFlyersPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-dvh w-full max-w-5xl space-y-4 bg-background px-4 py-6">
          <div className="h-20 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-80 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <AdminFlyersGate />
    </Suspense>
  );
}
