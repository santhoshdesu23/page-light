import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { nextCookies } from "better-auth/next-js";
import { anonymous } from "better-auth/plugins";
import { getMongoClientAndDbSync, isMongoConfigured } from "@/lib/mongodb";
import { migrateAnonymousUserProfile } from "@/lib/profile/server";

export function isJudgeDemoEnabled(): boolean {
  return process.env.ENABLE_JUDGE_DEMO === "true";
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function isAuthConfigured(): boolean {
  return isMongoConfigured();
}

function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "BETTER_AUTH_SECRET is missing or too short in production."
    );
  }
  return "pagelight-dev-only-secret-change-in-production";
}

function getTrustedOrigins(): string[] {
  const origins = new Set<string>([
    "http://localhost:3000",
    "https://page-light-green.vercel.app",
  ]);
  const configuredUrl = process.env.BETTER_AUTH_URL?.trim();
  if (configuredUrl) {
    try {
      origins.add(new URL(configuredUrl).origin);
    } catch {
      // ignore malformed BETTER_AUTH_URL
    }
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    origins.add(`https://${vercelUrl}`);
  }
  return Array.from(origins);
}

function buildAuth() {
  const { client, db } = getMongoClientAndDbSync();

  const plugins = [
    nextCookies(),
    ...(isJudgeDemoEnabled()
      ? [
          anonymous({
            generateName: () => "Judge Demo",
            onLinkAccount: async ({ anonymousUser, newUser }) => {
              await migrateAnonymousUserProfile({
                anonymousUserId: anonymousUser.user.id,
                newUserId: newUser.user.id,
                newDisplayName: newUser.user.name,
              });
            },
          }),
        ]
      : []),
  ];

  return betterAuth({
    secret: getAuthSecret(),
    baseURL: process.env.BETTER_AUTH_URL?.trim() || "http://localhost:3000",
    trustedOrigins: getTrustedOrigins(),
    database: mongodbAdapter(db, { client }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      requireEmailVerification: false,
    },
    ...(isGoogleOAuthConfigured()
      ? {
          socialProviders: {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
              clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
            },
          },
        }
      : {}),
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh daily
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5,
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 30,
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      },
    },
    plugins,
  });
}

type AuthInstance = ReturnType<typeof buildAuth>;

declare global {
  var __pagelightAuth: AuthInstance | undefined;
}

export function getAuth(): AuthInstance {
  if (!isAuthConfigured()) {
    throw new Error(
      "Authentication is unavailable because MONGODB_URI is not configured."
    );
  }
  if (!globalThis.__pagelightAuth) {
    globalThis.__pagelightAuth = buildAuth();
  }
  return globalThis.__pagelightAuth;
}

export async function getServerSession(headers: Headers) {
  if (!isAuthConfigured()) return null;
  try {
    const auth = getAuth();
    return await auth.api.getSession({ headers });
  } catch {
    return null;
  }
}
