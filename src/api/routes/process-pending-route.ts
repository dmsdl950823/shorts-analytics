import type { FastifyInstance } from "fastify";
import type { NotionShortsService } from "../../services/notion/notion.service.js";
import { processPendingShorts } from "../../services/process-pending-service.js";
import type { ShortsResearchService } from "../../services/shorts-research-service.js";
import {
  processPendingRequestSchema,
  processPendingResponseSchema,
} from "../schemas/process-pending-schema.js";

export const registerProcessPendingRoute = async (
  app: FastifyInstance,
  notionShortsService: NotionShortsService | null,
  shortsResearchService: ShortsResearchService,
) => {
  app.post("/api/shorts/process-pending", async (request, reply) => {
    const startedAt = Date.now();
    const parseResult = processPendingRequestSchema.safeParse(request.body);
    const limit = parseResult.success ? parseResult.data.limit : 5;

    if (!parseResult.success) {
      return reply.status(400).send(
        processPendingResponseSchema.parse({
          success: false,
          processed: 0,
          failed: 0,
          skipped: 0,
          results: [],
          error: {
            code: "INVALID_REQUEST",
            message: parseResult.error.message,
          },
        }),
      );
    }

    if (!notionShortsService) {
      return reply.status(400).send(
        processPendingResponseSchema.parse({
          success: false,
          processed: 0,
          failed: 0,
          skipped: 0,
          results: [],
          error: {
            code: "NOTION_NOT_CONFIGURED",
            message:
              "NOTION_API_KEY and NOTION_SHORTS_DATABASE_ID are required.",
          },
        }),
      );
    }

    const response = processPendingResponseSchema.parse({
      ...(await processPendingShorts({
        notionShortsService,
        shortsResearchService,
        limit,
        logger: request.log,
      })),
    });

    request.log.info(
      { responseTimeMs: Date.now() - startedAt },
      "Pending processing completed",
    );

    return reply.type("application/json").send(response);
  });
};
