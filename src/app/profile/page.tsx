import { Suspense } from "react";
import { headers } from "next/headers";
import { ProfilePageClient } from "@/components/profile/ProfilePageClient";
import {
  getServerSession,
  isAuthConfigured,
  isJudgeDemoEnabled,
} from "@/lib/auth";
import { getOrCreateUserProfile } from "@/lib/profile/server";

async function ProfileContent() {
  const authConfigured = isAuthConfigured();
  const judgeDemoEnabled = isJudgeDemoEnabled();
  const reqHeaders = await headers();
  const session = authConfigured ? await getServerSession(reqHeaders) : null;

  let initialUser: {
    id: string;
    name: string;
    email: string | null;
    isAnonymous: boolean;
  } | null = null;
  let initialProfile = null;

  if (session?.user) {
    const isAnonymous = Boolean(
      (session.user as { isAnonymous?: boolean }).isAnonymous
    );
    initialUser = {
      id: session.user.id,
      name: session.user.name,
      email: isAnonymous ? null : session.user.email,
      isAnonymous,
    };

    try {
      initialProfile = await getOrCreateUserProfile({
        userId: session.user.id,
        fallbackDisplayName: isAnonymous
          ? "Judge Demo"
          : session.user.name || "PageLight Reader",
      });
    } catch {
      // Fall back gracefully if MongoDB is temporarily unreachable
    }
  }

  return (
    <ProfilePageClient
      initialUser={initialUser}
      initialProfile={initialProfile}
      judgeDemoEnabled={judgeDemoEnabled}
      authConfigured={authConfigured}
    />
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--pl-bg)]" />}>
      <ProfileContent />
    </Suspense>
  );
}
