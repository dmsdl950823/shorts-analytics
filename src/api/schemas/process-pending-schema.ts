import { z } from "zod";

export const processPendingRequestSchema = z.object({
  limit: z.coerce.number().int().positive().max(20).default(5),
});

export const processPendingResponseSchema = z.object({
  success: z.boolean(),
  processed: z.number(),
  failed: z.number(),
  skipped: z.number(),
  results: z.array(
    z.object({
      pageId: z.string(),
      status: z.enum(["DONE", "FAILED", "SKIPPED"]),
      url: z.string().optional(),
      error: z.string().nullable(),
    }),
  ),
  error: z
    .object({
      code: z.string(),
      message: z.string(),
    })
    .nullable(),
});
