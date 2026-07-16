import { parseYouTubeVideoId } from "./youtube-url.js";

export interface NormalizedYouTubeUrl {
  videoId: string;
  normalizedUrl: string;
}

export const normalizeYouTubeUrl = (url: string): NormalizedYouTubeUrl => {
  const result = parseYouTubeVideoId(url);
  if (!result.ok) {
    throw new Error(result.error.message);
  }

  return {
    videoId: result.value,
    normalizedUrl: `https://www.youtube.com/watch?v=${result.value}`,
  };
};
