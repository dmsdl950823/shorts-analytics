import { z } from "zod";

export const researchShortsRequestSchema = z.object({
  url: z.string().url(),
  language: z.string().min(2).default("ko"),
});

export const transcriptSegmentSchema = z.object({
  startSeconds: z.number(),
  endSeconds: z.number(),
  text: z.string(),
});

export const shortsVideoSchema = z.object({
  title: z.string(),
  thumbnail: z.string(),
  channel: z.string(),
  duration: z.number(),
  viewCount: z.number(),
});

export const shortsCommentSchema = z.object({
  author: z.string(),
  text: z.string(),
  likeCount: z.number(),
  publishedAt: z.string(),
});

export const shortsAnalysisSchema = z.object({
  summary: z.string(),
  hook: z.string(),
  hookType: z.string(),
  first3Sec: z.string(),
  structure: z.string(),
  emotion: z.string(),
  cta: z.string(),
  reason: z.string(),
  ideas: z.array(z.string()),
});

export const shortsErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
});

export const shortsMetaSchema = z.object({
  isMock: z.boolean(),
  warnings: z.array(z.string()),
});

export const shortsResearchResponseSchema = z.object({
  success: z.boolean(),
  video: shortsVideoSchema,
  comments: z.array(shortsCommentSchema),
  transcript: z
    .object({
      fullText: z.string(),
      segments: z.array(transcriptSegmentSchema),
    })
    .nullable(),
  analysis: shortsAnalysisSchema.nullable(),
  meta: shortsMetaSchema,
  error: shortsErrorSchema.nullable(),
});

export type ResearchShortsRequest = z.infer<typeof researchShortsRequestSchema>;
