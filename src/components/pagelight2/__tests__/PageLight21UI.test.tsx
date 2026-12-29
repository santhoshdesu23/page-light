import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookCatalogSearch } from "@/components/catalog/BookCatalogSearch";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import { LanguageSettingsPanel } from "@/components/i18n/LanguageSettingsPanel";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ProfileDrawer } from "@/components/profile/ProfileDrawer";
import { MiniReaderDock } from "@/components/books/MiniReaderDock";
import { ReadingAssistant } from "@/components/reading/ReadingAssistant";
import { DEFAULT_LANGUAGE_PREFERENCES } from "@/lib/books/language-preferences";
import { DEFAULT_GUEST_PROFILE, loadGuestProfile, saveGuestProfile } from "@/lib/profile/storage";
import { DEFAULT_READING_GOAL } from "@/lib/reading-journey/tracker";

describe("PageLight 2.1 UI, Mobile Dropdown, Language Separation, Profile & Mini Reader", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders LanguageSelector via portal within viewport bounds and supports RTL/LTR languages", () => {
    render(<LanguageSelector value="en-IN" label="Reading Language" onChange={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /reading language/i }));
    const menu = screen.getByTestId("language-selector-menu");
    expect(menu).toBeInTheDocument();
    expect(menu.style.position).toBe("fixed");
    expect(menu.style.maxWidth).toContain("100vw");
    expect(menu.style.maxWidth).toContain("24px");
    expect(screen.getByText("Urdu")).toBeInTheDocument();
  });

  it("clearly separates Interface Language from Reading & Explanation Language", () => {
    render(
      <LanguageSettingsPanel
        preferences={DEFAULT_LANGUAGE_PREFERENCES}
        onChange={vi.fn()}
      />
    );

    expect(
      screen.getByText(/Changes PageLight's menus and controls. Does not translate your book./i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Controls the language used for AI explanations and translated reading content/i)
    ).toBeInTheDocument();
  });

  it("provides compact Light/Dark toggle and Profile button in SiteHeader", () => {
    const onThemeChange = vi.fn();
    const onOpenProfile = vi.fn();
    render(
      <SiteHeader
        theme="paper"
        onThemeChange={onThemeChange}
        profileInitials="SD"
        onOpenProfile={onOpenProfile}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /switch to dark mode/i }));
    expect(onThemeChange).toHaveBeenCalledWith("dark");

    fireEvent.click(screen.getByRole("button", { name: /open profile/i }));
    expect(onOpenProfile).toHaveBeenCalledTimes(1);
  });

  it("persists Guest Profile and shows honest Sign In status", () => {
    const custom = {
      ...DEFAULT_GUEST_PROFILE,
      displayName: "Santhosh",
      initials: "S",
      favoriteGenres: ["Science Fiction"],
    };
    saveGuestProfile(custom);
    expect(loadGuestProfile().displayName).toBe("Santhosh");

    render(
      <I18nProvider
        languagePreferences={DEFAULT_LANGUAGE_PREFERENCES}
        onChangeLanguagePreferences={vi.fn()}
      >
        <ProfileDrawer
          open
          onClose={vi.fn()}
          profile={custom}
          onUpdateProfile={vi.fn()}
          theme="paper"
          onThemeChange={vi.fn()}
          books={[]}
          wishlist={[]}
          activities={[]}
          goal={DEFAULT_READING_GOAL}
        />
      </I18nProvider>
    );

    expect(screen.getByText("Santhosh")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(
      screen.getByText(/Cloud sign-in \(Google OAuth\) is not configured/i)
    ).toBeInTheDocument();
  });

  it("handles Paste from Clipboard denial gracefully in compact ReadingAssistant", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: vi.fn().mockRejectedValue(new Error("Denied")),
      },
    });

    render(<ReadingAssistant />);
    fireEvent.click(
      screen.getByRole("button", { name: /paste from clipboard/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Clipboard permission was denied/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/book passage/i)).toBeInTheDocument();
  });

  it("searches open catalogs cleanly without rotated spine UI and renders MiniReaderDock", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [
            {
              id: "pg:1342",
              source: "gutenberg",
              sourceLabel: "Project Gutenberg",
              title: "Pride and Prejudice",
              authors: ["Jane Austen"],
              language: "en",
              subjects: ["Fiction"],
              format: "TXT",
              availability: "DOWNLOADABLE",
              downloadUrl: "https://www.gutenberg.org/ebooks/1342.txt.utf-8",
              sourceUrl: "https://www.gutenberg.org/ebooks/1342",
              rightsNotice: "Public domain in the USA.",
              importable: true,
            },
          ],
          providerStatus: [{ source: "gutenberg", ok: true, count: 1 }],
          page: 1,
          hasMore: false,
        }),
        { status: 200 }
      )
    );

    render(
      <BookCatalogSearch
        onImportBook={vi.fn()}
        onOpenBook={vi.fn()}
        onAddToWishlist={vi.fn()}
      />
    );

    fireEvent.change(
      screen.getByPlaceholderText(/search books, authors, isbn or topics/i),
      { target: { value: "Pride" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText("Pride and Prejudice")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /read in pagelight/i })
    ).toBeInTheDocument();

    const onExpand = vi.fn();
    render(
      <MiniReaderDock
        bookTitle="Pride and Prejudice"
        currentPage={2}
        totalPages={10}
        percentage={20}
        audioStatus="idle"
        onPrevPage={vi.fn()}
        onNextPage={vi.fn()}
        onToggleAudio={vi.fn()}
        onExpand={onExpand}
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /expand reader/i }));
    expect(onExpand).toHaveBeenCalledTimes(1);
  });

  it("renders local fallback cover when a catalog cover fails to load or is malformed", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [
            {
              id: "pg:11",
              source: "gutenberg",
              sourceLabel: "Project Gutenberg",
              title: "Alice in Wonderland",
              authors: ["Lewis Carroll"],
              coverUrl: "https://www.gutenberg.org/data:image/png;base64,bad",
              language: "en",
              subjects: ["Fantasy"],
              format: "Web",
              availability: "EXTERNAL_READING",
              sourceUrl: "https://www.gutenberg.org/ebooks/11",
              rightsNotice: "Check local copyright laws.",
              importable: false,
            },
            {
              id: "ol:1",
              source: "open-library",
              sourceLabel: "Open Library",
              title: "Broken Remote Cover Book",
              authors: ["Author X"],
              coverUrl: "https://covers.openlibrary.org/b/id/999999999-M.jpg",
              language: "eng",
              subjects: [],
              format: "Web Reader",
              availability: "OPEN_ACCESS",
              sourceUrl: "https://openlibrary.org/works/OL1W",
              rightsNotice: "Open Library.",
              importable: false,
            },
          ],
          providerStatus: [],
          page: 1,
          hasMore: false,
        }),
        { status: 200 }
      )
    );

    render(
      <BookCatalogSearch
        onImportBook={vi.fn()}
        onOpenBook={vi.fn()}
        onAddToWishlist={vi.fn()}
      />
    );

    fireEvent.change(
      screen.getByPlaceholderText(/search books, authors, isbn or topics/i),
      { target: { value: "Alice" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText("Alice in Wonderland")).toBeInTheDocument();
    });

    // Malformed cover URL is immediately replaced with fallback cover
    expect(
      screen.getByLabelText("Fallback cover for Alice in Wonderland")
    ).toBeInTheDocument();

    // Valid HTTPS cover renders <img>, and switches to fallback on error
    const img = screen.getByAltText("Cover for Broken Remote Cover Book");
    fireEvent.error(img);
    expect(
      screen.getByLabelText("Fallback cover for Broken Remote Cover Book")
    ).toBeInTheDocument();
  });
});
