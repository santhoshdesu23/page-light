import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  isAuthConfigured: vi.fn(() => true),
  getOrCreateUserProfile: vi.fn(),
  updateUserProfile: vi.fn(),
  findOne: vi.fn(),
  updateOne: vi.fn(),
  deleteOne: vi.fn(),
  signInEmail: vi.fn(),
  signInAnonymous: vi.fn(),
  getSession: vi.fn(),
  signUpEmail: vi.fn(),
  useSession: vi.fn<
    () => {
      data: {
        user: { id: string; name: string; isAnonymous: boolean };
      } | null;
      isPending: boolean;
    }
  >(() => ({ data: null, isPending: false })),
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));

vi.mock("@/lib/auth", () => ({
  getServerSession: mocks.getServerSession,
  isAuthConfigured: mocks.isAuthConfigured,
}));

vi.mock("@/lib/profile/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/profile/server")>();
  return {
    ...actual,
    getOrCreateUserProfile: mocks.getOrCreateUserProfile,
    updateUserProfile: mocks.updateUserProfile,
  };
});

vi.mock("@/lib/mongodb", () => ({
  isMongoConfigured: () => true,
  getUserProfilesCollection: async () => ({
    findOne: mocks.findOne,
    updateOne: mocks.updateOne,
    deleteOne: mocks.deleteOne,
  }),
}));

vi.mock("@/lib/auth-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-client")>();
  return {
    ...actual,
    authClient: {
      signIn: {
        email: mocks.signInEmail,
        anonymous: mocks.signInAnonymous,
        social: vi.fn(),
      },
      signUp: {
        email: mocks.signUpEmail,
      },
      getSession: mocks.getSession,
      useSession: mocks.useSession,
      signOut: vi.fn(),
    },
  };
});

import { GET as profileGet, PATCH as profilePatch } from "@/app/api/profile/route";
import { LoginForm } from "@/components/auth/LoginForm";
import { SignupForm } from "@/components/auth/SignupForm";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { resolveSafeRedirect } from "@/lib/auth-client";
import { DEFAULT_LANGUAGE_PREFERENCES } from "@/lib/books/language-preferences";
import { migrateAnonymousUserProfile } from "@/lib/profile/server";
import { validateProfilePatchPayload } from "@/lib/profile/validation";

describe("PageLight 2.2 Auth, Judge Demo & Profile Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isAuthConfigured.mockReturnValue(true);
    mocks.useSession.mockReturnValue({ data: null, isPending: false });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates profile PATCH payloads and blocks mass assignment / userId injection", () => {
    const valid = validateProfilePatchPayload({
      displayName: "Aarav",
      bio: "Loves sci-fi",
      avatarPreset: "indigo",
      favoriteGenres: ["Science Fiction", "Mystery"],
      preferences: {
        interfaceLanguage: "hi-IN",
        dailyPageGoal: 15,
        theme: "dark",
      },
    });
    expect(valid.ok).toBe(true);

    const injectedUserId = validateProfilePatchPayload({
      userId: "victim-user-id",
      displayName: "Hacker",
    });
    expect(injectedUserId.ok).toBe(false);

    const massAssign = validateProfilePatchPayload({
      role: "admin",
      isAdmin: true,
    });
    expect(massAssign.ok).toBe(false);

    const badGoal = validateProfilePatchPayload({
      preferences: { dailyPageGoal: 0 },
    });
    expect(badGoal.ok).toBe(false);
  });

  it("blocks unauthorized GET/PATCH /api/profile and isolates updates to session user", async () => {
    mocks.getServerSession.mockResolvedValueOnce(null);
    const unauthRes = await profileGet(new Request("http://localhost/api/profile"));
    expect(unauthRes.status).toBe(401);

    mocks.getServerSession.mockResolvedValueOnce({
      user: {
        id: "anon-123",
        name: "Judge Demo",
        email: "temp-anon@example.com",
        isAnonymous: true,
      },
    });
    mocks.getOrCreateUserProfile.mockResolvedValueOnce({
      userId: "anon-123",
      displayName: "Judge Demo",
      bio: "",
      avatarPreset: "forest",
      favoriteGenres: [],
      preferences: {
        interfaceLanguage: "en-IN",
        readingLanguage: "en-IN",
        voiceLanguage: "auto",
        narrationLanguage: "en-IN",
        adaptiveMode: "standard",
        dailyPageGoal: 10,
        theme: "paper",
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const anonRes = await profileGet(new Request("http://localhost/api/profile"));
    expect(anonRes.status).toBe(200);
    const anonJson = await anonRes.json();
    expect(anonJson.user.isAnonymous).toBe(true);
    expect(anonJson.user.email).toBeNull();

    // Rejects userId injection on PATCH
    mocks.getServerSession.mockResolvedValueOnce({
      user: { id: "user-1", name: "Reader", email: "r@example.com", isAnonymous: false },
    });
    const badPatch = await profilePatch(
      new Request("http://localhost/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ userId: "user-2", displayName: "Spoof" }),
      })
    );
    expect(badPatch.status).toBe(400);
  });

  it("migrates anonymous user profile on account upgrade without duplicating records", async () => {
    mocks.findOne
      .mockResolvedValueOnce({
        userId: "anon-1",
        displayName: "Judge Demo",
        bio: "Sci-fi fan",
        avatarPreset: "forest",
        favoriteGenres: ["Fantasy", "Mystery"],
        preferences: {
          interfaceLanguage: "en-IN",
          readingLanguage: "te-IN",
          voiceLanguage: "auto",
          narrationLanguage: "en-IN",
          adaptiveMode: "standard",
          dailyPageGoal: 15,
          theme: "sepia",
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .mockResolvedValueOnce({
        userId: "reg-1",
        displayName: "Priya",
        bio: "",
        avatarPreset: "indigo",
        favoriteGenres: ["Mystery", "Technology"],
        preferences: {
          interfaceLanguage: "en-IN",
          readingLanguage: "en-IN",
          voiceLanguage: "auto",
          narrationLanguage: "en-IN",
          adaptiveMode: "standard",
          dailyPageGoal: 10,
          theme: "paper",
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

    await migrateAnonymousUserProfile({
      anonymousUserId: "anon-1",
      newUserId: "reg-1",
      newDisplayName: "Priya",
    });

    expect(mocks.updateOne).toHaveBeenCalledWith(
      { userId: "reg-1" },
      expect.objectContaining({
        $set: expect.objectContaining({
          favoriteGenres: ["Mystery", "Technology", "Fantasy"],
          bio: "Sci-fi fan",
        }),
      })
    );
    expect(mocks.deleteOne).toHaveBeenCalledWith({ userId: "anon-1" });
  });

  it("prevents open redirects via resolveSafeRedirect", () => {
    expect(resolveSafeRedirect("/profile")).toBe("/profile");
    expect(resolveSafeRedirect("/#my-books")).toBe("/#my-books");
    expect(resolveSafeRedirect("https://evil.com")).toBe("/profile");
    expect(resolveSafeRedirect("//evil.com/phish")).toBe("/profile");
  });

  it("renders Continue as Judge only when enabled and reuses existing session", async () => {
    const { rerender } = render(
      <LoginForm
        judgeDemoEnabled={false}
        googleEnabled={false}
        authConfigured={true}
      />
    );
    expect(screen.queryByRole("button", { name: /continue as judge/i })).toBeNull();

    rerender(
      <LoginForm
        judgeDemoEnabled={true}
        googleEnabled={false}
        authConfigured={true}
      />
    );
    const judgeBtn = screen.getByRole("button", { name: /continue as judge/i });
    expect(judgeBtn).toBeInTheDocument();

    mocks.getSession.mockResolvedValueOnce({ data: { user: { id: "existing-1" } } });
    fireEvent.click(judgeBtn);
    await waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith("/profile");
    });
    expect(mocks.signInAnonymous).not.toHaveBeenCalled();

    mocks.getSession.mockResolvedValueOnce({ data: null });
    mocks.signInAnonymous.mockResolvedValueOnce({ data: { user: { id: "anon-new" } } });
    fireEvent.click(judgeBtn);
    await waitFor(() => {
      expect(mocks.signInAnonymous).toHaveBeenCalledTimes(1);
    });
  });

  it("validates SignupForm password rules before calling Better Auth", async () => {
    render(<SignupForm authConfigured={true} />);

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: "Aarav Sharma" },
    });
    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: "aarav@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "short" },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      screen.getByText(/at least 8 characters/i)
    ).toBeInTheDocument();
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });

  it("renders auth-aware SiteHeader states (Sign In, Guest / Judge Demo, Registered User)", () => {
    const { rerender } = render(
      <I18nProvider
        languagePreferences={DEFAULT_LANGUAGE_PREFERENCES}
        onChangeLanguagePreferences={vi.fn()}
      >
        <SiteHeader />
      </I18nProvider>
    );
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute(
      "href",
      "/login"
    );

    mocks.useSession.mockReturnValue({
      data: { user: { id: "anon-1", name: "Judge Demo", isAnonymous: true } },
      isPending: false,
    });
    rerender(
      <I18nProvider
        languagePreferences={DEFAULT_LANGUAGE_PREFERENCES}
        onChangeLanguagePreferences={vi.fn()}
      >
        <SiteHeader />
      </I18nProvider>
    );
    expect(
      screen.getByRole("link", { name: /guest \/ judge demo/i })
    ).toHaveAttribute("href", "/profile");

    mocks.useSession.mockReturnValue({
      data: { user: { id: "reg-1", name: "Priya Rao", isAnonymous: false } },
      isPending: false,
    });
    rerender(
      <I18nProvider
        languagePreferences={DEFAULT_LANGUAGE_PREFERENCES}
        onChangeLanguagePreferences={vi.fn()}
      >
        <SiteHeader />
      </I18nProvider>
    );
    expect(screen.getByRole("link", { name: /priya rao/i })).toHaveAttribute(
      "href",
      "/profile"
    );
  });
});
