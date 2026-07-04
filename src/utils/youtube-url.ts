import { type AppResult, fail, ok } from "../types/result.js";

const youtubeHosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
]);

export const parseYouTubeVideoId = (input: string): AppResult<string> => {
  let url: URL;

  try {
    url = new URL(input);
  } catch {
    return fail("INVALID_URL", "A valid YouTube URL is required.");
  }

  if (!youtubeHosts.has(url.hostname)) {
    return fail("UNSUPPORTED_HOST", "Only YouTube URLs are supported.");
  }

  if (url.hostname === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    return id ? ok(id) : fail("MISSING_VIDEO_ID", "Video id was not found.");
  }

  const shortsMatch = url.pathname.match(/^\/shorts\/([^/?#]+)/);
  if (shortsMatch?.[1]) {
    return ok(shortsMatch[1]);
  }

  const watchId = url.searchParams.get("v");
  if (watchId) {
    return ok(watchId);
  }

  return fail("MISSING_VIDEO_ID", "Video id was not found.");
};
