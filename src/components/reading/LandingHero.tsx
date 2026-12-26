import { BookOpenCheck, Compass, Headphones, Sparkles } from "lucide-react";

interface LandingHeroProps {
  onStartReading: () => void;
  onTryAssistant: () => void;
}

const CAPABILITIES = [
  {
    icon: Sparkles,
    title: "Understand difficult books with AI",
    description:
      "Break down dense paragraphs, unpack unfamiliar vocabulary in context, and get clear explanations in English or Telugu.",
    status: "Available now",
    isAvailable: true,
  },
  {
    icon: Compass,
    title: "Explore stories that match your interests",
    description:
      "Discover short reads, fiction, and visual storytelling tailored to your pace and curiosity.",
    status: "Planned",
    isAvailable: false,
  },
  {
    icon: Headphones,
    title: "Listen to reading content",
    description:
      "Comfortable audio reading and voice interaction designed for hands-free and fatigue-free sessions.",
    status: "Planned",
    isAvailable: false,
  },
  {
    icon: BookOpenCheck,
    title: "Read PDF & TXT books with bookmarks",
    description:
      "Import your own books locally, highlight difficult paragraphs for AI help, and resume where you left off.",
    status: "Available now",
    isAvailable: true,
  },
] as const;

export function LandingHero({
  onStartReading,
  onTryAssistant,
}: LandingHeroProps) {
  return (
    <section
      aria-labelledby="hero-heading"
      className="mx-auto w-full max-w-5xl px-4 pt-10 pb-8 sm:px-6 sm:pt-14 sm:pb-10"
    >
      <div className="max-w-3xl">
        <p className="inline-flex items-center rounded-full border border-[#D8D0C1] bg-white px-3 py-1 text-xs font-medium text-[#2B5B4E]">
          Sarvam AI Hackathon · Track 1: Read More Books
        </p>

        <h1
          id="hero-heading"
          className="mt-4 text-3xl font-bold tracking-tight text-[#1E1B18] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.18]"
        >
          Reading should be accessible, understandable, and enjoyable for everyone.
        </h1>

        <p className="mt-4 text-base leading-relaxed text-[#575049] sm:text-lg">
          Whether a paragraph feels too dense, vocabulary gets in the way, or you
          are returning to books after a long break, PageLight pairs calm
          reading design with Sarvam 105B to help you understand what you read
          without leaving the page.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartReading}
            className="inline-flex items-center justify-center rounded-lg bg-[#2B5B4E] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#21473D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
          >
            Start Reading
          </button>

          <button
            type="button"
            onClick={onTryAssistant}
            className="inline-flex items-center justify-center rounded-lg border border-[#D8D0C1] bg-white px-5 py-3 text-sm font-semibold text-[#1E1B18] transition-colors hover:bg-[#F3EFE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5B4E] cursor-pointer"
          >
            Try AI Reading Assistant
          </button>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CAPABILITIES.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="flex flex-col justify-between rounded-xl border border-[#E6E0D4] bg-white p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3EFE6] text-[#2B5B4E]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span
                    className={
                      item.isAvailable
                        ? "rounded-full bg-[#E8F2EE] px-2.5 py-0.5 text-xs font-medium text-[#2B5B4E]"
                        : "rounded-full bg-[#F3EFE6] px-2.5 py-0.5 text-xs font-medium text-[#575049]"
                    }
                  >
                    {item.status}
                  </span>
                </div>
                <h2 className="mt-3 text-sm font-semibold text-[#1E1B18]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#575049]">
                  {item.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
