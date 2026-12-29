import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { synthesizeSpeechWithBulbul } from "@/lib/voice/bulbul-client";
import {
  mapSaarasLanguageCode,
  transcribeAudioWithSaaras,
} from "@/lib/voice/saaras-client";
import { chunkTextForSpeech } from "@/lib/voice/text-chunker";
import {
  BULBUL_MAX_CHARS,
  BULBUL_MODEL,
  SAARAS_MODEL,
  getAudioFileExtension,
  normalizeAudioMimeType,
} from "@/lib/voice/voice-config";

describe("chunkTextForSpeech", () => {
  it("keeps short text in one chunk and preserves Telugu Unicode and punctuation", () => {
    const text = "నమస్కారం! 📚 PageLight helps you read comfortably.";
    const chunks = chunkTextForSpeech(text, 2200);
    expect(chunks).toEqual([text]);
  });

  it("splits multi-paragraph and long-sentence text without dropping or duplicating words", () => {
    const para1 = "Sentence one is clear. ".repeat(40).trim();
    const para2 = "తెలుగు వాక్యం చాలా స్పష్టంగా ఉంది. ".repeat(40).trim();
    const combined = `${para1}\n\n${para2}`;

    const chunks = chunkTextForSpeech(combined, 600);
    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) {
      expect(chunk.length).toBeGreaterThan(0);
      expect(chunk.length).toBeLessThanOrEqual(600);
    }

    const rejoined = chunks.join(" ").replace(/\s+/g, " ");
    const originalNormalized = combined.replace(/\s+/g, " ");
    expect(rejoined).toBe(originalNormalized);
  });

  it("handles oversized single-word/no-space segments within limit", () => {
    const giant = "A".repeat(2600);
    const chunks = chunkTextForSpeech(giant, 1000);
    expect(chunks.length).toBe(3);
    expect(chunks.join("")).toBe(giant);
  });
});

describe("transcribeAudioWithSaaras", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, SARVAM_API_KEY: "test-voice-key" };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("normalizes codec MIME types, maps extensions, and maps Saaras language codes", () => {
    expect(normalizeAudioMimeType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(normalizeAudioMimeType("video/webm;codecs=vp8,opus")).toBe("audio/webm");
    expect(normalizeAudioMimeType("audio/ogg;codecs=opus")).toBe("audio/ogg");
    expect(normalizeAudioMimeType("audio/mp4;codecs=mp4a.40.2")).toBe("audio/mp4");
    expect(getAudioFileExtension("audio/webm;codecs=opus")).toBe("webm");
    expect(getAudioFileExtension("audio/mp4")).toBe("m4a");

    expect(mapSaarasLanguageCode("auto")).toBe("unknown");
    expect(mapSaarasLanguageCode("en-IN")).toBe("en-IN");
    expect(mapSaarasLanguageCode("te-IN")).toBe("te-IN");
    expect(mapSaarasLanguageCode("English")).toBe("en-IN");
    expect(mapSaarasLanguageCode("invalid-lang")).toBe("unknown");
  });

  it("strips ;codecs=opus before forwarding to Sarvam and maps auto to unknown", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          transcript: "What is this chapter about?",
          language_code: "en-IN",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const blob = new Blob(["fake-opus-webm"], { type: "audio/webm;codecs=opus" });
    const result = await transcribeAudioWithSaaras(blob, "question.webm", {
      language: "auto",
      mode: "transcribe",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    const sentForm = init.body as FormData;
    const sentFile = sentForm.get("file") as File;
    expect(sentFile.type).toBe("audio/webm");
    expect(sentForm.get("language_code")).toBe("unknown");
    expect(result.transcript).toBe("What is this chapter about?");
  });

  it("parses real Sarvam 400 error details accurately", async () => {
    const blob = new Blob(["bytes"], { type: "audio/webm" });

    await expect(
      transcribeAudioWithSaaras(blob, "q.webm", {
        fetchImpl: vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              error: {
                code: "invalid_request_error",
                message: "Audio duration exceeds 30 seconds",
                request_id: "req_dur",
              },
            }),
            { status: 400 }
          )
        ) as unknown as typeof fetch,
      })
    ).rejects.toMatchObject({
      code: "INVALID_AUDIO",
      message: "Your recording exceeds the 30-second transcription limit.",
      sarvamRequestId: "req_dur",
    });
  });

  it("sends multipart/form-data with model saaras:v4 and returns transcript", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          transcript: "పుస్తకం యొక్క ముఖ్య ఉద్దేశ్యం ఏమిటి?",
          language_code: "te-IN",
          language_probability: 0.98,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const blob = new Blob(["fake-webm-bytes"], { type: "audio/webm" });
    const result = await transcribeAudioWithSaaras(blob, "q.webm", {
      language: "te-IN",
      mode: "transcribe",
      fetchImpl: mockFetch as unknown as typeof fetch,
      requestId: "req-1",
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.sarvam.ai/speech-to-text");
    expect((init.headers as Record<string, string>)["api-subscription-key"]).toBe(
      "test-voice-key"
    );
    const body = init.body as FormData;
    expect(body.get("model")).toBe(SAARAS_MODEL);
    expect(body.get("mode")).toBe("transcribe");
    expect(body.get("language_code")).toBe("te-IN");
    expect(result.transcript).toBe("పుస్తకం యొక్క ముఖ్య ఉద్దేశ్యం ఏమిటి?");
    expect(result.languageCode).toBe("te-IN");
  });

  it("rejects empty audio and maps 401, 429, timeout, and malformed JSON", async () => {
    const emptyBlob = new Blob([], { type: "audio/webm" });
    await expect(transcribeAudioWithSaaras(emptyBlob, "empty.webm")).rejects.toMatchObject({
      code: "INVALID_AUDIO",
    });

    const blob = new Blob(["bytes"], { type: "audio/webm" });

    await expect(
      transcribeAudioWithSaaras(blob, "q.webm", {
        fetchImpl: vi.fn().mockResolvedValue(new Response("", { status: 401 })) as unknown as typeof fetch,
      })
    ).rejects.toMatchObject({ code: "AUTH_ERROR", statusCode: 502 });

    await expect(
      transcribeAudioWithSaaras(blob, "q.webm", {
        fetchImpl: vi.fn().mockResolvedValue(new Response("", { status: 429 })) as unknown as typeof fetch,
      })
    ).rejects.toMatchObject({ code: "RATE_LIMIT", statusCode: 429 });

    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    await expect(
      transcribeAudioWithSaaras(blob, "q.webm", {
        fetchImpl: vi.fn().mockRejectedValue(abortErr) as unknown as typeof fetch,
      })
    ).rejects.toMatchObject({ code: "TIMEOUT", statusCode: 504 });

    await expect(
      transcribeAudioWithSaaras(blob, "q.webm", {
        fetchImpl: vi.fn().mockResolvedValue(new Response("{}", { status: 200 })) as unknown as typeof fetch,
      })
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE", statusCode: 502 });
  });
});

describe("synthesizeSpeechWithBulbul", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, SARVAM_API_KEY: "test-voice-key" };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("calls bulbul:v4-flash and decodes base64 mp3 audio", async () => {
    const sampleBytes = Buffer.from("ID3-mp3-audio-bytes").toString("base64");
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ audios: [sampleBytes] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await synthesizeSpeechWithBulbul({
      text: "Hello reader!",
      languageCode: "en-IN",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.sarvam.ai/text-to-speech");
    const payload = JSON.parse(init.body as string);
    expect(payload.model).toBe(BULBUL_MODEL);
    expect(payload.language_code).toBe("en-IN");
    expect(payload.output_audio_codec).toBe("mp3");
    expect(result.contentType).toBe("audio/mpeg");
    expect(Buffer.from(result.audioBytes).toString()).toBe("ID3-mp3-audio-bytes");
  });

  it("validates empty text, 2500-char limit, and invalid speaker", async () => {
    await expect(
      synthesizeSpeechWithBulbul({ text: "   ", languageCode: "en-IN" })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    await expect(
      synthesizeSpeechWithBulbul({
        text: "x".repeat(BULBUL_MAX_CHARS + 1),
        languageCode: "en-IN",
      })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    await expect(
      synthesizeSpeechWithBulbul({
        text: "Hello",
        languageCode: "en-IN",
        speaker: "invented_v3_speaker",
      })
    ).rejects.toMatchObject({ code: "INVALID_SPEAKER" });
  });
});
