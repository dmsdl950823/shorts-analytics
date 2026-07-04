import type {
  ShortsComment,
  ShortsTranscript,
  ShortsVideoMetadata,
} from "../../domain/shorts.js";

export interface YouTubeDataService {
  getVideoMetadata(videoId: string): Promise<ShortsVideoMetadata>;
  getComments(videoId: string): Promise<ShortsComment[]>;
  getTranscript(params: {
    videoId: string;
    sourceUrl: string;
    language: string;
  }): Promise<ShortsTranscript | null>;
}
