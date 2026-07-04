import { describe, expect, it } from "vitest";
import { parseYouTubeVideoId } from "./youtube-url.js";

describe("parseYouTubeVideoId", () => {
  it("parses Shorts URLs", () => {
    const result = parseYouTubeVideoId("https://www.youtube.com/shorts/abc123");

    expect(result).toEqual({ ok: true, value: "abc123" });
  });

  it("parses watch URLs", () => {
    const result = parseYouTubeVideoId(
      "https://www.youtube.com/watch?v=xyz789",
    );

    expect(result).toEqual({ ok: true, value: "xyz789" });
  });

  it("rejects non-YouTube URLs", () => {
    const result = parseYouTubeVideoId("https://example.com/watch?v=xyz789");

    expect(result.ok).toBe(false);
  });
});
