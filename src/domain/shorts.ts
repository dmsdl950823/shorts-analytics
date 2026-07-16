export type ShortsVideoId = string;

export interface ShortsVideoMetadata {
  title: string;
  thumbnail: string;
  channel: string;
  duration: number;
  viewCount: number;
}

export interface ShortsComment {
  author: string;
  text: string;
  likeCount: number;
  publishedAt: string;
}

export interface ShortsTranscript {
  available: boolean;
  source: "youtube-caption" | "generated" | "openai-stt" | "unavailable";
  fullText: string | null;
  segments: TranscriptSegment[];
  first3SecText: string | null;
  first5SecText: string | null;
}

export interface TranscriptSegment {
  startSeconds: number;
  endSeconds: number;
  text: string;
}

export interface ShortsAnalysis {
  summary: string;
  category: string;
  subCategory: string;
  actualHook: string | null;
  hookFormula: HookFormula | string | null;
  hookFormulaName?: string | null;
  hookFormulaDetail?: string | null;
  hookType:
    | "질문형"
    | "충격형"
    | "공감형"
    | "비교형"
    | "실험형"
    | "문제제기형"
    | "반전형"
    | "정보형"
    | "없음";
  first3Sec: string;
  structure: string;
  emotion: string;
  cta: string;
  ctaType: string;
  ctaPurpose: string;
  recommendedCtas: string[];
  reason: string;
  recommendedHooks: string[];
  ideas: string[];
  report: ShortsResearchReport;
  researchLayer?: ShortsResearchLayer;
}

export interface ShortsResearchLayer {
  what: string;
  how: string;
  why: string;
  researchInsight: string;
  generalization: {
    specific: string;
    general: string;
    abstractFormula: string;
  };
  psychology: {
    primaryTrigger: string;
    secondaryTrigger: string[];
    viewerIdentity: string;
    curiosityGap: string;
    rewardExpectation: string;
  };
}

export interface HookFormula {
  name: string;
  detail: string;
  steps: string[];
}

export interface ShortsResearchReport {
  sourceSummary: SourceSummaryReport;
  hookLayer: HookLayerReport;
  structureLayer: StructureLayerReport;
  audioLayer: AudioLayerReport;
  visualLayer: VisualLayerReport;
  emotionLayer: EmotionLayerReport;
  formulaLayer: FormulaLayerReport;
  reproductionIdeas: string[];
  warnings: string[];
}

export type ContentType =
  | "speech"
  | "asmr"
  | "music"
  | "silent"
  | "visual_only"
  | "mixed"
  | "unknown";

export type AnalysisConfidence = "low" | "medium" | "high";

export interface SourceSummaryReport {
  contentType: ContentType;
  analysisConfidence: AnalysisConfidence;
}

export interface HookLayerReport {
  actualHook: string | null;
  visualHook: string;
  audioHook: string;
  hookType: ShortsAnalysis["hookType"];
  hookCategory: string | string[];
  hookFormula: HookFormula | string;
  first3Seconds: string;
}

export interface StructureLayerReport {
  storyPattern: string;
  sceneFlow: string;
  editingPattern: string;
  retentionPattern: string;
  loopStrategy: string;
  cta: string;
  ctaType: string;
  ctaPurpose: string;
  recommendedCtas: string[];
}

export interface AudioLayerReport {
  audioType: string;
  audioPattern: string;
  soundObjects: string[];
  bgmMood: string;
  speechStyle: string;
  sttText: string | null;
}

export interface VisualLayerReport {
  visualType: string;
  mainObject: string;
  cameraStyle: string;
  shotStyle: string;
  colorMood: string;
  visualSatisfaction: string;
}

export interface EmotionLayerReport {
  primaryEmotion: string;
  secondaryEmotion: string;
  emotionFlow: string;
  satisfactionPoint: string;
}

export interface FormulaLayerReport {
  creatorFormula: string;
  visualFormula: string;
  audioFormula: string;
  retentionFormula: string;
  reproductionFormula: string;
}

export interface ShortsResearch {
  video: ShortsVideoMetadata;
  comments: ShortsComment[];
  transcript: ShortsTranscript;
  analysis: ShortsAnalysis | null;
  meta: ShortsResearchMeta;
  error: ShortsResearchError | null;
  createdAt: string;
}

export interface ShortsResearchResponse {
  success: boolean;
  video: ShortsVideoMetadata;
  comments: ShortsComment[];
  transcript: ShortsTranscript;
  analysis: ShortsAnalysis | null;
  meta: ShortsResearchMeta;
  error: ShortsResearchError | null;
}

export interface ShortsResearchError {
  code: string;
  message: string;
}

export interface ShortsResearchMeta {
  isMock: boolean;
  warnings: string[];
}
