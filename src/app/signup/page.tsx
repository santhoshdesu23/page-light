import { Suspense } from "react";
import { SignupForm } from "@/components/auth/SignupForm";
import { isAuthConfigured } from "@/lib/auth";

async function SignupContent(props: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const params = await props.searchParams;
  return (
    <SignupForm
      authConfigured={isAuthConfigured()}
      redirectTo={params.redirect}
    />
  );
}

export default function SignupPage(props: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--pl-bg)]" />}>
      <SignupContent searchParams={props.searchParams} />
    </Suspense>
  );
}
