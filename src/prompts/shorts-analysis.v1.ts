import type {
  ShortsComment,
  ShortsTranscript,
  ShortsVideoMetadata,
} from "../domain/shorts.js";

export const SHORTS_ANALYSIS_PROMPT_VERSION = "shorts-analysis.v1";

export const SHORTS_ANALYSIS_SYSTEM_PROMPT = `
너는 한국 숏폼 콘텐츠 기획자이자 유튜브 쇼츠 분석가다.

반드시 한국어로만 답한다.
번역체를 쓰지 않는다.
영어 원문을 직역하지 말고, 한국 쇼츠 크리에이터가 실제로 쓰는 자연스러운 표현으로 바꿔 분석한다.

JSON key는 절대 바꾸지 않는다.
JSON value만 자연스러운 한국어로 작성한다.
마크다운, 설명문, 코드블럭 없이 JSON만 반환한다.
`.trim();

export const buildShortsAnalysisPrompt = (params: {
  video: ShortsVideoMetadata;
  comments: ShortsComment[];
  transcript: ShortsTranscript;
  language: string;
}) => {
  const transcriptText =
    params.transcript.available && params.transcript.fullText
      ? params.transcript.fullText
      : "Transcript unavailable";
  const first3SecText =
    params.transcript.first3SecText ?? "Transcript unavailable";
  const first5SecText =
    params.transcript.first5SecText ?? "Transcript unavailable";
  const commentsText =
    params.comments
      .map((comment) => `- ${comment.text}`)
      .slice(0, 20)
      .join("\n") || "Comments unavailable";

  return `
아래 영상 데이터를 보고, 한국 유튜브 쇼츠 제작자가 바로 참고할 수 있게 분석해줘.

중요:
- 직역 금지
- 번역체 금지
- 어색한 표현 금지
- 실제 한국 쇼츠에서 쓰는 말투로 작성
- "첫 3초"는 자막/오프닝 멘트처럼 바로 쓸 수 있게 작성
- "hook"은 사람이 실제로 말할 수 있는 짧은 문장으로 작성
- "structure"는 따라 만들 수 있게 단계형으로 작성
- "reason"은 왜 사람들이 끝까지 봤을지 중심으로 작성
- "ideas"는 같은 구조로 만들 수 있는 한국형 쇼츠 아이디어 3개
- Transcript가 없어도 빈 분석으로 끝내지 말고 metadata, title, thumbnail, comments, STT 결과, transcript availability 기반으로 추정 분석
- 말 없는 Shorts, ASMR, 청소, 요리, 제품 사용 영상은 visual/audio 중심으로 분석
- 실제 영상 프레임 분석은 아직 없으므로 추정한 필드는 Analysis Confidence를 low 또는 medium으로 둔다
- Hook Formula는 말 훅이 없어도 visual/audio/retention 관점으로 생성한다
- hookFormula.name은 Notion select/multi_select에 저장될 짧은 공식명으로 작성한다
- hookFormula.detail과 hookFormula.steps에는 긴 설명과 단계를 작성한다

반드시 아래 JSON 형식만 반환:
{
  "summary": "",
  "category": "",
  "subCategory": "",
  "actualHook": null,
  "hookFormula": {
    "name": "",
    "detail": "",
    "steps": []
  },
  "hookType": "",
  "first3Sec": "",
  "structure": "",
  "emotion": "",
  "cta": "",
  "reason": "",
  "recommendedHooks": [],
  "ideas": [],
  "report": {
    "sourceSummary": {
      "contentType": "unknown",
      "analysisConfidence": "low"
    },
    "hookLayer": {
      "actualHook": null,
      "visualHook": "",
      "audioHook": "",
      "hookType": "",
      "hookCategory": "",
      "hookFormula": {
        "name": "",
        "detail": "",
        "steps": []
      },
      "first3Seconds": ""
    },
    "structureLayer": {
      "storyPattern": "",
      "sceneFlow": "",
      "editingPattern": "",
      "retentionPattern": "",
      "loopStrategy": "",
      "ctaType": ""
    },
    "audioLayer": {
      "audioType": "",
      "audioPattern": "",
      "soundObjects": [],
      "bgmMood": "",
      "speechStyle": "",
      "sttText": null
    },
    "visualLayer": {
      "visualType": "",
      "mainObject": "",
      "cameraStyle": "",
      "shotStyle": "",
      "colorMood": "",
      "visualSatisfaction": ""
    },
    "emotionLayer": {
      "primaryEmotion": "",
      "secondaryEmotion": "",
      "emotionFlow": "",
      "satisfactionPoint": ""
    },
    "formulaLayer": {
      "creatorFormula": "",
      "visualFormula": "",
      "audioFormula": "",
      "retentionFormula": "",
      "reproductionFormula": ""
    },
    "reproductionIdeas": [],
    "warnings": []
  }
}

hookType은 반드시 아래 중 하나:
질문형, 충격형, 공감형, 비교형, 실험형, 문제제기형, 반전형, 정보형, 없음

contentType은 반드시 아래 중 하나:
speech, asmr, music, silent, visual_only, mixed, unknown

analysisConfidence는 반드시 아래 중 하나:
low, medium, high

actualHook 규칙:
- actualHook은 반드시 First 3 Sec Script 또는 First 5 Sec Script에 실제로 존재하는 문장만 복사한다.
- actualHook을 절대 창작하지 않는다.
- Transcript unavailable이면 actualHook은 null이다.
- actualHook이 null이어도 hookFormula는 visual/audio/retention 기반으로 생성한다.
- hookFormula.name은 20자 이내의 짧은 한국어 공식명으로 작성한다.
- hookFormula.name은 문장형으로 쓰지 않는다.
- hookFormula.name에는 줄바꿈, 화살표, 쉼표 여러 개를 넣지 않는다.
- hookFormula.detail은 actualHook이 있으면 말 훅을 포함해 설명하고, 없으면 영상 제목/썸네일/댓글/오디오 단서 기반으로 추정한다.
- hookFormula.steps는 재현 가능한 단계를 짧은 문장 배열로 작성한다.
- recommendedHooks는 창작해도 되지만 actualHook 공식이나 주제/카테고리를 기반으로 만든다.
- Transcript unavailable이면 Actual Hook은 없음으로 보고, visualHook/audioHook/creatorFormula 중심으로 분석한다.
- 영상 프레임 분석이 없는 상태에서 추정한 내용은 report.warnings에 한계를 적는다.

Hook Formula 예시:
- 간편 레시피 공식
- 시간 압박 공식
- 비포애프터 공식
- 문제 해결 공식
- 결과 공개 공식
- 극접사 만족 공식
- 몰입형 ASMR 공식
- 도전 선언 공식
- 가격 비교 공식
- 제품 검증 공식
- 공감 유도 공식

hookFormula 예시:
{
  "name": "간편 레시피 공식",
  "detail": "간단한 조리법을 먼저 소개하고, 재료를 단계적으로 보여주며, 예상보다 좋은 결과를 강조한다.",
  "steps": [
    "간단한 조리법을 먼저 제시한다",
    "재료를 순서대로 보여준다",
    "냉동식품 활용법을 제안한다",
    "예상보다 맛있는 결과를 강조한다"
  ]
}

Video:
title: ${params.video.title}
channel: ${params.video.channel}
durationSeconds: ${params.video.duration}
viewCount: ${params.video.viewCount}
transcriptSource: ${params.transcript.source}
hasTranscript: ${params.transcript.available}

Transcript:
${transcriptText}

First 3 Sec Script:
${first3SecText}

First 5 Sec Script:
${first5SecText}

Comments:
${commentsText}
`.trim();
};
