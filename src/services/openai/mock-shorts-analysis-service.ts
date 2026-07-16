import type { ShortsAnalysis } from "../../domain/shorts.js";
import { buildShortsAnalysisPrompt } from "../../prompts/shorts-analysis.v1.js";
import type { ShortsAnalysisService } from "./shorts-analysis-service.js";

export class MockShortsAnalysisService implements ShortsAnalysisService {
  async analyzeShorts(
    params: Parameters<ShortsAnalysisService["analyzeShorts"]>[0],
  ): Promise<ShortsAnalysis> {
    const transcriptText =
      params.transcript.segments.map((segment) => segment.text).join(" ") ?? "";
    const firstComment = params.comments[0]?.text ?? "";
    const reason = params.transcript.available
      ? "Analysis generated from transcript, metadata, and comments."
      : "Transcript unavailable";
    const hookFormula = params.transcript.first3SecText
      ? {
          name: "문제 해결 공식",
          detail:
            "초반에 문제를 제시하고, 간단한 변화 과정을 보여준 뒤 실용적인 결과를 전달한다.",
          steps: [
            "초반에 문제 상황을 제시한다",
            "간단한 변화 과정을 보여준다",
            "실용적인 결과를 전달한다",
          ],
        }
      : {
          name: "결과 공개 공식",
          detail:
            "제목과 썸네일로 상황을 제시하고, 결과에 대한 기대감을 만든 뒤 반복 시청을 유도한다.",
          steps: [
            "제목과 썸네일로 상황을 제시한다",
            "결과에 대한 기대감을 만든다",
            "반복 시청을 유도한다",
          ],
        };

    void buildShortsAnalysisPrompt(params);

    return {
      summary:
        "The Short uses a fast problem-first opening, a simple explanation, and a practical takeaway to hold retention.",
      category: "콘텐츠",
      subCategory: "쇼츠 분석",
      actualHook: params.transcript.first3SecText,
      hookFormula,
      hookType: params.transcript.first3SecText ? "문제제기형" : "정보형",
      first3Sec: transcriptText.slice(0, 120),
      structure: "Problem -> mechanism -> actionable takeaway",
      emotion: firstComment ? "curiosity and usefulness" : "curiosity",
      cta: "Apply the structure to your next Short.",
      ctaType: "따라하기 유도",
      ctaPurpose: "시청자가 같은 구조를 저장하거나 직접 따라 하게 만든다.",
      recommendedCtas: [
        "이 구조 저장해두고 다음 쇼츠에 바로 써보세요.",
        "같은 방식으로 여러분 주제에도 적용해보세요.",
        "다음엔 어떤 주제로 분석해볼까요?",
      ],
      reason,
      recommendedHooks: [
        "이거 아직도 모르는 사람 많더라구요",
        "이렇게 하면 바로 차이 납니다",
        "처음부터 이렇게 보면 이해가 빨라요",
      ],
      ideas: [
        `Turn "${params.video.title}" into a before/after version.`,
        "Test a result-first opening with the same topic.",
        "Make a comment-led follow-up answering the top viewer reaction.",
      ],
      report: {
        sourceSummary: {
          contentType: params.transcript.available ? "speech" : "unknown",
          analysisConfidence: params.transcript.available ? "medium" : "low",
        },
        hookLayer: {
          actualHook: params.transcript.first3SecText,
          visualHook: "제목과 썸네일로 결과 기대감을 먼저 만든다",
          audioHook: params.transcript.available
            ? "초반 멘트가 문제 상황을 바로 잡는다"
            : "오디오 단서는 현재 단계에서 확인 제한",
          hookType: params.transcript.first3SecText ? "문제제기형" : "정보형",
          hookCategory: params.transcript.first3SecText
            ? "문제제기형"
            : "정보형",
          hookFormula,
          first3Seconds: transcriptText.slice(0, 120),
        },
        structureLayer: {
          storyPattern: "문제 제시 -> 변화 과정 -> 결과 보상",
          sceneFlow: "초반 상황 제시 후 핵심 장면을 빠르게 보여준다",
          editingPattern: "짧은 컷과 결과 중심 구성",
          retentionPattern: reason,
          loopStrategy: "결과를 다시 확인하게 만드는 구조",
          cta: "이 구조 저장해두고 다음 쇼츠에 바로 써보세요.",
          ctaType: "저장/재시도 유도",
          ctaPurpose:
            "시청자가 분석 구조를 저장하고 다음 제작에 적용하게 만든다.",
          recommendedCtas: [
            "이 구조 저장해두고 다음 쇼츠에 바로 써보세요.",
            "같은 방식으로 여러분 주제에도 적용해보세요.",
            "다음엔 어떤 주제로 분석해볼까요?",
          ],
        },
        audioLayer: {
          audioType: params.transcript.available ? "speech" : "unknown",
          audioPattern: "현재 단계에서는 transcript 기반으로 추정",
          soundObjects: [],
          bgmMood: "unknown",
          speechStyle: params.transcript.available ? "설명형" : "unknown",
          sttText:
            params.transcript.source === "openai-stt"
              ? params.transcript.fullText
              : null,
        },
        visualLayer: {
          visualType: "unknown",
          mainObject: params.video.title,
          cameraStyle: "unknown",
          shotStyle: "unknown",
          colorMood: "unknown",
          visualSatisfaction: "결과 기대감",
        },
        emotionLayer: {
          primaryEmotion: "호기심",
          secondaryEmotion: "기대감",
          emotionFlow: firstComment ? "호기심 -> 납득" : "호기심 -> 확인",
          satisfactionPoint: "짧은 시간 안에 결과를 확인하는 점",
        },
        formulaLayer: {
          creatorFormula: hookFormula.detail,
          visualFormula: "핵심 대상 제시 + 변화 기대감 + 결과 보상",
          audioFormula: "초반 소리 단서 + 반복 리듬 + 만족감",
          retentionFormula: "결과를 끝까지 보게 만드는 지연 보상",
          reproductionFormula: hookFormula.detail,
        },
        reproductionIdeas: [
          `Turn "${params.video.title}" into a before/after version.`,
          "Test a result-first opening with the same topic.",
          "Make a comment-led follow-up answering the top viewer reaction.",
        ],
        warnings: params.transcript.available
          ? []
          : ["Transcript가 없어 metadata 기반으로 추정 분석했습니다."],
      },
    };
  }
}
