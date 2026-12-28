import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanShell } from "@/components/plan/plan-shell";
import { getDictionary } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

const dict = getDictionary("pl");

export const metadata: Metadata = {
  title: dict.nav.plan,
};

async function PlanContent() {
  let isAuthenticated = false;

  const supabase = await createClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isAuthenticated = Boolean(user);
  }

  return <PlanShell isAuthenticated={isAuthenticated} />;
}

export default function PlanPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <PlanContent />
    </Suspense>
  );
}
