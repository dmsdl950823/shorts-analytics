import cors from "@fastify/cors";
import Fastify from "fastify";
import { registerHealthRoute } from "./api/routes/health-route.js";
import { registerProcessPendingRoute } from "./api/routes/process-pending-route.js";
import { registerShortsResearchRoute } from "./api/routes/shorts-research-route.js";
import { env } from "./config/env.js";
import { InMemoryShortsResearchRepository } from "./repositories/in-memory-shorts-research-repository.js";
import { NotionShortsService } from "./services/notion/notion.service.js";
import { MockShortsAnalysisService } from "./services/openai/mock-shorts-analysis-service.js";
import { OpenAIShortsAnalysisService } from "./services/openai/openai-shorts-analysis-service.js";
import { ShortsResearchService } from "./services/shorts-research-service.js";
import { YouTubeHttpDataService } from "./services/youtube/youtube-http-data-service.js";

export const buildApp = async () => {
  const app = Fastify({
    logger: true,
  });

  await app.register(cors, {
    origin: true,
  });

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
    app.log,
    env.OPENAI_API_KEY,
  );
  const notionShortsService =
    env.NOTION_API_KEY && env.NOTION_SHORTS_DATABASE_ID
      ? new NotionShortsService(
          env.NOTION_API_KEY,
          env.NOTION_SHORTS_DATABASE_ID,
          app.log,
        )
      : null;

  await registerHealthRoute(app);
  await registerShortsResearchRoute(app, shortsResearchService);
  await registerProcessPendingRoute(
    app,
    notionShortsService,
    shortsResearchService,
  );

  return app;
};
