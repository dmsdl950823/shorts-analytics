import type {
  ShortsAnalysis,
  ShortsComment,
  ShortsTranscript,
  ShortsVideoMetadata,
} from "../../domain/shorts.js";

export interface ShortsAnalysisService {
  analyzeShorts(params: {
    video: ShortsVideoMetadata;
    comments: ShortsComment[];
    transcript: ShortsTranscript | null;
    language: string;
  }): Promise<ShortsAnalysis>;
}
