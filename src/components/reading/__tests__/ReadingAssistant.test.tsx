import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReadingAssistant } from "@/components/reading/ReadingAssistant";

describe("ReadingAssistant", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders initial form controls and empty state", () => {
    render(<ReadingAssistant />);

    expect(
      screen.getByRole("heading", { name: /ask pagelight/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /add book/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /paste from clipboard/i })
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/ask for explanation/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /ask with voice/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /explanation language/i })
    ).toHaveTextContent("English");
    expect(
      screen.getByRole("button", { name: /explain with sarvam ai/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/your explanation will appear here/i)
    ).toBeInTheDocument();
  });

  it("validates missing passage and question before calling API", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<ReadingAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: /explain with sarvam ai/i })
    );

    expect(
      screen.getByText(/please paste a passage from your book/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/please enter what you would like to understand/i)
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("shows loading state and renders successful response", async () => {
    let resolveResponse!: (value: Response) => void;
    const pendingPromise = new Promise<Response>((resolve) => {
      resolveResponse = resolve;
    });
    vi.spyOn(globalThis, "fetch").mockReturnValue(pendingPromise);

    render(<ReadingAssistant />);

    fireEvent.click(screen.getByRole("button", { name: /paste manually/i }));
    fireEvent.change(screen.getByLabelText(/book passage/i), {
      target: { value: "The quick brown fox jumps over the lazy dog." },
    });
    fireEvent.change(
      screen.getByLabelText(/ask for explanation/i),
      {
        target: { value: "Explain this sentence." },
      }
    );

    fireEvent.click(
      screen.getByRole("button", { name: /explain with sarvam ai/i })
    );

    expect(
      screen.getByText(/reading your passage with sarvam 105b/i)
    ).toBeInTheDocument();

    resolveResponse(
      new Response(
        JSON.stringify({
          answer: "It is a classic sentence containing every English letter.",
          language: "English",
          model: "sarvam-105b",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    await waitFor(() => {
      expect(
        screen.getByText(
          /it is a classic sentence containing every english letter/i
        )
      ).toBeInTheDocument();
    });
  });

  it("renders error state and supports retry", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: "Sarvam AI is not configured yet.",
            code: "MISSING_API_KEY",
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            answer: "Here is your retried explanation.",
            language: "Telugu",
            model: "sarvam-105b",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<ReadingAssistant />);

    fireEvent.click(screen.getByRole("button", { name: /paste manually/i }));
    fireEvent.change(screen.getByLabelText(/book passage/i), {
      target: { value: "A short book passage." },
    });
    fireEvent.change(
      screen.getByLabelText(/ask for explanation/i),
      {
        target: { value: "Explain in Telugu" },
      }
    );
    fireEvent.click(
      screen.getByRole("button", { name: /explanation language/i })
    );
    fireEvent.click(screen.getByRole("button", { name: /Telugu/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /explain with sarvam ai/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/sarvam ai is not configured yet/i)
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/here is your retried explanation/i)
      ).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("clears inputs and response when Clear is clicked", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          answer: "Cleared test answer.",
          language: "English",
          model: "sarvam-105b",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<ReadingAssistant />);

    fireEvent.click(screen.getByRole("button", { name: /paste manually/i }));

    const passageInput = screen.getByLabelText(
      /book passage/i
    ) as HTMLTextAreaElement;
    const questionInput = screen.getByLabelText(
      /ask for explanation/i
    ) as HTMLTextAreaElement;

    fireEvent.change(passageInput, { target: { value: "Passage text" } });
    fireEvent.change(questionInput, { target: { value: "Question text" } });
    fireEvent.click(
      screen.getByRole("button", { name: /explain with sarvam ai/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/cleared test answer/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /clear/i }));

    expect(screen.queryByLabelText(/book passage/i)).not.toBeInTheDocument();
    expect(questionInput.value).toBe("");
    expect(
      screen.getByText(/your explanation will appear here/i)
    ).toBeInTheDocument();
  });

  it("prevents duplicate submissions while a request is active", async () => {
    let resolveResponse!: (value: Response) => void;
    const pendingPromise = new Promise<Response>((resolve) => {
      resolveResponse = resolve;
    });
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockReturnValue(pendingPromise);

    render(<ReadingAssistant />);

    fireEvent.click(screen.getByRole("button", { name: /paste manually/i }));
    fireEvent.change(screen.getByLabelText(/book passage/i), {
      target: { value: "Passage text for duplicate guard." },
    });
    fireEvent.change(
      screen.getByLabelText(/ask for explanation/i),
      { target: { value: "Explain this." } }
    );

    const form = screen
      .getByRole("button", { name: /explain with sarvam ai/i })
      .closest("form")!;

    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(fetchSpy).toHaveBeenCalledTimes(1);

    resolveResponse(
      new Response(
        JSON.stringify({
          answer: "Single response.",
          language: "English",
          model: "sarvam-105b",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    await waitFor(() => {
      expect(screen.getByText(/single response/i)).toBeInTheDocument();
    });
  });

  it("handles non-JSON 504 gateway errors without losing user input and clears stale errors on new submit", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("<html>504 Gateway Timeout</html>", {
          status: 504,
          headers: { "Content-Type": "text/html" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            answer: "Recovered explanation.",
            language: "English",
            model: "sarvam-105b",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<ReadingAssistant />);

    fireEvent.click(screen.getByRole("button", { name: /paste manually/i }));

    const passageInput = screen.getByLabelText(
      /book passage/i
    ) as HTMLTextAreaElement;
    const questionInput = screen.getByLabelText(
      /ask for explanation/i
    ) as HTMLTextAreaElement;

    fireEvent.change(passageInput, { target: { value: "Preserved passage." } });
    fireEvent.change(questionInput, { target: { value: "Preserved question." } });
    fireEvent.click(
      screen.getByRole("button", { name: /explain with sarvam ai/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/request failed \(http 504\)/i)).toBeInTheDocument();
    });

    // User input preserved after failure
    expect(passageInput.value).toBe("Preserved passage.");
    expect(questionInput.value).toBe("Preserved question.");

    // Retry clears stale error and succeeds
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText(/recovered explanation/i)).toBeInTheDocument();
    });
    expect(
      screen.queryByText(/request failed \(http 504\)/i)
    ).not.toBeInTheDocument();
  });
});
