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
  transcript: ShortsTranscript | null;
  language: string;
}) => {
  const transcriptText =
    params.transcript?.segments.map((segment) => segment.text).join(" ") ??
    "Transcript unavailable";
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

반드시 아래 JSON 형식만 반환:
{
  "summary": "",
  "hook": "",
  "hookType": "",
  "first3Sec": "",
  "structure": "",
  "emotion": "",
  "cta": "",
  "reason": "",
  "ideas": []
}

hookType은 반드시 아래 중 하나:
질문형, 충격형, 공감형, 비교형, 실험형, 문제제기형, 반전형, 정보형

Video:
title: ${params.video.title}
channel: ${params.video.channel}
durationSeconds: ${params.video.duration}
viewCount: ${params.video.viewCount}

Transcript:
${transcriptText}

Comments:
${commentsText}
`.trim();
};
