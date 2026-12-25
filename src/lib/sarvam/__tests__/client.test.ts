import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSarvamChatCompletion } from "@/lib/sarvam/client";
import { SarvamError } from "@/lib/sarvam/types";

describe("createSarvamChatCompletion", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("throws MISSING_API_KEY when SARVAM_API_KEY is not set", async () => {
    delete process.env.SARVAM_API_KEY;

    await expect(
      createSarvamChatCompletion([{ role: "user", content: "Hello" }])
    ).rejects.toMatchObject({
      name: "SarvamError",
      code: "MISSING_API_KEY",
      statusCode: 503,
    });
  });

  it("sends request to Sarvam v2 endpoint with api-subscription-key and returns parsed answer", async () => {
    process.env.SARVAM_API_KEY = "test-secret-key";
    process.env.SARVAM_MODEL = "sarvam-105b";

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          model: "sarvam-105b",
          choices: [{ message: { role: "assistant", content: "Simple explanation." } }],
          usage: { prompt_tokens: 20, completion_tokens: 10, total_tokens: 30 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await createSarvamChatCompletion(
      [{ role: "user", content: "Explain this" }],
      { fetchImpl: mockFetch as unknown as typeof fetch }
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.sarvam.ai/v2/chat/completions");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["api-subscription-key"]).toBe(
      "test-secret-key"
    );

    expect(result).toEqual({
      answer: "Simple explanation.",
      model: "sarvam-105b",
      usage: { promptTokens: 20, completionTokens: 10, totalTokens: 30 },
      sarvamStatus: 200,
      attempts: 1,
    });
  });

  it("retries once on transient 503 and succeeds on second attempt", async () => {
    process.env.SARVAM_API_KEY = "test-secret-key";

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("Service Unavailable", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "sarvam-105b",
            choices: [{ message: { role: "assistant", content: "Recovered answer." } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const result = await createSarvamChatCompletion(
      [{ role: "user", content: "Explain this" }],
      { fetchImpl: mockFetch as unknown as typeof fetch, retryDelayMs: 0 }
    );

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.answer).toBe("Recovered answer.");
    expect(result.attempts).toBe(2);
  });

  it("retries once on transient network error and succeeds on second attempt", async () => {
    process.env.SARVAM_API_KEY = "test-secret-key";

    const mockFetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "sarvam-105b",
            choices: [{ message: { role: "assistant", content: "Recovered after reset." } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const result = await createSarvamChatCompletion(
      [{ role: "user", content: "Explain this" }],
      { fetchImpl: mockFetch as unknown as typeof fetch, retryDelayMs: 0 }
    );

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.answer).toBe("Recovered after reset.");
    expect(result.attempts).toBe(2);
  });

  it("throws AUTH_ERROR on 401/403 without retrying", async () => {
    process.env.SARVAM_API_KEY = "bad-key";

    const mockFetch = vi
      .fn()
      .mockResolvedValue(new Response("Unauthorized", { status: 401 }));

    await expect(
      createSarvamChatCompletion([{ role: "user", content: "Hi" }], {
        fetchImpl: mockFetch as unknown as typeof fetch,
        retryDelayMs: 0,
      })
    ).rejects.toMatchObject({
      code: "AUTH_ERROR",
      statusCode: 502,
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("throws RATE_LIMIT on 429 from Sarvam", async () => {
    process.env.SARVAM_API_KEY = "test-key";

    const mockFetch = vi
      .fn()
      .mockResolvedValue(new Response("Too Many Requests", { status: 429 }));

    await expect(
      createSarvamChatCompletion([{ role: "user", content: "Hi" }], {
        fetchImpl: mockFetch as unknown as typeof fetch,
      })
    ).rejects.toMatchObject({
      code: "RATE_LIMIT",
      statusCode: 429,
    });
  });

  it("throws TIMEOUT when fetch aborts", async () => {
    process.env.SARVAM_API_KEY = "test-key";

    const abortError = new Error("Aborted");
    abortError.name = "AbortError";

    const mockFetch = vi.fn().mockRejectedValue(abortError);

    await expect(
      createSarvamChatCompletion([{ role: "user", content: "Hi" }], {
        fetchImpl: mockFetch as unknown as typeof fetch,
        timeoutMs: 50,
      })
    ).rejects.toMatchObject({
      code: "TIMEOUT",
      statusCode: 504,
    });
  });

  it("retries once when Sarvam returns 200 with empty content and succeeds on second attempt", async () => {
    process.env.SARVAM_API_KEY = "test-key";

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: null }, finish_reason: "length" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "sarvam-105b",
            choices: [{ message: { content: "Recovered valid content." } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const result = await createSarvamChatCompletion(
      [{ role: "user", content: "Hi" }],
      { fetchImpl: mockFetch as unknown as typeof fetch, retryDelayMs: 0 }
    );

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.answer).toBe("Recovered valid content.");
    expect(result.attempts).toBe(2);
  });

  it("throws INVALID_RESPONSE when response JSON is persistently missing choices content", async () => {
    process.env.SARVAM_API_KEY = "test-key";

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{}] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    try {
      await createSarvamChatCompletion([{ role: "user", content: "Hi" }], {
        fetchImpl: mockFetch as unknown as typeof fetch,
        retryDelayMs: 0,
      });
      expect.fail("Expected SarvamError");
    } catch (error) {
      expect(error).toBeInstanceOf(SarvamError);
      expect((error as SarvamError).code).toBe("INVALID_RESPONSE");
    }
  });
});
