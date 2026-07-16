import "dotenv/config";
import { env } from "../src/config/env.js";
import { InMemoryShortsResearchRepository } from "../src/repositories/in-memory-shorts-research-repository.js";
import { NotionShortsService } from "../src/services/notion/notion.service.js";
import { MockShortsAnalysisService } from "../src/services/openai/mock-shorts-analysis-service.js";
import { OpenAIShortsAnalysisService } from "../src/services/openai/openai-shorts-analysis-service.js";
import { processPendingShorts } from "../src/services/process-pending-service.js";
import { ShortsResearchService } from "../src/services/shorts-research-service.js";
import { YouTubeHttpDataService } from "../src/services/youtube/youtube-http-data-service.js";

const limit = parseLimit(
  process.argv.slice(2),
  process.env.PROCESS_PENDING_LIMIT,
);

const logger = {
  info(
    first: string | Record<string, unknown>,
    second?: string | Record<string, unknown>,
  ) {
    log("info", first, second);
  },
  error(
    first: string | Record<string, unknown>,
    second?: string | Record<string, unknown>,
  ) {
    log("error", first, second);
  },
};

if (!env.NOTION_API_KEY || !env.NOTION_SHORTS_DATABASE_ID) {
  throw new Error("NOTION_API_KEY and NOTION_SHORTS_DATABASE_ID are required.");
}

const shortsAnalysisService =
  env.OPENAI_API_KEY && env.OPENAI_MODEL
    ? new OpenAIShortsAnalysisService(
        env.OPENAI_API_KEY,
        env.OPENAI_MODEL,
        env.SHORTS_ANALYSIS_PROMPT_VERSION,
      )
    : new MockShortsAnalysisService();

const shortsResearchService = new ShortsResearchService(
  new YouTubeHttpDataService(env.YOUTUBE_API_KEY),
  shortsAnalysisService,
  new InMemoryShortsResearchRepository(),
  logger,
  env.OPENAI_API_KEY,
);

const notionShortsService = new NotionShortsService(
  env.NOTION_API_KEY,
  env.NOTION_SHORTS_DATABASE_ID,
  logger,
);

const result = await processPendingShorts({
  notionShortsService,
  shortsResearchService,
  limit,
  logger,
});

console.log(JSON.stringify(result, null, 2));

function parseLimit(args: string[], envLimit: string | undefined) {
  const limitArg = args.find((arg) => arg.startsWith("--limit="));
  const rawLimit = limitArg?.replace("--limit=", "") ?? envLimit ?? "5";
  const parsed = Number(rawLimit);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
    throw new Error("limit must be an integer between 1 and 20.");
  }

  return parsed;
}

function log(
  level: "info" | "error",
  first: string | Record<string, unknown>,
  second?: string | Record<string, unknown>,
) {
  const message = typeof first === "string" ? first : String(second ?? "");
  const data =
    typeof first === "string"
      ? typeof second === "object" && second !== null
        ? second
        : {}
      : first;
  const output = JSON.stringify({ level, message, ...data });

  if (level === "error") {
    console.error(output);
    return;
  }

  console.log(output);
}
