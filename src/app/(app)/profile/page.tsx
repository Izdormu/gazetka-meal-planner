import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileShell } from "@/components/profile/profile-shell";
import { isAdminUser } from "@/lib/auth/admin";
import { getDictionary } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { getUserAiQuota } from "@/lib/user-quota";
import type { UserProfileRow } from "@/types/database";
import type { UserAiQuota } from "@/types/quota";

const dict = getDictionary("pl");

export const metadata: Metadata = {
  title: dict.nav.profile,
};

async function ProfileContent() {
  let userId: string | null = null;
  let userEmail: string | null = null;
  let isAdmin = false;
  let profile: UserProfileRow | null = null;
  let quota: UserAiQuota | null = null;

  const supabase = await createClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      userId = user.id;
      userEmail = user.email ?? null;
      isAdmin = Boolean(
        user.email && user.email_confirmed_at && isAdminUser(user.email)
      );

      const [{ data }, fetchedQuota] = await Promise.all([
        supabase
          .from("user_profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        getUserAiQuota(
          user.id,
          user.email,
          Boolean(user.email_confirmed_at),
          supabase
        ),
      ]);

      profile = data;
      quota = fetchedQuota;
    }
  }

  return (
    <ProfileShell
      userId={userId}
      userEmail={userEmail}
      isAdmin={isAdmin}
      initialProfile={profile}
      initialQuota={quota}
    />
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-96 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
