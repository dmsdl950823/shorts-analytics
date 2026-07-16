import type {
  AnalysisConfidence,
  ContentType,
  HookFormula,
  ShortsAnalysis,
  ShortsResearchLayer,
  ShortsResearchReport,
} from "../../domain/shorts.js";
import {
  SHORTS_ANALYSIS_PROMPT_VERSION,
  SHORTS_ANALYSIS_SYSTEM_PROMPT,
  buildShortsAnalysisPrompt,
} from "../../prompts/shorts-analysis.v1.js";
import {
  SHORTS_ANALYSIS_V2_PROMPT_VERSION,
  SHORTS_ANALYSIS_V2_SYSTEM_PROMPT,
  buildShortsAnalysisV2Prompt,
} from "../../prompts/shorts-analysis.v2.js";
import type { ShortsAnalysisService } from "./shorts-analysis-service.js";

export type ShortsAnalysisPromptVersion = "v1" | "v2";

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

export class OpenAIShortsAnalysisService implements ShortsAnalysisService {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly promptVersion: ShortsAnalysisPromptVersion = "v1",
  ) {}

  async analyzeShorts(
    params: Parameters<ShortsAnalysisService["analyzeShorts"]>[0],
  ): Promise<ShortsAnalysis> {
    const promptConfig = getPromptConfig(this.promptVersion);
    const prompt = promptConfig.buildPrompt(params);
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          {
            role: "system",
            content: promptConfig.systemPrompt,
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: {
          type: "json_object",
        },
      }),
    });

    const payload = (await response.json()) as ChatCompletionResponse;

    if (!response.ok) {
      throw new Error(payload.error?.message ?? "OpenAI request failed");
    }

    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("OpenAI returned an empty response");
    }

    return parseAnalysis(content, promptConfig.version);
  }
}

const parseAnalysis = (
  content: string,
  promptVersion: string,
): ShortsAnalysis => {
  const parsed = JSON.parse(content) as Partial<ShortsAnalysis>;
  const hookFormula = toHookFormula(
    parsed.hookFormula,
    parsed.hookFormulaName,
    parsed.hookFormulaDetail,
  );
  const base = {
    summary: stringOrEmpty(parsed.summary),
    category: stringOrEmpty(parsed.category),
    subCategory: stringOrEmpty(parsed.subCategory),
    actualHook:
      typeof parsed.actualHook === "string" ? parsed.actualHook : null,
    hookFormula,
    hookFormulaName: hookFormula.name,
    hookFormulaDetail: hookFormula.detail,
    hookType: toHookType(parsed.hookType),
    first3Sec: stringOrEmpty(parsed.first3Sec),
    structure: stringOrEmpty(parsed.structure),
    emotion: stringOrEmpty(parsed.emotion),
    cta: stringOrEmpty(parsed.cta),
    ctaType: stringOrDefault(parsed.ctaType, "없음"),
    ctaPurpose: stringOrDefault(
      parsed.ctaPurpose,
      "시청자가 다음 행동을 하도록 유도한다.",
    ),
    recommendedCtas: toStringArray(parsed.recommendedCtas),
    reason: stringOrEmpty(parsed.reason || promptVersion),
    recommendedHooks: toStringArray(parsed.recommendedHooks),
    ideas: toStringArray(parsed.ideas),
  };

  return {
    ...base,
    report: toReport(parsed.report, base),
    researchLayer: toResearchLayer(parsed.researchLayer),
  };
};

const getPromptConfig = (version: ShortsAnalysisPromptVersion) => {
  if (version === "v2") {
    return {
      version: SHORTS_ANALYSIS_V2_PROMPT_VERSION,
      systemPrompt: SHORTS_ANALYSIS_V2_SYSTEM_PROMPT,
      buildPrompt: buildShortsAnalysisV2Prompt,
    };
  }

  return {
    version: SHORTS_ANALYSIS_PROMPT_VERSION,
    systemPrompt: SHORTS_ANALYSIS_SYSTEM_PROMPT,
    buildPrompt: buildShortsAnalysisPrompt,
  };
};

const stringOrEmpty = (value: unknown) =>
  typeof value === "string" ? value : "";

const nullableString = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : null;

const toStringArray = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

const toReport = (
  value: unknown,
  base: Omit<ShortsAnalysis, "report">,
): ShortsResearchReport => {
  const report = toObject(value);
  const sourceSummary = toObject(report.sourceSummary);
  const hookLayer = toObject(report.hookLayer);
  const structureLayer = toObject(report.structureLayer);
  const audioLayer = toObject(report.audioLayer);
  const visualLayer = toObject(report.visualLayer);
  const emotionLayer = toObject(report.emotionLayer);
  const formulaLayer = toObject(report.formulaLayer);
  const hookFormula = toHookFormula(
    hookLayer.hookFormula,
    base.hookFormulaName,
    base.hookFormulaDetail,
  );

  return {
    sourceSummary: {
      contentType: toContentType(sourceSummary.contentType),
      analysisConfidence: toAnalysisConfidence(
        sourceSummary.analysisConfidence,
      ),
    },
    hookLayer: {
      actualHook: nullableString(hookLayer.actualHook) ?? base.actualHook,
      visualHook: stringOrDefault(hookLayer.visualHook, base.first3Sec),
      audioHook: stringOrDefault(
        hookLayer.audioHook,
        "확인 가능한 오디오 단서 없음",
      ),
      hookType: toHookType(hookLayer.hookType || base.hookType),
      hookCategory: toHookCategory(hookLayer.hookCategory, base.hookType),
      hookFormula,
      first3Seconds: stringOrDefault(hookLayer.first3Seconds, base.first3Sec),
    },
    structureLayer: {
      storyPattern: stringOrDefault(
        structureLayer.storyPattern,
        base.structure,
      ),
      sceneFlow: stringOrDefault(structureLayer.sceneFlow, base.structure),
      editingPattern: stringOrDefault(
        structureLayer.editingPattern,
        "짧은 장면 전환과 결과 기대감을 중심으로 구성",
      ),
      retentionPattern: stringOrDefault(
        structureLayer.retentionPattern,
        base.reason,
      ),
      loopStrategy: stringOrDefault(
        structureLayer.loopStrategy,
        "결과를 다시 확인하게 만드는 반복 시청 구조",
      ),
      cta: stringOrDefault(structureLayer.cta, base.cta),
      ctaType: stringOrDefault(structureLayer.ctaType, base.ctaType),
      ctaPurpose: stringOrDefault(structureLayer.ctaPurpose, base.ctaPurpose),
      recommendedCtas: toStringArray(structureLayer.recommendedCtas).length
        ? toStringArray(structureLayer.recommendedCtas)
        : fallbackRecommendedCtas(base),
    },
    audioLayer: {
      audioType: stringOrDefault(audioLayer.audioType, "unknown"),
      audioPattern: stringOrDefault(
        audioLayer.audioPattern,
        "현재 단계에서는 오디오 패턴을 추정 분석",
      ),
      soundObjects: toStringArray(audioLayer.soundObjects),
      bgmMood: stringOrDefault(audioLayer.bgmMood, "unknown"),
      speechStyle: stringOrDefault(audioLayer.speechStyle, "unknown"),
      sttText: nullableString(audioLayer.sttText),
    },
    visualLayer: {
      visualType: stringOrDefault(visualLayer.visualType, "unknown"),
      mainObject: stringOrDefault(
        visualLayer.mainObject,
        "제목/썸네일 기반 추정",
      ),
      cameraStyle: stringOrDefault(visualLayer.cameraStyle, "unknown"),
      shotStyle: stringOrDefault(visualLayer.shotStyle, "unknown"),
      colorMood: stringOrDefault(visualLayer.colorMood, "unknown"),
      visualSatisfaction: stringOrDefault(
        visualLayer.visualSatisfaction,
        "결과 기대감 중심",
      ),
    },
    emotionLayer: {
      primaryEmotion: stringOrDefault(
        emotionLayer.primaryEmotion,
        base.emotion,
      ),
      secondaryEmotion: stringOrDefault(
        emotionLayer.secondaryEmotion,
        "호기심",
      ),
      emotionFlow: stringOrDefault(emotionLayer.emotionFlow, base.emotion),
      satisfactionPoint: stringOrDefault(
        emotionLayer.satisfactionPoint,
        base.reason,
      ),
    },
    formulaLayer: {
      creatorFormula: stringOrDefault(
        formulaLayer.creatorFormula,
        hookFormula.detail,
      ),
      visualFormula: stringOrDefault(
        formulaLayer.visualFormula,
        "핵심 대상 제시 + 변화 기대감 + 결과 보상",
      ),
      audioFormula: stringOrDefault(
        formulaLayer.audioFormula,
        "소리 단서 + 반복 리듬 + 만족감",
      ),
      retentionFormula: stringOrDefault(
        formulaLayer.retentionFormula,
        base.reason,
      ),
      reproductionFormula: stringOrDefault(
        formulaLayer.reproductionFormula,
        hookFormula.detail,
      ),
    },
    reproductionIdeas: toStringArray(report.reproductionIdeas).length
      ? toStringArray(report.reproductionIdeas)
      : base.ideas,
    warnings: toStringArray(report.warnings),
  };
};

const toResearchLayer = (value: unknown): ShortsResearchLayer | undefined => {
  const researchLayer = toObject(value);
  if (Object.keys(researchLayer).length === 0) {
    return undefined;
  }

  const generalization = toObject(researchLayer.generalization);
  const psychology = toObject(researchLayer.psychology);

  return {
    what: stringOrEmpty(researchLayer.what),
    how: stringOrEmpty(researchLayer.how),
    why: stringOrEmpty(researchLayer.why),
    researchInsight: stringOrEmpty(researchLayer.researchInsight),
    generalization: {
      specific: stringOrEmpty(generalization.specific),
      general: stringOrEmpty(generalization.general),
      abstractFormula: stringOrEmpty(generalization.abstractFormula),
    },
    psychology: {
      primaryTrigger: stringOrEmpty(psychology.primaryTrigger),
      secondaryTrigger: toStringArray(psychology.secondaryTrigger),
      viewerIdentity: stringOrEmpty(psychology.viewerIdentity),
      curiosityGap: stringOrEmpty(psychology.curiosityGap),
      rewardExpectation: stringOrEmpty(psychology.rewardExpectation),
    },
  };
};

const toHookFormula = (
  value: unknown,
  fallbackName?: string | null,
  fallbackDetail?: string | null,
): HookFormula => {
  const formula = toObject(value);
  if (Object.keys(formula).length > 0) {
    const name = normalizeFormulaName(formula.name ?? fallbackName ?? value);
    return {
      name,
      detail: stringOrDefault(formula.detail, fallbackDetail ?? name),
      steps: toStringArray(formula.steps),
    };
  }

  if (typeof value === "string" && value.trim()) {
    return {
      name: normalizeFormulaName(value),
      detail: fallbackDetail || value.trim(),
      steps: splitFormulaSteps(value),
    };
  }

  const name = normalizeFormulaName(fallbackName);
  return {
    name,
    detail: fallbackDetail || name,
    steps: [],
  };
};

const normalizeFormulaName = (value: unknown) => {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) {
    return "기타 공식";
  }

  const firstToken = raw
    .split(/→|\+|,|\n/)
    .map((item) => item.trim())
    .filter(Boolean)[0];
  const candidate = firstToken || raw;
  const inferred = inferFormulaName(candidate);
  return truncateFormulaName(inferred);
};

const inferFormulaName = (value: string) => {
  if (value.length <= 20 && !/[.다요]$/.test(value)) {
    return value;
  }

  if (/레시피|요리|재료|조리|냉동|맛/.test(value)) {
    return "간편 레시피 공식";
  }
  if (/시간|남은|마감|기한|일\s*남/.test(value)) {
    return "시간 압박 공식";
  }
  if (/before|after|비포|애프터|전후|변화/.test(value.toLowerCase())) {
    return "비포애프터 공식";
  }
  if (/문제|해결|고민|방법|팁/.test(value)) {
    return "문제 해결 공식";
  }
  if (/결과|공개|보여/.test(value)) {
    return "결과 공개 공식";
  }
  if (/극접사|접사|만족|반복/.test(value)) {
    return "극접사 만족 공식";
  }
  if (/asmr|소리|사운드|음향/.test(value.toLowerCase())) {
    return "몰입형 ASMR 공식";
  }
  if (/도전|목표|선언/.test(value)) {
    return "도전 선언 공식";
  }
  if (/가격|비교|저렴|비싸/.test(value)) {
    return "가격 비교 공식";
  }
  if (/제품|검증|리뷰|테스트/.test(value)) {
    return "제품 검증 공식";
  }
  if (/공감|현실|나만|우리/.test(value)) {
    return "공감 유도 공식";
  }

  return "기타 공식";
};

const truncateFormulaName = (value: string) => value.trim().slice(0, 20);

const splitFormulaSteps = (value: string) =>
  value
    .split(/→|\+|\n/)
    .map((item) => item.trim())
    .filter(Boolean);

const fallbackRecommendedCtas = (base: Omit<ShortsAnalysis, "report">) => {
  if (base.recommendedCtas.length > 0) {
    return base.recommendedCtas;
  }

  return base.cta ? [base.cta] : [];
};

const toObject = (value: unknown) =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

const stringOrDefault = (value: unknown, fallback: string) => {
  const text = stringOrEmpty(value).trim();
  return text || fallback || "없음";
};

const contentTypes = new Set([
  "speech",
  "asmr",
  "music",
  "silent",
  "visual_only",
  "mixed",
  "unknown",
]);

const toContentType = (value: unknown): ContentType =>
  typeof value === "string" && contentTypes.has(value)
    ? (value as ContentType)
    : "unknown";

const confidenceTypes = new Set(["low", "medium", "high"]);

const toAnalysisConfidence = (value: unknown): AnalysisConfidence =>
  typeof value === "string" && confidenceTypes.has(value)
    ? (value as AnalysisConfidence)
    : "low";

const toHookCategory = (value: unknown, fallback: string) => {
  if (Array.isArray(value)) {
    const items = value.filter(
      (item): item is string => typeof item === "string",
    );
    return items.length ? items : fallback;
  }

  return stringOrDefault(value, fallback);
};

const hookTypes = new Set([
  "질문형",
  "충격형",
  "공감형",
  "비교형",
  "실험형",
  "문제제기형",
  "반전형",
  "정보형",
  "없음",
]);

const toHookType = (value: unknown): ShortsAnalysis["hookType"] =>
  typeof value === "string" && hookTypes.has(value)
    ? (value as ShortsAnalysis["hookType"])
    : "없음";
