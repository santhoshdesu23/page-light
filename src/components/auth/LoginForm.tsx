"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
} from "lucide-react";
import { authClient, resolveSafeRedirect } from "@/lib/auth-client";

interface LoginFormProps {
  judgeDemoEnabled: boolean;
  googleEnabled: boolean;
  authConfigured: boolean;
  redirectTo?: string;
}

export function LoginForm({
  judgeDemoEnabled,
  googleEnabled,
  authConfigured,
  redirectTo,
}: LoginFormProps) {
  const router = useRouter();
  const safeRedirect = resolveSafeRedirect(redirectTo, "/profile");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isJudgeLoading, setIsJudgeLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleEmailLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || isJudgeLoading) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const res = await authClient.signIn.email({
        email: trimmedEmail,
        password,
        rememberMe,
      });

      if (res.error) {
        setErrorMessage(
          res.error.message || "Invalid email or password. Please try again."
        );
        return;
      }

      router.push(safeRedirect);
      router.refresh();
    } catch {
      setErrorMessage("Unable to sign in right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleJudgeLogin() {
    if (isSubmitting || isJudgeLoading || !judgeDemoEnabled) return;
    setErrorMessage(null);
    setIsJudgeLoading(true);

    try {
      // Reuse existing valid session if already authenticated
      const existing = await authClient.getSession();
      if (existing.data?.user) {
        router.push(safeRedirect);
        router.refresh();
        return;
      }

      const res = await authClient.signIn.anonymous();
      if (res.error) {
        setErrorMessage(
          res.error.message || "Could not start Judge Demo session."
        );
        return;
      }

      router.push(safeRedirect);
      router.refresh();
    } catch {
      setErrorMessage("Could not start Judge Demo session. Please try again.");
    } finally {
      setIsJudgeLoading(false);
    }
  }

  async function handleGoogleLogin() {
    if (isSubmitting || isJudgeLoading || !googleEnabled) return;
    setErrorMessage(null);
    await authClient.signIn.social({
      provider: "google",
      callbackURL: safeRedirect,
    });
  }

  return (
    <div className="min-h-screen bg-[var(--pl-bg)] px-4 py-10 text-[var(--pl-fg)]">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--pl-muted)] hover:text-[var(--pl-fg)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to PageLight</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--pl-fg)]">
            <BookOpen className="h-4 w-4 text-[var(--pl-accent)]" aria-hidden="true" />
            <span>PageLight</span>
          </span>
        </div>

        <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--pl-fg)]">
            Welcome back to PageLight
          </h1>
          <p className="mt-1 text-sm text-[var(--pl-muted)]">
            Continue your reading journey.
          </p>

          {!authConfigured && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] p-3 text-xs text-[var(--pl-danger-fg)]"
            >
              Authentication is currently unavailable because database configuration is missing. You can still browse PageLight on the homepage.
            </div>
          )}

          {judgeDemoEnabled && authConfigured && (
            <div className="mt-5 rounded-xl border border-[var(--pl-accent)]/40 bg-[var(--pl-accent-soft)] p-4">
              <button
                type="button"
                onClick={() => void handleJudgeLogin()}
                disabled={isJudgeLoading || isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--pl-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--pl-accent-fg)] transition-colors hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer"
              >
                {isJudgeLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Starting Judge Session...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Continue as Judge</span>
                  </>
                )}
              </button>
              <p className="mt-2 text-center text-xs font-medium text-[var(--pl-fg)]">
                Instant access · No email · No password
              </p>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] p-3 text-xs text-[var(--pl-danger-fg)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="mt-5 space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-semibold text-[var(--pl-fg)]"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="reader@example.com"
                disabled={!authConfigured || isSubmitting || isJudgeLoading}
                className="mt-1.5 w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3.5 py-2.5 text-sm text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)]"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-[var(--pl-fg)]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  disabled={!authConfigured || isSubmitting || isJudgeLoading}
                  className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] py-2.5 pr-10 pl-3.5 text-sm text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--pl-muted)] hover:text-[var(--pl-fg)] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--pl-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--pl-border-strong)] accent-[var(--pl-accent)]"
              />
              <span>Remember me on this device</span>
            </label>

            <button
              type="submit"
              disabled={!authConfigured || isSubmitting || isJudgeLoading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--pl-fg)] px-4 py-2.5 text-sm font-semibold text-[var(--pl-bg)] transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>

          {googleEnabled && authConfigured && (
            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              disabled={isSubmitting || isJudgeLoading}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--pl-fg)] hover:border-[var(--pl-accent)] cursor-pointer"
            >
              <span>Continue with Google</span>
            </button>
          )}

          <div className="mt-6 border-t border-[var(--pl-border)] pt-4 text-center text-sm text-[var(--pl-muted)]">
            New to PageLight?{" "}
            <Link
              href="/signup"
              className="font-semibold text-[var(--pl-accent)] hover:underline"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
