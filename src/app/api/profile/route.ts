import { NextResponse } from "next/server";
import { getServerSession, isAuthConfigured } from "@/lib/auth";
import {
  getOrCreateUserProfile,
  updateUserProfile,
} from "@/lib/profile/server";
import { validateProfilePatchPayload } from "@/lib/profile/validation";

const PROFILE_RATE_WINDOW_MS = 60_000;
const PROFILE_RATE_MAX = 30;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(userId) ?? [];
  const recent = prev.filter((ts) => now - ts < PROFILE_RATE_WINDOW_MS);
  if (recent.length >= PROFILE_RATE_MAX) {
    rateBuckets.set(userId, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(userId, recent);
  return false;
}

export async function GET(request: Request) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: "Profile storage is not configured." },
      { status: 503 }
    );
  }

  const session = await getServerSession(request.headers);
  if (!session?.user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const isAnonymous = Boolean(
      (session.user as { isAnonymous?: boolean }).isAnonymous
    );
    const fallbackName = isAnonymous
      ? "Judge Demo"
      : session.user.name || "PageLight Reader";

    const profile = await getOrCreateUserProfile({
      userId: session.user.id,
      fallbackDisplayName: fallbackName,
    });

    return NextResponse.json(
      {
        user: {
          id: session.user.id,
          name: session.user.name,
          email: isAnonymous ? null : session.user.email,
          isAnonymous,
        },
        profile,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not load user profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: "Profile storage is not configured." },
      { status: 503 }
    );
  }

  const session = await getServerSession(request.headers);
  if (!session?.user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  if (isRateLimited(session.user.id)) {
    return NextResponse.json(
      { error: "Too many profile updates. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const validation = validateProfilePatchPayload(body);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  try {
    const isAnonymous = Boolean(
      (session.user as { isAnonymous?: boolean }).isAnonymous
    );
    const fallbackName = isAnonymous
      ? "Judge Demo"
      : session.user.name || "PageLight Reader";

    const profile = await updateUserProfile(
      session.user.id,
      fallbackName,
      validation.data
    );

    return NextResponse.json(
      {
        user: {
          id: session.user.id,
          name: session.user.name,
          email: isAnonymous ? null : session.user.email,
          isAnonymous,
        },
        profile,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not save user profile." },
      { status: 500 }
    );
  }
}
