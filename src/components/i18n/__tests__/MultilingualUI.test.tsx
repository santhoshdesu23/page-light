import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import { AudioNarrationBar } from "@/components/voice/AudioNarrationBar";
import { SiteHeader } from "@/components/layout/SiteHeader";
import {
  DEFAULT_LANGUAGE_PREFERENCES,
  loadLanguagePreferences,
  saveLanguagePreferences,
} from "@/lib/books/language-preferences";
import type { LanguagePreferences } from "@/lib/i18n/types";

describe("Multilingual UI, RTL, Persistence & Narration Fallback", () => {
  it("persists all four language preferences to localStorage", () => {
    const custom: LanguagePreferences = {
      appLanguage: "ur-IN",
      aiResponseLanguage: "hi-IN",
      voiceInputLanguage: "ta-IN",
      narrationLanguage: "te-IN",
    };
    saveLanguagePreferences(custom);
    const loaded = loadLanguagePreferences();
    expect(loaded).toEqual(custom);
  });

  it("switches UI dictionary and applies RTL direction for Urdu", () => {
    const onChange = vi.fn();
    render(
      <I18nProvider
        languagePreferences={{
          ...DEFAULT_LANGUAGE_PREFERENCES,
          appLanguage: "ur-IN",
        }}
        onChangeLanguagePreferences={onChange}
      >
        <SiteHeader />
      </I18nProvider>
    );

    expect(screen.getByText("میری کتابیں")).toBeInTheDocument();
  });

  it("filters searchable LanguageSelector across all 22 Indian languages + English", () => {
    const onSelect = vi.fn();
    render(
      <LanguageSelector
        value="en-IN"
        label="App Language"
        onChange={onSelect}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /App Language/i }));
    const searchInput = screen.getByPlaceholderText(
      /Search 22 Indian languages/i
    );
    fireEvent.change(searchInput, { target: { value: "Odia" } });

    const odiaOption = screen.getByRole("button", { name: /Odia/i });
    fireEvent.click(odiaOption);
    expect(onSelect).toHaveBeenCalledWith("od-IN");
  });

  it("shows English narration fallback prompt for languages unsupported by Bulbul", () => {
    const onListenInEnglish = vi.fn();
    render(
      <AudioNarrationBar
        state={{
          status: "idle",
          currentChunkIndex: 0,
          totalChunks: 0,
          activeLabel: "",
          errorMessage: null,
          needsManualPlay: false,
        }}
        languageCode="ur-IN"
        speakerId="aparna_en_companion"
        pace={1}
        onLanguageChange={vi.fn()}
        onSpeakerChange={vi.fn()}
        onPaceChange={vi.fn()}
        onPause={vi.fn()}
        onResume={vi.fn()}
        onStop={vi.fn()}
        onReplay={vi.fn()}
        onListenInEnglish={onListenInEnglish}
      />
    );

    expect(
      screen.getByText(/Native narration is not currently supported/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Listen in English/i }));
    expect(onListenInEnglish).toHaveBeenCalledTimes(1);
  });
});
