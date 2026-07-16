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

const hookFormulaSchema = z.union([
  z.object({
    name: z.string(),
    detail: z.string(),
    steps: z.array(z.string()),
  }),
  z.string(),
  z.null(),
]);

export const shortsAnalysisSchema = z.object({
  summary: z.string(),
  category: z.string(),
  subCategory: z.string(),
  actualHook: z.string().nullable(),
  hookFormula: hookFormulaSchema,
  hookFormulaName: z.string().nullable().optional(),
  hookFormulaDetail: z.string().nullable().optional(),
  hookType: z.enum([
    "질문형",
    "충격형",
    "공감형",
    "비교형",
    "실험형",
    "문제제기형",
    "반전형",
    "정보형",
    "없음",
  ]),
  first3Sec: z.string(),
  structure: z.string(),
  emotion: z.string(),
  cta: z.string(),
  ctaType: z.string(),
  ctaPurpose: z.string(),
  recommendedCtas: z.array(z.string()),
  reason: z.string(),
  recommendedHooks: z.array(z.string()),
  ideas: z.array(z.string()),
  report: z.object({
    sourceSummary: z.object({
      contentType: z.enum([
        "speech",
        "asmr",
        "music",
        "silent",
        "visual_only",
        "mixed",
        "unknown",
      ]),
      analysisConfidence: z.enum(["low", "medium", "high"]),
    }),
    hookLayer: z.object({
      actualHook: z.string().nullable(),
      visualHook: z.string(),
      audioHook: z.string(),
      hookType: z.enum([
        "질문형",
        "충격형",
        "공감형",
        "비교형",
        "실험형",
        "문제제기형",
        "반전형",
        "정보형",
        "없음",
      ]),
      hookCategory: z.union([z.string(), z.array(z.string())]),
      hookFormula: z.union([
        z.object({
          name: z.string(),
          detail: z.string(),
          steps: z.array(z.string()),
        }),
        z.string(),
      ]),
      first3Seconds: z.string(),
    }),
    structureLayer: z.object({
      storyPattern: z.string(),
      sceneFlow: z.string(),
      editingPattern: z.string(),
      retentionPattern: z.string(),
      loopStrategy: z.string(),
      cta: z.string(),
      ctaType: z.string(),
      ctaPurpose: z.string(),
      recommendedCtas: z.array(z.string()),
    }),
    audioLayer: z.object({
      audioType: z.string(),
      audioPattern: z.string(),
      soundObjects: z.array(z.string()),
      bgmMood: z.string(),
      speechStyle: z.string(),
      sttText: z.string().nullable(),
    }),
    visualLayer: z.object({
      visualType: z.string(),
      mainObject: z.string(),
      cameraStyle: z.string(),
      shotStyle: z.string(),
      colorMood: z.string(),
      visualSatisfaction: z.string(),
    }),
    emotionLayer: z.object({
      primaryEmotion: z.string(),
      secondaryEmotion: z.string(),
      emotionFlow: z.string(),
      satisfactionPoint: z.string(),
    }),
    formulaLayer: z.object({
      creatorFormula: z.string(),
      visualFormula: z.string(),
      audioFormula: z.string(),
      retentionFormula: z.string(),
      reproductionFormula: z.string(),
    }),
    reproductionIdeas: z.array(z.string()),
    warnings: z.array(z.string()),
  }),
  researchLayer: z
    .object({
      what: z.string(),
      how: z.string(),
      why: z.string(),
      researchInsight: z.string(),
      generalization: z.object({
        specific: z.string(),
        general: z.string(),
        abstractFormula: z.string(),
      }),
      psychology: z.object({
        primaryTrigger: z.string(),
        secondaryTrigger: z.array(z.string()),
        viewerIdentity: z.string(),
        curiosityGap: z.string(),
        rewardExpectation: z.string(),
      }),
    })
    .optional(),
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
  transcript: z.object({
    available: z.boolean(),
    source: z.enum([
      "youtube-caption",
      "generated",
      "openai-stt",
      "unavailable",
    ]),
    fullText: z.string().nullable(),
    segments: z.array(transcriptSegmentSchema),
    first3SecText: z.string().nullable(),
    first5SecText: z.string().nullable(),
  }),
  analysis: shortsAnalysisSchema.nullable(),
  meta: shortsMetaSchema,
  error: shortsErrorSchema.nullable(),
});

export type ResearchShortsRequest = z.infer<typeof researchShortsRequestSchema>;
