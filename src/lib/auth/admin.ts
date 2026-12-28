import { createClient } from "@/lib/supabase/server";

/**
 * Checks whether the given email matches any configured ADMIN_EMAIL entry
 * (supports a single email or a comma-separated list).
 */
export function isAdminUser(email: string | null | undefined): boolean {
  if (!email) {
    return false;
  }

  const rawAdminEmails = process.env.ADMIN_EMAIL;
  if (!rawAdminEmails) {
    return false;
  }

  const allowedEmails = rawAdminEmails
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0);

  if (allowedEmails.length === 0) {
    return false;
  }

  return allowedEmails.includes(email.trim().toLowerCase());
}

export type AdminAuthResult =
  | { status: "unconfigured" }
  | { status: "unauthenticated" }
  | { status: "forbidden"; email: string | null }
  | { status: "authorized"; userId: string; email: string };

/**
 * Server-side guard enforcing both Supabase Auth and ADMIN_EMAIL allowlist.
 */
export async function requireAdminUser(): Promise<AdminAuthResult> {
  const supabase = await createClient();
  if (!supabase) {
    return { status: "unconfigured" };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "unauthenticated" };
  }

  const email = user.email ?? null;
  if (!isAdminUser(email) || !email || !user.email_confirmed_at) {
    return { status: "forbidden", email };
  }

  return {
    status: "authorized",
    userId: user.id,
    email,
  };
}
