import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import {
  classifyCallbackError,
  type AuthCallbackErrorCode,
} from "@/lib/auth/magic-link";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "magiclink",
  "email",
  "signup",
  "recovery",
  "email_change",
]);

/**
 * Handles OAuth (Google) PKCE code exchange and Magic Link / Email OTP callbacks
 * from Supabase Auth.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type");
  const errorCodeParam = searchParams.get("error_code");
  const errorDescriptionParam = searchParams.get("error_description");
  const safeNext = sanitizeNextPath(searchParams.get("next"));
  const encodedNext = encodeURIComponent(safeNext);

  const supabase = await createClient();
  if (supabase) {
    let callbackError: AuthCallbackErrorCode = "link_expired";

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
      callbackError = classifyCallbackError(error);
    } else if (
      tokenHash &&
      typeParam &&
      ALLOWED_OTP_TYPES.has(typeParam as EmailOtpType)
    ) {
      const { error } = await supabase.auth.verifyOtp({
        type: typeParam as EmailOtpType,
        token_hash: tokenHash,
      });
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
      callbackError = classifyCallbackError(error);
    } else if (errorCodeParam || errorDescriptionParam) {
      callbackError = classifyCallbackError({
        code: errorCodeParam ?? undefined,
        message: errorDescriptionParam ?? undefined,
      });
    }

    // Avoid showing a stale expired-link error if the user is already signed in
    // (e.g., reopening a consumed Magic Link or refreshing the callback URL).
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }

    return NextResponse.redirect(
      `${origin}/login?error=${callbackError}&next=${encodedNext}`
    );
  }

  return NextResponse.redirect(
    `${origin}/login?error=auth_callback_failed&next=${encodedNext}`
  );
}
