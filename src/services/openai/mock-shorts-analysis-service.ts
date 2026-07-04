import { buildShortsAnalysisPrompt } from "../../prompts/shorts-analysis.v1.js";
import type { ShortsAnalysisService } from "./shorts-analysis-service.js";

export class MockShortsAnalysisService implements ShortsAnalysisService {
  async analyzeShorts(
    params: Parameters<ShortsAnalysisService["analyzeShorts"]>[0],
  ) {
    const transcriptText =
      params.transcript?.segments.map((segment) => segment.text).join(" ") ??
      "";
    const firstComment = params.comments[0]?.text ?? "";
    const reason = params.transcript
      ? "Analysis generated from transcript, metadata, and comments."
      : "Transcript unavailable";

    void buildShortsAnalysisPrompt(params);

    return {
      summary:
        "The Short uses a fast problem-first opening, a simple explanation, and a practical takeaway to hold retention.",
      hook: "This opening gives viewers a clear reason to keep watching.",
      hookType: "problem",
      first3Sec: transcriptText.slice(0, 120),
      structure: "Problem -> mechanism -> actionable takeaway",
      emotion: firstComment ? "curiosity and usefulness" : "curiosity",
      cta: "Apply the structure to your next Short.",
      reason,
      ideas: [
        `Turn "${params.video.title}" into a before/after version.`,
        "Test a result-first opening with the same topic.",
        "Make a comment-led follow-up answering the top viewer reaction.",
      ],
    };
  }
}
