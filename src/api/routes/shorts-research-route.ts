import type { FastifyInstance } from "fastify";
import type { ShortsResearchService } from "../../services/shorts-research-service.js";
import {
  researchShortsRequestSchema,
  shortsResearchResponseSchema,
} from "../schemas/shorts-research-schema.js";

export const registerShortsResearchRoute = async (
  app: FastifyInstance,
  shortsResearchService: ShortsResearchService,
) => {
  app.post("/api/shorts/research", async (request, reply) => {
    const startedAt = Date.now();
    request.log.info({ startedAt }, "Shorts research request started");

    const parseResult = researchShortsRequestSchema.safeParse(request.body);

    if (!parseResult.success) {
      const response = shortsResearchResponseSchema.parse({
        success: false,
        video: {
          title: "",
          thumbnail: "",
          channel: "",
          duration: 0,
          viewCount: 0,
        },
        comments: [],
        transcript: null,
        analysis: null,
        meta: {
          isMock: false,
          warnings: [],
        },
        error: {
          code: "INVALID_REQUEST",
          message: parseResult.error.message,
        },
      });

      request.log.error(
        { responseTimeMs: Date.now() - startedAt },
        "Shorts research request validation failed",
      );

      return reply.status(400).type("application/json").send(response);
    }

    const researchResult = await shortsResearchService.research(
      parseResult.data,
    );

    if (!researchResult.ok) {
      const response = shortsResearchResponseSchema.parse({
        success: false,
        video: {
          title: "",
          thumbnail: "",
          channel: "",
          duration: 0,
          viewCount: 0,
        },
        comments: [],
        transcript: null,
        analysis: null,
        meta: {
          isMock: false,
          warnings: [],
        },
        error: {
          code: researchResult.error.code,
          message: researchResult.error.message,
        },
      });

      request.log.error(
        { responseTimeMs: Date.now() - startedAt },
        "Shorts research request failed",
      );

      return reply
        .status(researchResult.error.statusCode)
        .type("application/json")
        .send(response);
    }

    const response = shortsResearchResponseSchema.parse(researchResult.value);
    request.log.info(
      { responseTimeMs: Date.now() - startedAt },
      "Shorts research request completed",
    );

    return reply.type("application/json").send(response);
  });
};
