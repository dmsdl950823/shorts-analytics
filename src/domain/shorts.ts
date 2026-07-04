export type ShortsVideoId = string;

export interface ShortsVideoMetadata {
  title: string;
  thumbnail: string;
  channel: string;
  duration: number;
  viewCount: number;
}

export interface ShortsComment {
  author: string;
  text: string;
  likeCount: number;
  publishedAt: string;
}

export interface ShortsTranscript {
  videoId: ShortsVideoId;
  sourceUrl: string;
  language: string;
  segments: TranscriptSegment[];
}

export interface ShortsTranscriptResponse {
  fullText: string;
  segments: TranscriptSegment[];
}

export interface TranscriptSegment {
  startSeconds: number;
  endSeconds: number;
  text: string;
}

export interface ShortsAnalysis {
  summary: string;
  hook: string;
  hookType: string;
  first3Sec: string;
  structure: string;
  emotion: string;
  cta: string;
  reason: string;
  ideas: string[];
}

export interface ShortsResearch {
  video: ShortsVideoMetadata;
  comments: ShortsComment[];
  transcript: ShortsTranscript | null;
  analysis: ShortsAnalysis | null;
  meta: ShortsResearchMeta;
  error: ShortsResearchError | null;
  createdAt: string;
}

export interface ShortsResearchResponse {
  success: boolean;
  video: ShortsVideoMetadata;
  comments: ShortsComment[];
  transcript: ShortsTranscriptResponse | null;
  analysis: ShortsAnalysis | null;
  meta: ShortsResearchMeta;
  error: ShortsResearchError | null;
}

export interface ShortsResearchError {
  code: string;
  message: string;
}

export interface ShortsResearchMeta {
  isMock: boolean;
  warnings: string[];
}
