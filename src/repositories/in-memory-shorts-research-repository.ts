import type { ShortsResearch } from "../domain/shorts.js";
import type { ShortsResearchRepository } from "./shorts-research-repository.js";

export class InMemoryShortsResearchRepository
  implements ShortsResearchRepository
{
  private readonly records = new Map<string, ShortsResearch>();

  async save(
    videoId: string,
    research: ShortsResearch,
  ): Promise<ShortsResearch> {
    this.records.set(videoId, research);
    return research;
  }

  async findByVideoId(videoId: string): Promise<ShortsResearch | null> {
    return this.records.get(videoId) ?? null;
  }
}
