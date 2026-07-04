import type { ShortsAnalysis } from "../../domain/shorts.js";
import {
  SHORTS_ANALYSIS_PROMPT_VERSION,
  SHORTS_ANALYSIS_SYSTEM_PROMPT,
  buildShortsAnalysisPrompt,
} from "../../prompts/shorts-analysis.v1.js";
import type { ShortsAnalysisService } from "./shorts-analysis-service.js";

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

export class OpenAIShortsAnalysisService implements ShortsAnalysisService {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async analyzeShorts(
    params: Parameters<ShortsAnalysisService["analyzeShorts"]>[0],
  ): Promise<ShortsAnalysis> {
    const prompt = buildShortsAnalysisPrompt(params);
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          {
            role: "system",
            content: SHORTS_ANALYSIS_SYSTEM_PROMPT,
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: {
          type: "json_object",
        },
      }),
    });

    const payload = (await response.json()) as ChatCompletionResponse;

    if (!response.ok) {
      throw new Error(payload.error?.message ?? "OpenAI request failed");
    }

    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("OpenAI returned an empty response");
    }

    return parseAnalysis(content);
  }
}

const parseAnalysis = (content: string): ShortsAnalysis => {
  const parsed = JSON.parse(content) as Partial<ShortsAnalysis>;

  return {
    summary: stringOrEmpty(parsed.summary),
    hook: stringOrEmpty(parsed.hook),
    hookType: stringOrEmpty(parsed.hookType),
    first3Sec: stringOrEmpty(parsed.first3Sec),
    structure: stringOrEmpty(parsed.structure),
    emotion: stringOrEmpty(parsed.emotion),
    cta: stringOrEmpty(parsed.cta),
    reason: stringOrEmpty(parsed.reason || SHORTS_ANALYSIS_PROMPT_VERSION),
    ideas: Array.isArray(parsed.ideas)
      ? parsed.ideas.filter((idea): idea is string => typeof idea === "string")
      : [],
  };
};

const stringOrEmpty = (value: unknown) =>
  typeof value === "string" ? value : "";
