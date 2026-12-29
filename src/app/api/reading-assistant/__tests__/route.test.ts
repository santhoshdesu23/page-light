import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/reading-assistant/route";
import * as sarvamClient from "@/lib/sarvam/client";
import { SarvamError } from "@/lib/sarvam/types";

function makeRequest(body: unknown) {
  return new Request("http://localhost:3000/api/reading-assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/reading-assistant", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 when passage is missing and does not call Sarvam", async () => {
    const sarvamSpy = vi.spyOn(sarvamClient, "createSarvamChatCompletion");
    const res = await POST(
      makeRequest({ passage: "   ", question: "Explain this", language: "English" })
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(res.headers.get("X-Request-Id")).toBeTruthy();
    expect(data.code).toBe("VALIDATION_ERROR");
    expect(data.fieldErrors.passage).toBeDefined();
    expect(sarvamSpy).not.toHaveBeenCalled();
  });

  it("returns 400 when question is missing", async () => {
    const res = await POST(
      makeRequest({ passage: "A short passage.", question: "", language: "English" })
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.code).toBe("VALIDATION_ERROR");
    expect(data.fieldErrors.question).toBeDefined();
  });

  it("returns 400 when language is invalid", async () => {
    const res = await POST(
      makeRequest({
        passage: "A short passage.",
        question: "Explain this",
        language: "French",
      })
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.code).toBe("VALIDATION_ERROR");
    expect(data.fieldErrors.language).toBeDefined();
  });

  it("returns 503 when SARVAM_API_KEY is missing", async () => {
    vi.spyOn(sarvamClient, "createSarvamChatCompletion").mockRejectedValue(
      new SarvamError("MISSING_API_KEY", "Sarvam AI is not configured yet.", 503)
    );

    const res = await POST(
      makeRequest({
        passage: "A short passage.",
        question: "Explain this",
        language: "English",
      })
    );
    const data = await res.json();

    expect(res.status).toBe(503);
    expect(data.code).toBe("MISSING_API_KEY");
  });

  it("returns 200 with Sarvam answer on valid request", async () => {
    vi.spyOn(sarvamClient, "createSarvamChatCompletion").mockResolvedValue({
      answer: "This passage contrasts hope and despair.",
      model: "sarvam-105b",
      usage: { promptTokens: 42, completionTokens: 15, totalTokens: 57 },
      sarvamStatus: 200,
      attempts: 1,
    });

    const res = await POST(
      makeRequest({
        passage: "It was the best of times, it was the worst of times.",
        question: "What does this mean?",
        language: "English",
      })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({
      answer: "This passage contrasts hope and despair.",
      language: "English",
      languageCode: "en-IN",
      model: "sarvam-105b",
      pipeline: "direct",
      taskType: "explain",
      usage: { promptTokens: 42, completionTokens: 15, totalTokens: 57 },
    });
  });

  it("rejects invalid taskType with 400", async () => {
    const res = await POST(
      makeRequest({
        passage: "Some passage.",
        question: "Explain",
        language: "English",
        taskType: "unknown_task",
      })
    );
    const data = await res.json();
    expect(res.status).toBe(400);
    expect(data.code).toBe("VALIDATION_ERROR");
  });

  it("maps Sarvam auth failure, rate limit, timeout, and invalid response", async () => {
    const cases: Array<[SarvamError, number]> = [
      [new SarvamError("AUTH_ERROR", "Auth failed", 502), 502],
      [new SarvamError("RATE_LIMIT", "Rate limited", 429), 429],
      [new SarvamError("TIMEOUT", "Timed out", 504), 504],
      [new SarvamError("INVALID_RESPONSE", "Malformed", 502), 502],
    ];

    for (const [err, expectedStatus] of cases) {
      vi.spyOn(sarvamClient, "createSarvamChatCompletion").mockRejectedValueOnce(err);
      const res = await POST(
        makeRequest({
          passage: "Some passage.",
          question: "Explain",
          language: "Telugu",
        })
      );
      const data = await res.json();
      expect(res.status).toBe(expectedStatus);
      expect(data.code).toBe(err.code);
    }
  });
});
