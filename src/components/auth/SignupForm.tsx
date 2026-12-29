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
} from "lucide-react";
import { authClient, resolveSafeRedirect } from "@/lib/auth-client";

interface SignupFormProps {
  authConfigured: boolean;
  redirectTo?: string;
}

export function SignupForm({ authConfigured, redirectTo }: SignupFormProps) {
  const router = useRouter();
  const safeRedirect = resolveSafeRedirect(redirectTo, "/profile");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const res = await authClient.signUp.email({
        name: trimmedName,
        email: trimmedEmail,
        password,
      });

      if (res.error) {
        setErrorMessage(
          res.error.message ||
            "Could not create account. This email may already be registered."
        );
        return;
      }

      router.push(safeRedirect);
      router.refresh();
    } catch {
      setErrorMessage("Unable to create your account right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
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
            Create Your PageLight Account
          </h1>
          <p className="mt-1 text-sm text-[var(--pl-muted)]">
            Save your reading profile while keeping all local books and progress in your browser.
          </p>

          {!authConfigured && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] p-3 text-xs text-[var(--pl-danger-fg)]"
            >
              Registration is currently unavailable because database configuration is missing.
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

          <form onSubmit={handleSignup} className="mt-5 space-y-4" noValidate>
            <div>
              <label
                htmlFor="signup-name"
                className="block text-sm font-semibold text-[var(--pl-fg)]"
              >
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                disabled={!authConfigured || isSubmitting}
                className="mt-1.5 w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3.5 py-2.5 text-sm text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)]"
              />
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="block text-sm font-semibold text-[var(--pl-fg)]"
              >
                Email
              </label>
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="reader@example.com"
                disabled={!authConfigured || isSubmitting}
                className="mt-1.5 w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3.5 py-2.5 text-sm text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)]"
              />
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-sm font-semibold text-[var(--pl-fg)]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  disabled={!authConfigured || isSubmitting}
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
              <p className="mt-1 text-xs text-[var(--pl-muted)]">
                Minimum 8 characters.
              </p>
            </div>

            <div>
              <label
                htmlFor="signup-confirm"
                className="block text-sm font-semibold text-[var(--pl-fg)]"
              >
                Confirm password
              </label>
              <input
                id="signup-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                disabled={!authConfigured || isSubmitting}
                className="mt-1.5 w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3.5 py-2.5 text-sm text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)]"
              />
            </div>

            <button
              type="submit"
              disabled={!authConfigured || isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--pl-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--pl-accent-fg)] transition-colors hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <span>Create Account</span>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-[var(--pl-border)] pt-4 text-center text-sm text-[var(--pl-muted)]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[var(--pl-accent)] hover:underline"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
