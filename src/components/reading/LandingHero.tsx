"use client";

import { BookMarked, Compass, Headphones, Sparkles } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";

export function LandingHero() {
  const { dict } = useI18n();

  const capabilities = [
    {
      icon: Sparkles,
      title: dict.hero.cards.aiTitle,
      description: dict.hero.cards.aiDesc,
      status: dict.hero.cards.availableNow,
      href: "#reading-assistant",
      actionLabel: dict.hero.cards.aiAction,
    },
    {
      icon: Compass,
      title: dict.hero.cards.exploreTitle,
      description: dict.hero.cards.exploreDesc,
      status: dict.hero.cards.availableNow,
      href: "#explore-stories",
      actionLabel: dict.hero.cards.exploreAction,
    },
    {
      icon: Headphones,
      title: dict.hero.cards.audioTitle,
      description: dict.hero.cards.audioDesc,
      status: dict.hero.cards.availableNow,
      href: "#my-books",
      actionLabel: dict.hero.cards.audioAction,
    },
    {
      icon: BookMarked,
      title: dict.hero.cards.readerTitle,
      description: dict.hero.cards.readerDesc,
      status: dict.hero.cards.availableNow,
      href: "#my-books",
      actionLabel: dict.hero.cards.readerAction,
    },
  ];

  return (
    <section id="top" className="mx-auto max-w-5xl px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-12">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pl-border)] bg-[var(--pl-surface)] px-3 py-1 text-xs font-medium text-[var(--pl-accent)]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {dict.hero.badge}
        </span>

        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[var(--pl-fg)] sm:text-5xl sm:leading-[1.15]">
          {dict.hero.title}
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--pl-muted)] sm:text-lg">
          {dict.hero.subtitle}
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {capabilities.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.title}
              href={item.href}
              className="group flex flex-col justify-between rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-5 transition-colors hover:border-[var(--pl-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pl-accent)]"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--pl-surface-muted)] text-[var(--pl-accent)]">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-[var(--pl-accent-soft)] text-[var(--pl-accent)]">
                    {item.status}
                  </span>
                </div>
                <h2 className="mt-3.5 text-base font-semibold text-[var(--pl-fg)]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--pl-muted)]">
                  {item.description}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center text-xs font-semibold text-[var(--pl-accent)] group-hover:underline">
                {item.actionLabel}
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
