import { describe, expect, it } from "vitest";
import type {
  ShortsComment,
  ShortsTranscript,
  ShortsVideoMetadata,
} from "../domain/shorts.js";
import { InMemoryShortsResearchRepository } from "../repositories/in-memory-shorts-research-repository.js";
import { MockShortsAnalysisService } from "./openai/mock-shorts-analysis-service.js";
import type { ShortsAnalysisService } from "./openai/shorts-analysis-service.js";
import { ShortsResearchService } from "./shorts-research-service.js";
import type { YouTubeDataService } from "./youtube/youtube-data-service.js";

class TestYouTubeDataService implements YouTubeDataService {
  async getVideoMetadata(videoId: string): Promise<ShortsVideoMetadata> {
    return {
      title: `Real video fixture ${videoId}`,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      channel: "Fixture Channel",
      duration: 32,
      viewCount: 4500,
    };
  }

  async getComments(): Promise<ShortsComment[]> {
    return [
      {
        author: "commenter-1",
        text: "The opening made the topic immediately clear.",
        likeCount: 7,
        publishedAt: "2026-01-01T00:00:00.000Z",
      },
    ];
  }

  async getTranscript(params: {
    videoId: string;
    sourceUrl: string;
    language: string;
  }): Promise<ShortsTranscript> {
    const segments = [
      {
        startSeconds: 0,
        endSeconds: 3,
        text: "The creator opens with a practical problem.",
      },
      {
        startSeconds: 3,
        endSeconds: 9,
        text: "The middle shows a simple before and after.",
      },
    ];

    return {
      available: true,
      source: "youtube-caption",
      fullText: segments.map((segment) => segment.text).join(" "),
      segments: [
        {
          startSeconds: 0,
          endSeconds: 3,
          text: "The creator opens with a practical problem.",
        },
        {
          startSeconds: 3,
          endSeconds: 9,
          text: "The middle shows a simple before and after.",
        },
      ],
      first3SecText:
        "The creator opens with a practical problem. The middle shows a simple before and after.",
      first5SecText:
        "The creator opens with a practical problem. The middle shows a simple before and after.",
    };
  }
}

describe("ShortsResearchService", () => {
  it("creates research from a YouTube Shorts URL", async () => {
    const service = new ShortsResearchService(
      new TestYouTubeDataService(),
      new MockShortsAnalysisService(),
      new InMemoryShortsResearchRepository(),
    );

    const result = await service.research({
      url: "https://www.youtube.com/shorts/abc123",
      language: "en",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.success).toBe(true);
      expect(result.value.error).toBeNull();
      expect(result.value.video.title).toContain("abc123");
      expect(result.value.comments.length).toBeGreaterThan(0);
      expect(result.value.transcript.fullText).toContain("practical problem");
      expect(result.value.transcript.segments.length).toBeGreaterThan(0);
      expect(result.value.analysis?.actualHook).toContain("practical problem");
      expect(result.value.analysis?.ideas.length).toBeGreaterThan(0);
      expect(result.value.meta.isMock).toBe(false);
    }
  });

  it("keeps a 200-compatible response when OpenAI analysis fails", async () => {
    const failingAnalysisService: ShortsAnalysisService = {
      async analyzeShorts() {
        throw new Error("OpenAI unavailable");
      },
    };
    const service = new ShortsResearchService(
      new TestYouTubeDataService(),
      failingAnalysisService,
      new InMemoryShortsResearchRepository(),
    );

    const result = await service.research({
      url: "https://www.youtube.com/shorts/abc123",
      language: "ko",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.success).toBe(true);
      expect(result.value.analysis).toBeNull();
      expect(result.value.error).toEqual({
        code: "OPENAI_ANALYSIS_FAILED",
        message: "OpenAI unavailable",
      });
    }
  });
});
