"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, MessageSquare, Send, Sparkles } from "lucide-react";
import type { PageLightLanguageCode } from "@/lib/i18n/types";
import {
  listDiscussionSessions,
  saveDiscussionSession,
} from "@/lib/book-discussion/storage";
import type {
  DiscussionMessage,
  DiscussionRole,
  DiscussionSession,
} from "@/lib/book-discussion/types";

interface BookDiscussionPanelProps {
  bookId: string;
  sectionId: string;
  sectionTitle: string;
  visitedContext: string;
  sourcePages: number[];
  languageCode: PageLightLanguageCode;
}

const ROLES: Array<{ id: DiscussionRole; label: string }> = [
  { id: "facilitator", label: "Facilitator" },
  { id: "character_advocate", label: "Character Advocate" },
  { id: "critical_thinker", label: "Critical Thinker" },
  { id: "alternate_perspective", label: "Alternate View" },
];

function nextId(prefix: string): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function BookDiscussionPanel({
  bookId,
  sectionId,
  sectionTitle,
  visitedContext,
  sourcePages,
  languageCode,
}: BookDiscussionPanelProps) {
  const [role, setRole] = useState<DiscussionRole>("facilitator");
  const [activeSession, setActiveSession] = useState<DiscussionSession | null>(
    null
  );
  const [pastSessions, setPastSessions] = useState<DiscussionSession[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const sessions = await listDiscussionSessions(bookId);
        if (!cancelled) {
          setPastSessions(sessions);
          const matching = sessions.find((s) => s.sectionId === sectionId);
          if (matching) setActiveSession(matching);
        }
      } catch {
        // ignore storage unavailability
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [bookId, sectionId]);

  async function persistSession(next: DiscussionSession) {
    setActiveSession(next);
    setPastSessions((prev) => [
      next,
      ...prev.filter((s) => s.id !== next.id),
    ]);
    try {
      await saveDiscussionSession(next);
    } catch {
      // ignore storage errors
    }
  }

  async function handleStartDiscussion() {
    if (isLoading || visitedContext.trim().length < 20) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/book-discussion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          passage: visitedContext.slice(0, 7500),
          role,
          language: languageCode,
        }),
      });
      const data = (await response.json()) as {
        starterQuestions?: string[];
        openingMessage?: string;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || "Could not start discussion.");
      }

      const now = new Date().toISOString();
      const newSession: DiscussionSession = {
        id: nextId("disc"),
        bookId,
        sectionId,
        sectionTitle,
        role,
        languageCode,
        starterQuestions: data.starterQuestions ?? [],
        messages: [
          {
            id: nextId("msg-ai"),
            sender: "ai",
            text:
              data.openingMessage ??
              "Let's discuss this section together!",
            sourcePages,
            createdAt: now,
          },
        ],
        updatedAt: now,
      };
      await persistSession(newSession);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to start discussion."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isLoading || !activeSession) return;
    setIsLoading(true);
    setErrorMessage(null);

    const userMsg: DiscussionMessage = {
      id: nextId("msg-u"),
      sender: "user",
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    const withUser: DiscussionSession = {
      ...activeSession,
      role,
      messages: [...activeSession.messages, userMsg],
      updatedAt: new Date().toISOString(),
    };
    setActiveSession(withUser);
    setInput("");

    try {
      const response = await fetch("/api/book-discussion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply",
          passage: visitedContext.slice(0, 7200),
          userMessage: trimmed,
          role,
          language: languageCode,
        }),
      });
      const data = (await response.json()) as {
        reply?: string;
        error?: string;
      };
      if (!response.ok || !data.reply) {
        throw new Error(data.error || "Could not get Book Club reply.");
      }

      const aiMsg: DiscussionMessage = {
        id: nextId("msg-ai"),
        sender: "ai",
        text: data.reply,
        sourcePages,
        createdAt: new Date().toISOString(),
      };
      await persistSession({
        ...withUser,
        messages: [...withUser.messages, aiMsg],
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Discussion reply failed."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare
              className="h-4 w-4 text-[var(--pl-accent)]"
              aria-hidden="true"
            />
            <div>
              <h4 className="text-sm font-semibold text-[var(--pl-fg)]">
                PageLight Book Club (AI Partner)
              </h4>
              <p className="text-[11px] text-[var(--pl-muted)]">
                Personal AI discussion grounded in visited pages
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoading || visitedContext.trim().length < 20}
            onClick={() => void handleStartDiscussion()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-60 cursor-pointer"
          >
            {isLoading && !activeSession ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{activeSession ? "New Discussion" : "Start Discussion"}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1">
          {ROLES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRole(r.id)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                role === r.id
                  ? "bg-[var(--pl-accent-soft)] font-semibold text-[var(--pl-accent)] border border-[var(--pl-accent)]"
                  : "border border-[var(--pl-border)] bg-[var(--pl-bg)] text-[var(--pl-muted)] hover:text-[var(--pl-fg)]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--pl-danger-border)] bg-[var(--pl-danger-bg)] px-3 py-2 text-xs text-[var(--pl-danger-fg)]"
          >
            {errorMessage}
          </p>
        )}
      </div>

      {activeSession && (
        <div className="space-y-2.5">
          {activeSession.starterQuestions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[var(--pl-muted)]">
                Thought-provoking prompts:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeSession.starterQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendMessage(q)}
                    className="rounded-lg border border-[var(--pl-border)] bg-[var(--pl-surface)] px-2.5 py-1.5 text-left text-[11px] text-[var(--pl-fg)] hover:border-[var(--pl-accent)] cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3">
            {activeSession.messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg p-2.5 text-xs ${
                  msg.sender === "user"
                    ? "ml-6 bg-[var(--pl-accent-soft)] text-[var(--pl-fg)]"
                    : "mr-4 border border-[var(--pl-border)] bg-[var(--pl-bg)] text-[var(--pl-fg)]"
                }`}
              >
                <p className="mb-1 text-[10px] font-bold uppercase text-[var(--pl-muted)]">
                  {msg.sender === "user" ? "You" : `AI · ${role.replace("_", " ")}`}
                </p>
                <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Share your thoughts or ask a follow-up..."
              className="flex-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-surface)] px-3 py-2 text-xs text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Send discussion message"
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--pl-accent)] px-3 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
            </button>
          </form>
        </div>
      )}

      {pastSessions.length > 1 && (
        <div className="rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-3 text-xs">
          <p className="font-semibold text-[var(--pl-fg)]">
            Previous Discussions ({pastSessions.length})
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {pastSessions.slice(0, 4).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSession(s)}
                className="rounded-md border border-[var(--pl-border)] bg-[var(--pl-bg)] px-2 py-1 text-[11px] text-[var(--pl-fg)] hover:border-[var(--pl-accent)] cursor-pointer"
              >
                {s.sectionTitle}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
