"use client";

import { useRef } from "react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LandingHero } from "@/components/reading/LandingHero";
import { ReadingAssistant } from "@/components/reading/ReadingAssistant";

export default function HomePage() {
  const passageInputRef = useRef<HTMLTextAreaElement | null>(null);

  function focusReadingAssistant() {
    const section = document.getElementById("reading-assistant");
    section?.scrollIntoView({ behavior: "smooth" });
    window.setTimeout(() => {
      passageInputRef.current?.focus();
    }, 250);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        <LandingHero
          onStartReading={focusReadingAssistant}
          onTryAssistant={focusReadingAssistant}
        />
        <ReadingAssistant passageInputRef={passageInputRef} />
      </main>

      <footer className="border-t border-[#E6E0D4] bg-[#FAF8F4] py-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 text-xs text-[#575049] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>PageLight · Sarvam AI Hackathon · Track 1: Read More Books</p>
          <p>Day 1 Foundation · Powered by Sarvam 105B</p>
        </div>
      </footer>
    </div>
  );
}
