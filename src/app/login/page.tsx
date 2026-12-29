import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import {
  isAuthConfigured,
  isGoogleOAuthConfigured,
  isJudgeDemoEnabled,
} from "@/lib/auth";

async function LoginContent(props: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const params = await props.searchParams;
  return (
    <LoginForm
      judgeDemoEnabled={isJudgeDemoEnabled()}
      googleEnabled={isGoogleOAuthConfigured()}
      authConfigured={isAuthConfigured()}
      redirectTo={params.redirect}
    />
  );
}

export default function LoginPage(props: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--pl-bg)]" />}>
      <LoginContent searchParams={props.searchParams} />
    </Suspense>
  );
}
