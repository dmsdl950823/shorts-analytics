import type {
  ShortsAnalysis,
  ShortsResearch,
  ShortsResearchError,
  ShortsResearchResponse,
  ShortsTranscript,
  ShortsVideoMetadata,
} from "../domain/shorts.js";
import type { ShortsResearchRepository } from "../repositories/shorts-research-repository.js";
import { type AppResult, ok } from "../types/result.js";
import { parseYouTubeVideoId } from "../utils/youtube-url.js";
import type { ShortsAnalysisService } from "./openai/shorts-analysis-service.js";
import type { YouTubeDataService } from "./youtube/youtube-data-service.js";

export interface ResearchShortsInput {
  url: string;
  language: string;
}

export interface ShortsResearchLogger {
  info(message: string, data?: Record<string, unknown>): void;
  error(message: string, data?: Record<string, unknown>): void;
}

export class ShortsResearchService {
  constructor(
    private readonly youtubeDataService: YouTubeDataService,
    private readonly shortsAnalysisService: ShortsAnalysisService,
    private readonly shortsResearchRepository: ShortsResearchRepository,
    private readonly logger?: ShortsResearchLogger,
  ) {}

  async research(
    input: ResearchShortsInput,
  ): Promise<AppResult<ShortsResearchResponse>> {
    const videoIdResult = parseYouTubeVideoId(input.url);
    if (!videoIdResult.ok) {
      return videoIdResult;
    }

    const existing = await this.shortsResearchRepository.findByVideoId(
      videoIdResult.value,
    );
    if (existing) {
      return ok(this.toSuccessResponse(existing));
    }

    const warnings: string[] = [];
    const video = await this.resolveVideoMetadata(
      videoIdResult.value,
      warnings,
    );
    const comments = await this.resolveComments(videoIdResult.value, warnings);
    const transcript = await this.resolveTranscript(
      {
        videoId: videoIdResult.value,
        sourceUrl: input.url,
        language: input.language,
      },
      warnings,
    );
    const analysisResult = await this.resolveAnalysis({
      video,
      comments,
      transcript,
      language: input.language,
    });

    const research: ShortsResearch = {
      video,
      comments,
      transcript,
      analysis: analysisResult.analysis,
      meta: {
        isMock: warnings.length > 0,
        warnings,
      },
      error: analysisResult.error,
      createdAt: new Date().toISOString(),
    };

    return ok(
      this.toSuccessResponse(
        await this.shortsResearchRepository.save(videoIdResult.value, research),
      ),
    );
  }

  private async resolveVideoMetadata(
    videoId: string,
    warnings: string[],
  ): Promise<ShortsVideoMetadata> {
    try {
      const video = await this.youtubeDataService.getVideoMetadata(videoId);
      if (video.duration === 0 || video.viewCount === 0) {
        warnings.push(
          "Video metadata was collected from a partial public fallback.",
        );
      }
      return video;
    } catch (error) {
      this.logger?.error("YouTube metadata failed", {
        videoId,
        error: this.errorMessage(error),
      });
      warnings.push("Video metadata collection failed; empty fallback used.");
      return {
        title: "",
        thumbnail: "",
        channel: "",
        duration: 0,
        viewCount: 0,
      };
    }
  }

  private async resolveComments(videoId: string, warnings: string[]) {
    try {
      const comments = await this.youtubeDataService.getComments(videoId);
      if (comments.length === 0) {
        warnings.push(
          "Comments are unavailable or not enabled for this video.",
        );
      }
      return comments;
    } catch (error) {
      this.logger?.error("YouTube comments failed", {
        videoId,
        error: this.errorMessage(error),
      });
      warnings.push("Comments collection failed; empty fallback used.");
      return [];
    }
  }

  private async resolveTranscript(
    params: {
      videoId: string;
      sourceUrl: string;
      language: string;
    },
    warnings: string[],
  ) {
    try {
      const transcript = await this.youtubeDataService.getTranscript(params);
      if (!transcript) {
        warnings.push("Transcript is unavailable; transcript=null was used.");
      }
      return transcript;
    } catch (error) {
      this.logger?.error("YouTube transcript failed", {
        videoId: params.videoId,
        error: this.errorMessage(error),
      });
      warnings.push("Transcript collection failed; transcript=null was used.");
      return null;
    }
  }

  private async resolveAnalysis(params: {
    video: ShortsVideoMetadata;
    comments: Awaited<ReturnType<YouTubeDataService["getComments"]>>;
    transcript: Awaited<ReturnType<YouTubeDataService["getTranscript"]>>;
    language: string;
  }): Promise<{
    analysis: ShortsAnalysis | null;
    error: ShortsResearchError | null;
  }> {
    const startedAt = Date.now();

    try {
      const analysis = await this.shortsAnalysisService.analyzeShorts(params);
      this.logger?.info("OpenAI analysis completed", {
        responseTimeMs: Date.now() - startedAt,
      });
      return {
        analysis,
        error: null,
      };
    } catch (error) {
      const message = this.errorMessage(error);
      this.logger?.error("OpenAI analysis failed", {
        responseTimeMs: Date.now() - startedAt,
        error: message,
      });
      return {
        analysis: null,
        error: {
          code: "OPENAI_ANALYSIS_FAILED",
          message,
        },
      };
    }
  }

  private toSuccessResponse(research: ShortsResearch): ShortsResearchResponse {
    return {
      success: true,
      video: research.video,
      comments: research.comments,
      transcript: research.transcript
        ? this.toTranscriptResponse(research.transcript)
        : null,
      analysis: research.analysis,
      meta: research.meta,
      error: research.error,
    };
  }

  private toTranscriptResponse(transcript: ShortsTranscript) {
    return {
      fullText: transcript.segments.map((segment) => segment.text).join(" "),
      segments: transcript.segments,
    };
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : "Unknown error";
  }
}
