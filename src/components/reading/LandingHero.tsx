import { BookOpenCheck, Compass, Headphones, Sparkles } from "lucide-react";

interface LandingHeroProps {
  onStartReading: () => void;
  onTryAssistant: () => void;
  onExploreStories?: () => void;
}

export function LandingHero({
  onStartReading,
  onTryAssistant,
  onExploreStories,
}: LandingHeroProps) {
  const capabilities = [
    {
      icon: Sparkles,
      title: "Understand difficult books with AI",
      description:
        "Break down dense paragraphs, unpack unfamiliar vocabulary in context, and get clear explanations in English or Telugu.",
      status: "Available now",
      actionLabel: "Open AI Assistant",
      onClick: onTryAssistant,
    },
    {
      icon: Compass,
      title: "Explore stories that match your interests",
      description:
        "Discover original short stories and fiction by genre, mood, difficulty and reading time. Find something interesting and add it to your reading library.",
      status: "Available now",
      actionLabel: "Explore Stories",
      onClick: onExploreStories ?? onStartReading,
    },
    {
      icon: Headphones,
      title: "Listen to reading content",
      description:
        "Listen to book pages, selected passages, summaries and AI explanations with Bulbul, or ask questions using your voice with Saaras in English and Telugu.",
      status: "Available now",
      actionLabel: "Open Library & Audio",
      onClick: onStartReading,
    },
    {
      icon: BookOpenCheck,
      title: "Read PDF & TXT books with bookmarks",
      description:
        "Import your own books locally, highlight difficult paragraphs for AI help, and resume where you left off.",
      status: "Available now",
      actionLabel: "Go to My Books",
      onClick: onStartReading,
    },
  ] as const;

  return (
    <section
      aria-labelledby="hero-heading"
      className="mx-auto w-full max-w-5xl px-4 pt-10 pb-8 sm:px-6 sm:pt-14 sm:pb-10"
    >
      <div className="max-w-3xl">
        <p className="inline-flex items-center rounded-full border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-1 text-xs font-medium text-[var(--pl-accent)]">
          Sarvam AI Hackathon · Track 1: Read More Books
        </p>

        <h1
          id="hero-heading"
          className="mt-4 text-3xl font-bold tracking-tight text-[var(--pl-fg)] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.18]"
        >
          Reading should be accessible, understandable, and enjoyable for everyone.
        </h1>

        <p className="mt-4 text-base leading-relaxed text-[var(--pl-muted)] sm:text-lg">
          Whether a paragraph feels too dense, vocabulary gets in the way, or you
          are returning to books after a long break, PageLight pairs calm
          reading design with Sarvam 105B to help you understand what you read
          without leaving the page.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartReading}
            className="inline-flex items-center justify-center rounded-lg bg-[var(--pl-accent)] px-5 py-3 text-sm font-semibold text-[var(--pl-accent-fg)] transition-colors hover:bg-[var(--pl-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer"
          >
            Start Reading
          </button>

          <button
            type="button"
            onClick={onTryAssistant}
            className="inline-flex items-center justify-center rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-5 py-3 text-sm font-semibold text-[var(--pl-fg)] transition-colors hover:bg-[var(--pl-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer"
          >
            Try AI Reading Assistant
          </button>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {capabilities.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              type="button"
              onClick={item.onClick}
              className="flex flex-col justify-between rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 text-left transition-colors hover:border-[var(--pl-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)] cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--pl-surface-muted)] text-[var(--pl-accent)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-[var(--pl-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--pl-accent)]">
                    {item.status}
                  </span>
                </div>
                <h2 className="mt-3 text-sm font-semibold text-[var(--pl-fg)]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--pl-muted)]">
                  {item.description}
                </p>
              </div>
              <span className="mt-3 inline-block text-xs font-semibold text-[var(--pl-accent)]">
                {item.actionLabel} →
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
