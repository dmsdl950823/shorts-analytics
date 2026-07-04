import type { ShortsResearch } from "../domain/shorts.js";

export interface ShortsResearchRepository {
  save(videoId: string, research: ShortsResearch): Promise<ShortsResearch>;
  findByVideoId(videoId: string): Promise<ShortsResearch | null>;
}
