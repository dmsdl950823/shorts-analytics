import { sha256 } from "../utils/hash.js";
import { normalizeYouTubeUrl } from "../utils/url-normalizer.js";
import type { NotionShortsService } from "./notion/notion.service.js";
import type { ShortsResearchService } from "./shorts-research-service.js";

export interface ProcessPendingLogger {
  info(data: Record<string, unknown>, message: string): void;
  error(data: Record<string, unknown>, message: string): void;
}

export interface ProcessPendingResult {
  success: boolean;
  processed: number;
  failed: number;
  skipped: number;
  results: Array<{
    pageId: string;
    status: "DONE" | "FAILED" | "SKIPPED";
    url?: string;
    error: string | null;
  }>;
  error: null;
}

export const processPendingShorts = async (params: {
  notionShortsService: NotionShortsService;
  shortsResearchService: ShortsResearchService;
  limit: number;
  logger: ProcessPendingLogger;
}): Promise<ProcessPendingResult> => {
  const pages = await params.notionShortsService.queryPendingShorts(
    params.limit,
  );
  params.logger.info({ count: pages.length }, "Pending Notion pages found");

  const results: ProcessPendingResult["results"] = [];

  for (const page of pages) {
    try {
      params.logger.info({ pageId: page.id, url: page.url }, "Processing page");
      await params.notionShortsService.markProcessing(page.id);

      const normalized = normalizeYouTubeUrl(page.url);
      const urlHash = sha256(normalized.videoId);
      const duplicate = await params.notionShortsService.findByUrlHash(urlHash);

      if (duplicate && duplicate.id !== page.id) {
        params.logger.info({ pageId: page.id }, "Duplicate URL detected");
        await params.notionShortsService.markSkipped(page.id, urlHash);
        results.push({
          pageId: page.id,
          status: "SKIPPED",
          url: page.url,
          error: "Duplicate URL",
        });
        continue;
      }

      const researchResult = await params.shortsResearchService.research({
        url: normalized.normalizedUrl,
        language: "ko",
      });

      if (!researchResult.ok) {
        throw new Error(researchResult.error.message);
      }

      params.logger.info(
        {
          pageId: page.id,
          transcriptAvailable: researchResult.value.transcript.available,
        },
        "Shorts research completed",
      );
      await params.notionShortsService.markDone(
        page.id,
        researchResult.value,
        urlHash,
        normalized.normalizedUrl,
      );
      results.push({
        pageId: page.id,
        status: "DONE",
        url: page.url,
        error: researchResult.value.error?.message ?? null,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown processing error";
      params.logger.error({ pageId: page.id, error: message }, "Page failed");
      await params.notionShortsService
        .markFailed(page.id, message)
        .catch((markError) => {
          params.logger.error({ markError }, "Notion failed update failed");
        });
      results.push({
        pageId: page.id,
        status: "FAILED",
        url: page.url,
        error: message,
      });
    }
  }

  return {
    success: true,
    processed: results.filter((result) => result.status === "DONE").length,
    failed: results.filter((result) => result.status === "FAILED").length,
    skipped: results.filter((result) => result.status === "SKIPPED").length,
    results,
    error: null,
  };
};
