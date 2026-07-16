import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ShortsTranscript } from "../domain/shorts.js";
import {
  extractYoutubeAudio,
  removeTempAudioFile,
  removeTempAudioFilesForUrl,
} from "./audio.service.js";

const OPENAI_TRANSCRIBE_MODEL = "gpt-4o-mini-transcribe";

export interface TranscriptFallbackResult {
  transcript: ShortsTranscript | null;
  warnings: string[];
}

export interface TranscriptFallbackLogger {
  error(message: string, data?: Record<string, unknown>): void;
}

export const fallbackYoutubeTranscriptWithOpenAiStt = async (
  url: string,
  openAiApiKey: string | undefined,
  logger?: TranscriptFallbackLogger,
): Promise<TranscriptFallbackResult> => {
  const warnings: string[] = [];

  if (!openAiApiKey) {
    warnings.push(
      "Transcript STT fallback skipped; OPENAI_API_KEY is missing.",
    );
    return { transcript: null, warnings };
  }

  let audioPath: string | null = null;

  try {
    audioPath = await extractYoutubeAudio(url);
    const sttText = await transcribeAudio(audioPath, openAiApiKey);

    if (!sttText) {
      warnings.push(
        "Transcript STT fallback failed; OpenAI returned empty text.",
      );
      return { transcript: null, warnings };
    }

    return {
      transcript: {
        available: true,
        source: "openai-stt",
        fullText: sttText,
        segments: [
          {
            startSeconds: 0,
            endSeconds: 0,
            text: sttText,
          },
        ],
        first3SecText: sttText,
        first5SecText: sttText,
      },
      warnings,
    };
  } catch (error) {
    const message = errorMessage(error);
    logger?.error("Transcript STT fallback failed", { error: message });
    warnings.push(`Transcript STT fallback failed; ${message}`);
    return { transcript: null, warnings };
  } finally {
    await removeTempAudioFile(audioPath);
    await removeTempAudioFilesForUrl(url);
  }
};

export const transcribeAudio = async (
  audioPath: string,
  openAiApiKey: string,
): Promise<string> => {
  const audio = await readFile(audioPath);
  const form = new FormData();
  form.append("model", OPENAI_TRANSCRIBE_MODEL);
  form.append(
    "file",
    new Blob([audio], { type: "audio/mpeg" }),
    path.basename(audioPath),
  );

  const response = await fetch(
    "https://api.openai.com/v1/audio/transcriptions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAiApiKey}`,
      },
      body: form,
    },
  );
  const payload = (await response.json()) as {
    text?: string;
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new Error(payload.error?.message ?? "OpenAI transcription failed");
  }

  return payload.text?.trim() ?? "";
};

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Unknown error";
