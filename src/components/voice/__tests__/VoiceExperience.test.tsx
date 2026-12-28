import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VoiceQuestionRecorder } from "@/components/voice/VoiceQuestionRecorder";
import { useAudioPlayback } from "@/lib/voice/useAudioPlayback";

describe("VoiceQuestionRecorder", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("handles microphone permission denied gracefully", async () => {
    const permError = new Error("Denied");
    permError.name = "NotAllowedError";

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(permError),
      },
    });
    vi.stubGlobal("MediaRecorder", class {});

    render(<VoiceQuestionRecorder onUseTranscript={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /ask with voice/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/microphone permission was denied/i)
      ).toBeInTheDocument();
    });
  });

  it("records, transcribes, allows editing, populates parent, and cleans up tracks", async () => {
    const stopTrack = vi.fn();
    const fakeStream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    let recorderCreated = false;

    class MockMediaRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable?: (e: BlobEvent) => void;
      onstop?: () => void;
      static isTypeSupported = () => true;

      constructor() {
        recorderCreated = true;
      }
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({
          data: new Blob(["voice-bytes"], { type: "audio/webm" }),
        } as BlobEvent);
        this.onstop?.();
      }
    }

    vi.stubGlobal("MediaRecorder", MockMediaRecorder);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          transcript: "What did the author mean?",
          languageCode: "en-IN",
          requestId: "req-1",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const onUseTranscript = vi.fn();
    render(<VoiceQuestionRecorder onUseTranscript={onUseTranscript} />);

    fireEvent.click(screen.getByRole("button", { name: /ask with voice/i }));

    await waitFor(() => {
      expect(screen.getByText(/listening\.\.\./i)).toBeInTheDocument();
    });

    expect(recorderCreated).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /stop recording/i }));

    await waitFor(() => {
      expect(
        screen.getByLabelText(/review transcribed question/i)
      ).toBeInTheDocument();
    });

    expect(stopTrack).toHaveBeenCalledTimes(1);

    const editBox = screen.getByLabelText(/review transcribed question/i);
    fireEvent.change(editBox, {
      target: { value: "What did the author mean in chapter 1?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /use this question/i }));

    expect(onUseTranscript).toHaveBeenCalledWith(
      "What did the author mean in chapter 1?"
    );
  });

  it("rejects empty final Blob locally without calling backend", async () => {
    const stopTrack = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: stopTrack }],
        }),
      },
    });

    class EmptyBlobRecorder {
      state = "inactive";
      mimeType = "audio/webm;codecs=opus";
      ondataavailable?: (e: BlobEvent) => void;
      onstop?: () => void;
      static isTypeSupported = () => true;
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob([]) } as BlobEvent);
        this.onstop?.();
      }
    }

    vi.stubGlobal("MediaRecorder", EmptyBlobRecorder);
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    render(<VoiceQuestionRecorder onUseTranscript={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /ask with voice/i }));

    await waitFor(() => {
      expect(screen.getByText(/listening\.\.\./i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /stop recording/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/no audio was captured/i)
      ).toBeInTheDocument();
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });
});

describe("useAudioPlayback", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("plays chunks sequentially, supports pause/resume/stop, and revokes Blob URLs", async () => {
    const createUrlSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-audio");
    const revokeUrlSpy = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => undefined);

    const playMock = vi.fn().mockResolvedValue(undefined);
    const pauseMock = vi.fn();

    class MockAudio {
      src = "";
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = playMock;
      pause = pauseMock;
    }

    vi.stubGlobal("Audio", MockAudio);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(new Blob(["mp3"], { type: "audio/mpeg" }), { status: 200 })
    );

    const { result } = renderHook(() => useAudioPlayback());

    await act(async () => {
      await result.current.startNarration({
        text: "Short narration text.",
        label: "Page 1",
        languageCode: "en-IN",
      });
    });

    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(playMock).toHaveBeenCalledTimes(1);
    expect(result.current.state.status).toBe("playing");

    act(() => {
      result.current.pause();
    });
    expect(pauseMock).toHaveBeenCalled();
    expect(result.current.state.status).toBe("paused");

    await act(async () => {
      await result.current.resume();
    });
    expect(result.current.state.status).toBe("playing");

    act(() => {
      result.current.stop();
    });
    expect(result.current.state.status).toBe("idle");
    expect(revokeUrlSpy).toHaveBeenCalledWith("blob:mock-audio");
  });
});
