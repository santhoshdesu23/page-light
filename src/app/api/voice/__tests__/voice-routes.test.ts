// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as speakPOST } from "@/app/api/voice/speak/route";
import { POST as transcribePOST } from "@/app/api/voice/transcribe/route";
import * as bulbulClient from "@/lib/voice/bulbul-client";
import * as saarasClient from "@/lib/voice/saaras-client";
import { VoiceError } from "@/lib/voice/types";

describe("POST /api/voice/transcribe", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects missing or empty audio file with 400", async () => {
    const emptyForm = new FormData();
    const res1 = await transcribePOST(
      new Request("http://localhost/api/voice/transcribe", {
        method: "POST",
        body: emptyForm,
      })
    );
    expect(res1.status).toBe(400);

    const zeroForm = new FormData();
    zeroForm.append("file", new File([], "empty.webm", { type: "audio/webm" }));
    const res2 = await transcribePOST(
      new Request("http://localhost/api/voice/transcribe", {
        method: "POST",
        body: zeroForm,
      })
    );
    expect(res2.status).toBe(400);

    const longForm = new FormData();
    longForm.append("file", new File(["audio"], "long.webm", { type: "audio/webm" }));
    longForm.append("durationSeconds", "31");
    const res3 = await transcribePOST(
      new Request("http://localhost/api/voice/transcribe", {
        method: "POST",
        body: longForm,
      })
    );
    expect(res3.status).toBe(400);
    expect((await res3.json()).error).toContain("25 seconds");
  });

  it("returns 200 transcript on valid audio upload", async () => {
    vi.spyOn(saarasClient, "transcribeAudioWithSaaras").mockResolvedValue({
      transcript: "Explain chapter one.",
      languageCode: "en-IN",
      requestId: "req-123",
    });

    const form = new FormData();
    form.append("file", new File(["audio"], "question.webm", { type: "audio/webm" }));
    form.append("language", "en-IN");

    const res = await transcribePOST(
      new Request("http://localhost/api/voice/transcribe", {
        method: "POST",
        body: form,
      })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("X-Request-Id")).toBeTruthy();
    expect(data.transcript).toBe("Explain chapter one.");
  });
});

describe("POST /api/voice/speak", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates text and languageCode", async () => {
    const res = await speakPOST(
      new Request("http://localhost/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "", languageCode: "fr-FR" }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns binary audio/mpeg on success and maps VoiceError", async () => {
    vi.spyOn(bulbulClient, "synthesizeSpeechWithBulbul").mockResolvedValueOnce({
      audioBytes: new Uint8Array([1, 2, 3, 4]),
      contentType: "audio/mpeg",
      speaker: "aparna_en_companion",
    });

    const res = await speakPOST(
      new Request("http://localhost/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Hello from PageLight.",
          languageCode: "en-IN",
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("audio/mpeg");
    expect(res.headers.get("X-Request-Id")).toBeTruthy();
    const buf = await res.arrayBuffer();
    expect(buf.byteLength).toBe(4);

    vi.spyOn(bulbulClient, "synthesizeSpeechWithBulbul").mockRejectedValueOnce(
      new VoiceError("RATE_LIMIT", "Rate limited", 429)
    );
    const errRes = await speakPOST(
      new Request("http://localhost/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Hello again.",
          languageCode: "en-IN",
        }),
      })
    );
    expect(errRes.status).toBe(429);
  });
});
