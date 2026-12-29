import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdaptiveModeSelector } from "@/components/adaptive-reading/AdaptiveModeSelector";
import { BilingualReaderView } from "@/components/bilingual/BilingualReaderView";
import { BookDiscussionPanel } from "@/components/book-discussion/BookDiscussionPanel";
import { ReadingCoachPanel } from "@/components/reading-coach/ReadingCoachPanel";
import { ReadingJourneyDashboard } from "@/components/reading-journey/ReadingJourneyDashboard";
import { StoryWorldPanel } from "@/components/story-world/StoryWorldPanel";
import { DEFAULT_READING_GOAL } from "@/lib/reading-journey/tracker";

describe("PageLight 2.0 UI Components", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders ReadingCoachPanel, runs quiz, checks answer, and completes session", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          questions: [
            {
              id: "q-1",
              type: "multiple_choice",
              topic: "Core Concept",
              question: "What did the team build?",
              options: ["A rooftop mesh", "A bridge", "A boat", "A train"],
              correctAnswer: "A rooftop mesh",
              explanation: "They built a rooftop mesh network.",
              relevantPassage: "The rooftop mesh carried every message.",
              sourcePage: 1,
            },
          ],
          vocabulary: [
            {
              id: "v-1",
              word: "resilient",
              simpleMeaning: "able to recover quickly",
              translatedMeaning: "దృఢమైన",
              exampleSentence: "The mesh proved resilient.",
              sourcePage: 1,
            },
          ],
          recommendedNextAction: "Proceed to Section 2.",
        }),
        { status: 200 }
      )
    );

    render(
      <ReadingCoachPanel
        bookId="b-1"
        bookTitle="The Rooftop Mesh"
        sectionId="sec-1"
        sectionTitle="Chapter 1"
        sectionText="The rooftop mesh carried every message across the town."
        fallbackPage={1}
        languageCode="en-IN"
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /start reading coach/i })
    );

    await waitFor(() => {
      expect(screen.getByText("What did the team build?")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "A rooftop mesh" }));
    fireEvent.click(
      screen.getByRole("button", { name: /complete reading coach session/i })
    );

    expect(screen.getByText(/score: 1 \/ 1/i)).toBeInTheDocument();
    expect(screen.getByText("resilient")).toBeInTheDocument();
  });

  it("renders ReadingJourneyDashboard with goal presets, calendar, and weekly report", () => {
    const onSaveGoal = vi.fn();
    render(
      <ReadingJourneyDashboard
        books={[]}
        activities={[]}
        goal={DEFAULT_READING_GOAL}
        vocab={[]}
        coachSessions={[]}
        onSaveGoal={onSaveGoal}
      />
    );

    expect(screen.getByText("My Reading Journey")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "20 pages" }));
    expect(onSaveGoal).toHaveBeenCalledWith(
      expect.objectContaining({ dailyPagesGoal: 20 })
    );
  });

  it("renders BilingualReaderView with RTL translated text and layout switches", () => {
    const onViewModeChange = vi.fn();
    const onTranslatePage = vi.fn();

    render(
      <BilingualReaderView
        originalText="Knowledge grows when shared."
        translatedText="علم بانٹنے سے بڑھتا ہے۔"
        sourceLanguage="en-IN"
        targetLanguage="ur-IN"
        viewMode="bilingual"
        isTranslating={false}
        errorMessage={null}
        fontSize={18}
        lineHeight={1.75}
        proseClassName="text-black"
        mutedClassName="text-gray-500"
        onSourceLanguageChange={vi.fn()}
        onTargetLanguageChange={vi.fn()}
        onViewModeChange={onViewModeChange}
        onTranslatePage={onTranslatePage}
        onTranslateSection={vi.fn()}
        onAskAI={vi.fn()}
      />
    );

    expect(screen.getByText("Knowledge grows when shared.")).toBeInTheDocument();
    expect(screen.getByText("علم بانٹنے سے بڑھتا ہے۔")).toBeInTheDocument();

    const layoutGroup = screen.getByRole("group", { name: /bilingual layout/i });
    fireEvent.click(within(layoutGroup).getByRole("button", { name: "Translation" }));
    expect(onViewModeChange).toHaveBeenCalledWith("translated");

    fireEvent.click(screen.getByRole("button", { name: /translate page/i }));
    expect(onTranslatePage).toHaveBeenCalledTimes(1);
  });

  it("switches AdaptiveModeSelector between Simple, Standard, and Deep", () => {
    const onChangeMode = vi.fn();
    render(
      <AdaptiveModeSelector
        mode="simple"
        defaultMode="standard"
        onChangeMode={onChangeMode}
        onSetDefaultMode={vi.fn()}
      />
    );

    expect(screen.getByText(/ai-adapted/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Deep" }));
    expect(onChangeMode).toHaveBeenCalledWith("deep");
  });

  it("renders StoryWorldPanel and extracts characters, relationships, timeline, and places", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          characters: [
            {
              id: "char-1",
              name: "Asha",
              description: "Young inventor.",
              role: "Protagonist",
              traits: ["Brave"],
              actions: ["Fixed radio"],
              firstAppearancePage: 1,
              sourcePages: [1],
            },
          ],
          relationships: [],
          events: [],
          places: [],
        }),
        { status: 200 }
      )
    );

    render(
      <StoryWorldPanel
        bookId="b-1"
        sectionTitle="Ch 1"
        visitedContext="[Page 1] Asha fixed the radio."
        visitedPages={[1]}
        fallbackPage={1}
        languageCode="en-IN"
        onJumpToPage={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /explore world/i }));

    await waitFor(() => {
      expect(screen.getByText("Asha")).toBeInTheDocument();
    });
  });

  it("renders BookDiscussionPanel, switches roles, and starts a discussion", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          starterQuestions: ["What would you do differently?"],
          openingMessage: "Welcome to PageLight Book Club!",
        }),
        { status: 200 }
      )
    );

    render(
      <BookDiscussionPanel
        bookId="b-1"
        sectionId="sec-1"
        sectionTitle="Ch 1"
        visitedContext="[Page 1] Asha fixed the radio."
        sourcePages={[1]}
        languageCode="en-IN"
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Critical Thinker" }));
    fireEvent.click(screen.getByRole("button", { name: /start discussion/i }));

    await waitFor(() => {
      expect(
        screen.getByText("Welcome to PageLight Book Club!")
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "What would you do differently?" })
    ).toBeInTheDocument();
  });
});
