"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Mail, Sparkles } from "lucide-react";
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
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { useLocale } from "@/components/i18n/locale-provider";
import { MagicLinkFormSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/client";

interface LoginFormProps {
  isSupabaseConfigured: boolean;
  initialError?: string;
  nextPath?: string;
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
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialError === "auth_callback_failed" ? dict.auth.callbackError : null
  );

  const safeNext = sanitizeNextPath(nextPath);
  const encodedNext = encodeURIComponent(safeNext);

  async function handleGoogleLogin() {
    setErrorMessage(null);
    const supabase = createClient();

    if (!supabase) {
      setErrorMessage(dict.auth.supabaseMissingDescription);
      return;
    }

    setIsGoogleLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodedNext}`,
      },
    });

    if (error) {
      setErrorMessage(dict.auth.genericAuthError);
      setIsGoogleLoading(false);
    }
  }

  async function handleMagicLinkSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const parsed = MagicLinkFormSchema.safeParse({ email });
    if (!parsed.success) {
      setErrorMessage(dict.auth.invalidEmailError);
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setErrorMessage(dict.auth.supabaseMissingDescription);
      return;
    }

    setIsEmailLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodedNext}`,
      },
    });

    setIsEmailLoading(false);

    if (error) {
      setErrorMessage(dict.auth.genericAuthError);
      return;
    }

    setMagicLinkSentTo(parsed.data.email);
  }

  if (magicLinkSentTo) {
    return (
      <Card>
        <CardHeader className="items-center text-center">
          <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <CardTitle>{dict.auth.magicLinkSentTitle}</CardTitle>
          <CardDescription>
            {dict.auth.magicLinkSentDescription}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl bg-secondary px-3.5 py-2.5 text-center font-mono text-xs font-medium text-foreground">
            {magicLinkSentTo}
          </div>
          <Button
            id="login-send-another-button"
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              setMagicLinkSentTo(null);
              setEmail("");
            }}
          >
            {dict.auth.sendAnotherLink}
          </Button>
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
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-4 w-4 shrink-0"
          >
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
          <span>
            {isGoogleLoading ? dict.auth.googleLoading : dict.auth.googleCta}
          </span>
        </Button>

        <div className="relative flex items-center py-1">
          <Separator className="flex-1" />
          <span className="px-3 text-xs font-medium text-muted-foreground">
            {dict.auth.dividerOr}
          </span>
          <Separator className="flex-1" />
        </div>

        {/* Magic Link form */}
        <form onSubmit={handleMagicLinkSubmit} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="login-email-input">{dict.auth.emailLabel}</Label>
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
                onChange={(e) => setEmail(e.target.value)}
                disabled={isEmailLoading || isGoogleLoading}
              />
            </div>
          </div>

          <Button
            id="login-magic-link-button"
            type="submit"
            size="lg"
            className="w-full"
            disabled={isEmailLoading || isGoogleLoading || !isSupabaseConfigured}
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {isEmailLoading
                ? dict.auth.magicLinkLoading
                : dict.auth.magicLinkCta}
            </span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
