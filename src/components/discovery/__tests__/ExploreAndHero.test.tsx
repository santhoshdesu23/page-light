import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExploreStories } from "@/components/discovery/ExploreStories";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LandingHero } from "@/components/reading/LandingHero";
import { CURATED_STORIES } from "@/lib/discovery/stories";
import { convertStoryToBook } from "@/lib/discovery/story-to-book";

describe("LandingHero & SiteHeader statuses", () => {
  it("marks all 4 homepage capabilities Available now with no Planned labels", () => {
    render(
      <LandingHero
        onStartReading={vi.fn()}
        onTryAssistant={vi.fn()}
        onExploreStories={vi.fn()}
      />
    );

    const availableBadges = screen.getAllByText(/available now/i);
    expect(availableBadges).toHaveLength(4);
    expect(screen.queryByText(/planned/i)).not.toBeInTheDocument();
  });

  it("renders Explore, My Books, and AI Assistant in SiteHeader", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: /^explore$/i })).toHaveAttribute(
      "href",
      "#explore-stories"
    );
    expect(screen.getByRole("link", { name: /my books/i })).toHaveAttribute(
      "href",
      "#my-books"
    );
    expect(screen.getByRole("link", { name: /ai assistant/i })).toHaveAttribute(
      "href",
      "#reading-assistant"
    );
  });
});

describe("ExploreStories", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders catalogue, filters stories, shows empty state, opens preview, and adds/reads stories", () => {
    const onAdd = vi.fn();
    const onRead = vi.fn();
    const existingBook = convertStoryToBook(CURATED_STORIES[0]);

    render(
      <ExploreStories
        books={[existingBook]}
        onAddStoryToLibrary={onAdd}
        onReadStory={onRead}
      />
    );

    expect(
      screen.getByRole("heading", { name: /explore stories/i })
    ).toBeInTheDocument();

    // First story is already in library
    expect(
      screen.getAllByRole("button", {
        name: new RegExp(`${CURATED_STORIES[0].title} is in My Books`, "i"),
      })[0]
    ).toBeDisabled();

    // Search filter + empty state + Clear Filters
    const searchInput = screen.getByLabelText(/search stories/i);
    fireEvent.change(searchInput, { target: { value: "zzzz-no-match" } });
    expect(
      screen.getByText(/no stories match your current filters/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: /clear filters/i })[0]);
    expect(screen.getByText(/showing 8 of 8 stories/i)).toBeInTheDocument();

    // Preview modal + Start Reading
    fireEvent.click(
      screen.getAllByRole("button", {
        name: new RegExp(`preview ${CURATED_STORIES[1].title}`, "i"),
      })[0]
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /start reading/i }));
    expect(onRead).toHaveBeenCalledWith(CURATED_STORIES[1]);

    // Add to My Books
    fireEvent.click(
      screen.getAllByRole("button", {
        name: new RegExp(`add ${CURATED_STORIES[1].title} to My Books`, "i"),
      })[0]
    );
    expect(onAdd).toHaveBeenCalledWith(CURATED_STORIES[1]);
  });
});
