"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { chunkTextForSpeech } from "./text-chunker";
import type { VoiceLanguageCode } from "./types";

export type PlaybackStatus =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "error";

export interface NarrationRequest {
  text: string;
  label: string;
  languageCode: VoiceLanguageCode;
  speaker?: string;
  pace?: number;
}

export interface AudioPlaybackState {
  status: PlaybackStatus;
  activeLabel: string | null;
  currentChunkIndex: number;
  totalChunks: number;
  errorMessage: string | null;
  needsManualPlay: boolean;
}

export function useAudioPlayback() {
  const [state, setState] = useState<AudioPlaybackState>({
    status: "idle",
    activeLabel: null,
    currentChunkIndex: 0,
    totalChunks: 0,
    errorMessage: null,
    needsManualPlay: false,
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sessionIdRef = useRef(0);
  const chunksRef = useRef<string[]>([]);
  const lastRequestRef = useRef<NarrationRequest | null>(null);
  const playChunkRef = useRef<
    ((chunkIndex: number, request: NarrationRequest, sessionId: number) => Promise<void>) | null
  >(null);

  const revokeCurrentUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const cleanupAudio = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    revokeCurrentUrl();
  }, [revokeCurrentUrl]);

  const stop = useCallback(() => {
    sessionIdRef.current += 1;
    cleanupAudio();
    chunksRef.current = [];
    setState({
      status: "idle",
      activeLabel: null,
      currentChunkIndex: 0,
      totalChunks: 0,
      errorMessage: null,
      needsManualPlay: false,
    });
  }, [cleanupAudio]);

  const playChunk = useCallback(
    async (
      chunkIndex: number,
      request: NarrationRequest,
      sessionId: number
    ) => {
      const chunks = chunksRef.current;
      if (sessionId !== sessionIdRef.current) return;

      if (chunkIndex >= chunks.length) {
        cleanupAudio();
        setState((prev) => ({
          ...prev,
          status: "idle",
          currentChunkIndex: 0,
          totalChunks: 0,
          activeLabel: null,
          needsManualPlay: false,
        }));
        return;
      }

      setState({
        status: "loading",
        activeLabel: request.label,
        currentChunkIndex: chunkIndex,
        totalChunks: chunks.length,
        errorMessage: null,
        needsManualPlay: false,
      });

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const response = await fetch("/api/voice/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: chunks[chunkIndex],
            languageCode: request.languageCode,
            ...(request.speaker ? { speaker: request.speaker } : {}),
            ...(request.pace ? { pace: request.pace } : {}),
          }),
          signal: controller.signal,
        });

        if (sessionId !== sessionIdRef.current) return;

        if (!response.ok) {
          const raw = await response.text();
          let msg = `Audio generation failed (HTTP ${response.status}).`;
          try {
            const parsed = JSON.parse(raw) as { error?: string };
            if (parsed.error) msg = parsed.error;
          } catch {
            // keep default message
          }
          setState((prev) => ({
            ...prev,
            status: "error",
            errorMessage: msg,
          }));
          return;
        }

        const audioBlob = await response.blob();
        if (sessionId !== sessionIdRef.current) return;

        cleanupAudio();
        const url = URL.createObjectURL(audioBlob);
        objectUrlRef.current = url;

        const audio = new Audio(url);
        audioRef.current = audio;

        audio.onended = () => {
          if (sessionId !== sessionIdRef.current) return;
          void playChunkRef.current?.(chunkIndex + 1, request, sessionId);
        };

        audio.onerror = () => {
          if (sessionId !== sessionIdRef.current) return;
          setState((prev) => ({
            ...prev,
            status: "error",
            errorMessage: "Unable to play the generated audio.",
          }));
        };

        try {
          await audio.play();
          if (sessionId !== sessionIdRef.current) return;
          setState({
            status: "playing",
            activeLabel: request.label,
            currentChunkIndex: chunkIndex,
            totalChunks: chunks.length,
            errorMessage: null,
            needsManualPlay: false,
          });
        } catch {
          if (sessionId !== sessionIdRef.current) return;
          setState({
            status: "paused",
            activeLabel: request.label,
            currentChunkIndex: chunkIndex,
            totalChunks: chunks.length,
            errorMessage: null,
            needsManualPlay: true,
          });
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        if (sessionId !== sessionIdRef.current) return;
        setState((prev) => ({
          ...prev,
          status: "error",
          errorMessage: "Network error while generating audio. Please try again.",
        }));
      }
    },
    [cleanupAudio]
  );

  useEffect(() => {
    playChunkRef.current = playChunk;
  }, [playChunk]);

  const startNarration = useCallback(
    async (request: NarrationRequest) => {
      const chunks = chunkTextForSpeech(request.text);
      if (chunks.length === 0) {
        setState({
          status: "error",
          activeLabel: request.label,
          currentChunkIndex: 0,
          totalChunks: 0,
          errorMessage: "There is no readable text to narrate.",
          needsManualPlay: false,
        });
        return;
      }

      sessionIdRef.current += 1;
      const sessionId = sessionIdRef.current;
      cleanupAudio();
      chunksRef.current = chunks;
      lastRequestRef.current = request;

      await playChunk(0, request, sessionId);
    },
    [cleanupAudio, playChunk]
  );

  const pause = useCallback(() => {
    if (audioRef.current && state.status === "playing") {
      audioRef.current.pause();
      setState((prev) => ({ ...prev, status: "paused" }));
    }
  }, [state.status]);

  const resume = useCallback(async () => {
    if (!audioRef.current) return;
    try {
      await audioRef.current.play();
      setState((prev) => ({
        ...prev,
        status: "playing",
        needsManualPlay: false,
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        status: "error",
        errorMessage: "Browser blocked audio playback. Click Play to retry.",
      }));
    }
  }, []);

  const replay = useCallback(() => {
    if (lastRequestRef.current) {
      void startNarration(lastRequestRef.current);
    }
  }, [startNarration]);

  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      cleanupAudio();
    };
  }, [cleanupAudio]);

  return {
    state,
    startNarration,
    pause,
    resume,
    stop,
    replay,
  };
}
