"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  isRateLimitAuthError,
  MAGIC_LINK_COOLDOWN_SEC,
  normalizeAuthEmail,
  parseCooldownSecondsFromError,
  readMagicLinkCooldownRemaining,
  writeMagicLinkCooldown,
} from "@/lib/auth/magic-link";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { MagicLinkFormSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/client";

const IS_MAGIC_LINK_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_MAGIC_LINK === "true";

type LoginErrorKind =
  | "browser_mismatch"
  | "link_expired"
  | "callback"
  | "rate_limit"
  | "invalid_email"
  | "supabase_missing"
  | "generic"
  | null;

interface LoginFormProps {
  isSupabaseConfigured: boolean;
  initialError?: string;
  nextPath?: string;
}

function mapInitialErrorKind(initialError?: string): LoginErrorKind {
  switch (initialError) {
    case "browser_mismatch":
      return "browser_mismatch";
    case "link_expired":
    case "otp_expired":
      return "link_expired";
    case "auth_callback_failed":
    case "access_denied":
      return "callback";
    default:
      return null;
  }
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

export function LoginForm({
  isSupabaseConfigured,
  initialError,
  nextPath = "/plan",
}: LoginFormProps) {
  const { dict } = useLocale();
  const [email, setEmail] = useState("");
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [magicLinkSentTo, setMagicLinkSentTo] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [errorKind, setErrorKind] = useState<LoginErrorKind>(() =>
    mapInitialErrorKind(initialError)
  );

  // Synchronous locks block rapid double-taps before React commits disabled state.
  const magicLinkSubmittingRef = useRef(false);
  const googleSubmittingRef = useRef(false);

  const safeNext = sanitizeNextPath(nextPath);
  const encodedNext = encodeURIComponent(safeNext);
  const activeEmail = magicLinkSentTo ?? email;

  // Keep per-email cooldown synced from sessionStorage and resilient to iOS tab sleep.
  useEffect(() => {
    const syncTimer = window.setTimeout(() => {
      setCooldownSec(readMagicLinkCooldownRemaining(activeEmail));
    }, 0);

    return () => {
      window.clearTimeout(syncTimer);
    };
  }, [activeEmail]);

  useEffect(() => {
    if (cooldownSec <= 0) return;

    const intervalId = window.setInterval(() => {
      const remaining = readMagicLinkCooldownRemaining(activeEmail);
      setCooldownSec(remaining);
      if (remaining <= 0) {
        window.clearInterval(intervalId);
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [activeEmail, cooldownSec]);

  function resolveErrorMessage(kind: LoginErrorKind): string | null {
    switch (kind) {
      case "browser_mismatch":
        return dict.auth.browserMismatchError;
      case "link_expired":
        return dict.auth.linkExpiredError;
      case "callback":
        return dict.auth.callbackError;
      case "rate_limit":
        return dict.auth.rateLimitError;
      case "invalid_email":
        return dict.auth.invalidEmailError;
      case "supabase_missing":
        return dict.auth.supabaseMissingDescription;
      case "generic":
        return dict.auth.genericAuthError;
      default:
        return null;
    }
  }

  const errorMessage = resolveErrorMessage(errorKind);

  async function handleGoogleLogin() {
    if (googleSubmittingRef.current || magicLinkSubmittingRef.current) return;
    setErrorKind(null);

    const supabase = createClient();
    if (!supabase) {
      setErrorKind("supabase_missing");
      return;
    }

    googleSubmittingRef.current = true;
    setIsGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodedNext}`,
        },
      });

      if (error) {
        setErrorKind("generic");
        googleSubmittingRef.current = false;
        setIsGoogleLoading(false);
      }
    } catch {
      setErrorKind("generic");
      googleSubmittingRef.current = false;
      setIsGoogleLoading(false);
    }
  }

  async function sendMagicLink(targetEmail: string) {
    if (
      !IS_MAGIC_LINK_ENABLED ||
      magicLinkSubmittingRef.current ||
      googleSubmittingRef.current
    ) {
      return;
    }
    setErrorKind(null);

    const parsed = MagicLinkFormSchema.safeParse({ email: targetEmail });
    if (!parsed.success) {
      setErrorKind("invalid_email");
      return;
    }

    const normalized = normalizeAuthEmail(parsed.data.email);
    const activeCooldown = readMagicLinkCooldownRemaining(normalized);
    if (activeCooldown > 0) {
      setCooldownSec(activeCooldown);
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setErrorKind("supabase_missing");
      return;
    }

    magicLinkSubmittingRef.current = true;
    setIsEmailLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: normalized,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodedNext}`,
        },
      });

      if (error) {
        if (isRateLimitAuthError(error)) {
          const waitSec = writeMagicLinkCooldown(
            normalized,
            parseCooldownSecondsFromError(error)
          );
          setCooldownSec(waitSec);
          setErrorKind("rate_limit");
          return;
        }
        setErrorKind("generic");
        return;
      }

      const waitSec = writeMagicLinkCooldown(
        normalized,
        MAGIC_LINK_COOLDOWN_SEC
      );
      setCooldownSec(waitSec);
      setMagicLinkSentTo(normalized);
      setEmail(normalized);
    } catch {
      setErrorKind("generic");
    } finally {
      magicLinkSubmittingRef.current = false;
      setIsEmailLoading(false);
    }
  }

  function handleMagicLinkSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMagicLink(email);
  }

  if (IS_MAGIC_LINK_ENABLED && magicLinkSentTo) {
    const resendDisabled =
      cooldownSec > 0 ||
      isEmailLoading ||
      isGoogleLoading ||
      !isSupabaseConfigured;

    return (
      <Card className="border-emerald-500/30 bg-card shadow-sm">
        <CardHeader className="items-center pb-3 text-center">
          <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <CardTitle>{dict.auth.magicLinkSentTitle}</CardTitle>
          <CardDescription>
            {dict.auth.magicLinkSentDescription}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-3 text-center">
            <p className="text-[11px] font-medium uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              {dict.auth.magicLinkSentToLabel}
            </p>
            <p className="mt-1 break-all font-mono text-xs font-semibold text-foreground">
              {magicLinkSentTo}
            </p>
          </div>

          <ul className="space-y-2 rounded-xl border border-border bg-secondary/50 p-3 text-xs leading-relaxed text-muted-foreground">
            <li className="flex items-start gap-2">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>{dict.auth.magicLinkSentArriveHint}</span>
            </li>
            <li className="flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>{dict.auth.magicLinkSameBrowserHint}</span>
            </li>
          </ul>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="space-y-2">
            <Button
              id="login-resend-magic-link-button"
              type="button"
              variant="secondary"
              className="w-full"
              disabled={resendDisabled}
              onClick={() => void sendMagicLink(magicLinkSentTo)}
            >
              <RefreshCw
                className={`h-4 w-4 ${isEmailLoading ? "animate-spin" : ""}`}
              />
              <span>
                {isEmailLoading
                  ? dict.auth.magicLinkLoading
                  : cooldownSec > 0
                    ? `${dict.auth.magicLinkResendWaitPrefix} ${cooldownSec} ${dict.auth.magicLinkSecondsUnit}`
                    : dict.auth.magicLinkResendCta}
              </span>
            </Button>

            <Button
              id="login-send-another-button"
              type="button"
              variant="ghost"
              className="w-full"
              disabled={isEmailLoading || isGoogleLoading}
              onClick={() => {
                setMagicLinkSentTo(null);
                setErrorKind(null);
                setEmail("");
                setCooldownSec(0);
              }}
            >
              {dict.auth.changeEmailCta}
            </Button>
          </div>

          <Separator />

          <div className="space-y-2.5">
            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              {dict.auth.magicLinkGoogleFallbackHint}
            </p>
            <Button
              id="login-google-fallback-button"
              type="button"
              variant="outline"
              size="lg"
              className="w-full bg-card font-semibold"
              disabled={
                isGoogleLoading || isEmailLoading || !isSupabaseConfigured
              }
              onClick={handleGoogleLogin}
            >
              <GoogleIcon />
              <span>
                {isGoogleLoading
                  ? dict.auth.googleLoading
                  : dict.auth.googleCta}
              </span>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-lg">{dict.auth.title}</CardTitle>
        <CardDescription>{dict.auth.subtitle}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!isSupabaseConfigured && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-savings/30 bg-savings-soft/65 p-3 text-xs leading-relaxed text-foreground"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-savings" />
            <div>
              <p className="font-semibold">{dict.auth.supabaseMissingTitle}</p>
              <p className="mt-0.5 text-muted-foreground">
                {dict.auth.supabaseMissingDescription}
              </p>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Google OAuth */}
        <Button
          id="login-google-button"
          type="button"
          variant="outline"
          size="lg"
          className="w-full bg-card font-semibold"
          disabled={isGoogleLoading || isEmailLoading || !isSupabaseConfigured}
          onClick={handleGoogleLogin}
        >
          <GoogleIcon />
          <span>
            {isGoogleLoading ? dict.auth.googleLoading : dict.auth.googleCta}
          </span>
        </Button>

        {IS_MAGIC_LINK_ENABLED && (
          <>
            <div className="relative flex items-center py-1">
              <Separator className="flex-1" />
              <span className="px-3 text-xs font-medium text-muted-foreground">
                {dict.auth.dividerOr}
              </span>
              <Separator className="flex-1" />
            </div>

            {/* Magic Link form */}
            <form
              onSubmit={handleMagicLinkSubmit}
              className="space-y-3"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="login-email-input">
                  {dict.auth.emailLabel}
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-email-input"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder={dict.auth.emailPlaceholder}
                    className="pl-10"
                    value={email}
                    onChange={(e) => {
                      const next = e.target.value;
                      setEmail(next);
                      setCooldownSec(readMagicLinkCooldownRemaining(next));
                      if (errorKind === "invalid_email") {
                        setErrorKind(null);
                      }
                    }}
                    disabled={isEmailLoading || isGoogleLoading}
                  />
                </div>
              </div>

              <Button
                id="login-magic-link-button"
                type="submit"
                size="lg"
                className="w-full"
                disabled={
                  isEmailLoading ||
                  isGoogleLoading ||
                  cooldownSec > 0 ||
                  !isSupabaseConfigured
                }
              >
                {cooldownSec > 0 ? (
                  <Clock className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>
                  {isEmailLoading
                    ? dict.auth.magicLinkLoading
                    : cooldownSec > 0
                      ? `${dict.auth.magicLinkResendWaitPrefix} ${cooldownSec} ${dict.auth.magicLinkSecondsUnit}`
                      : dict.auth.magicLinkCta}
                </span>
              </Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
