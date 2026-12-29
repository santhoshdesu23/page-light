"use client";

import { useState, type FormEvent } from "react";
import { BookPlus, CheckCircle2, Plus, Trash2 } from "lucide-react";
import type { WishlistItem, WishlistStatus } from "@/lib/books/types";

interface WishlistViewProps {
  items: WishlistItem[];
  onAddManualItem: (input: {
    title: string;
    author?: string;
    notes?: string;
  }) => { duplicate: boolean };
  onUpdateStatus: (itemId: string, status: WishlistStatus) => void;
  onRemoveItem: (itemId: string) => void;
  onMoveStoryToLibrary: (item: WishlistItem) => void;
}

const STATUS_OPTIONS: WishlistStatus[] = [
  "Want to Read",
  "Added to My Books",
  "Completed",
];

export function WishlistView({
  items,
  onAddManualItem,
  onUpdateStatus,
  onRemoveItem,
  onMoveStoryToLibrary,
}: WishlistViewProps) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [notes, setNotes] = useState("");
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const result = onAddManualItem({
      title: trimmed,
      author: author.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    if (result.duplicate) {
      setDuplicateNotice(`"${trimmed}" is already in your wishlist.`);
      return;
    }

    setDuplicateNotice(null);
    setTitle("");
    setAuthor("");
    setNotes("");
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 sm:p-5"
      >
        <h3 className="text-sm font-bold text-[var(--pl-fg)]">
          Add a Book or Reading Goal to Wishlist
        </h3>
        <p className="mt-0.5 text-xs text-[var(--pl-muted)]">
          Save books you want to read later, or save stories from Explore Stories.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="wishlist-title-input" className="sr-only">
              Book title
            </label>
            <input
              id="wishlist-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDuplicateNotice(null);
              }}
              placeholder="Book title (required)"
              className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
            />
          </div>
          <div>
            <label htmlFor="wishlist-author-input" className="sr-only">
              Author (optional)
            </label>
            <input
              id="wishlist-author-input"
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author (optional)"
              className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
            />
          </div>
          <div>
            <label htmlFor="wishlist-notes-input" className="sr-only">
              Notes (optional)
            </label>
            <input
              id="wishlist-notes-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes (optional)"
              className="w-full rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-3 py-2 text-xs text-[var(--pl-fg)] placeholder:text-[var(--pl-muted)]"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {duplicateNotice ? (
            <p className="text-xs font-medium text-[var(--pl-danger-fg)]">
              {duplicateNotice}
            </p>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pl-accent)] px-4 py-2 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add to Wishlist</span>
          </button>
        </div>
      </form>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-surface)] px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[var(--pl-fg)]">
            Your wishlist is empty.
          </p>
          <p className="mt-1 text-xs text-[var(--pl-muted)]">
            Add books you plan to read above, or save stories from Explore Stories.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--pl-border)] bg-[var(--pl-surface)] p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-[var(--pl-fg)]">
                    {item.title}
                  </h4>
                  <span className="rounded-full bg-[var(--pl-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pl-accent)]">
                    {item.status}
                  </span>
                </div>
                {item.author && (
                  <p className="text-xs text-[var(--pl-muted)]">by {item.author}</p>
                )}
                {item.description && (
                  <p className="text-xs text-[var(--pl-muted)]">
                    {item.description}
                  </p>
                )}
                {item.notes && (
                  <p className="text-xs italic text-[var(--pl-muted)]">
                    Note: {item.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {item.storyId && item.status !== "Added to My Books" && (
                  <button
                    type="button"
                    onClick={() => onMoveStoryToLibrary(item)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--pl-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--pl-accent-fg)] hover:bg-[var(--pl-accent-hover)] cursor-pointer"
                  >
                    <BookPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Move to My Books</span>
                  </button>
                )}

                {item.status !== "Completed" && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(item.id, "Completed")}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--pl-fg)] hover:bg-[var(--pl-surface-muted)] cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mark Completed</span>
                  </button>
                )}

                <label className="sr-only" htmlFor={`wish-status-${item.id}`}>
                  Status for {item.title}
                </label>
                <select
                  id={`wish-status-${item.id}`}
                  value={item.status}
                  onChange={(e) =>
                    onUpdateStatus(item.id, e.target.value as WishlistStatus)
                  }
                  className="rounded-lg border border-[var(--pl-border-strong)] bg-[var(--pl-bg)] px-2.5 py-1.5 text-xs text-[var(--pl-fg)]"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  aria-label={`Remove ${item.title} from wishlist`}
                  onClick={() => onRemoveItem(item.id)}
                  className="rounded-lg border border-[var(--pl-border-strong)] p-1.5 text-[var(--pl-muted)] hover:bg-[var(--pl-danger-bg)] hover:text-[var(--pl-danger-fg)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
