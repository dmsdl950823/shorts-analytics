import type { FastifyInstance } from "fastify";
import { z } from "zod";

const healthResponseSchema = z.object({
  ok: z.boolean(),
});

export const registerHealthRoute = async (app: FastifyInstance) => {
  app.get("/health", async (_request, reply) => {
    const response = healthResponseSchema.parse({ ok: true });
    return reply.send(response);
  });
};
