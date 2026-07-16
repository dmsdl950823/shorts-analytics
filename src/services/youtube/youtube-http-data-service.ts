import type {
  ShortsComment,
  ShortsTranscript,
  ShortsVideoMetadata,
  TranscriptSegment,
} from "../../domain/shorts.js";
import type { YouTubeDataService } from "./youtube-data-service.js";

interface YouTubeVideosResponse {
  items?: Array<{
    snippet?: {
      title?: string;
      channelTitle?: string;
      thumbnails?: Record<string, { url?: string }>;
    };
    contentDetails?: {
      duration?: string;
    };
    statistics?: {
      viewCount?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

interface YouTubeCommentsResponse {
  items?: Array<{
    snippet?: {
      topLevelComment?: {
        snippet?: {
          authorDisplayName?: string;
          textDisplay?: string;
          textOriginal?: string;
          likeCount?: number;
          publishedAt?: string;
        };
      };
    };
  }>;
  error?: {
    message?: string;
  };
}

interface YouTubeOEmbedResponse {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
}

interface TimedTextJsonResponse {
  events?: Array<{
    tStartMs?: number;
    dDurationMs?: number;
    segs?: Array<{
      utf8?: string;
    }>;
  }>;
}

interface CaptionTrack {
  langCode: string;
  name: string;
}

export class YouTubeHttpDataService implements YouTubeDataService {
  constructor(private readonly apiKey?: string) {}

  async getVideoMetadata(videoId: string): Promise<ShortsVideoMetadata> {
    if (this.apiKey) {
      const apiMetadata = await this.getVideoMetadataFromApi(videoId);
      if (apiMetadata) {
        return apiMetadata;
      }
    }

    return await this.getVideoMetadataFromOEmbed(videoId);
  }

  async getComments(videoId: string): Promise<ShortsComment[]> {
    if (!this.apiKey) {
      return [];
    }

    const url = new URL("https://www.googleapis.com/youtube/v3/commentThreads");
    url.searchParams.set("part", "snippet");
    url.searchParams.set("videoId", videoId);
    url.searchParams.set("maxResults", "20");
    url.searchParams.set("textFormat", "plainText");
    url.searchParams.set("key", this.apiKey);

    const response = await fetch(url);
    const payload = (await response.json()) as YouTubeCommentsResponse;
    if (!response.ok) {
      throw new Error(payload.error?.message ?? "YouTube comments failed");
    }

    return (
      payload.items?.map((item) => {
        const snippet = item.snippet?.topLevelComment?.snippet;
        return {
          author: snippet?.authorDisplayName ?? "",
          text: snippet?.textOriginal ?? snippet?.textDisplay ?? "",
          likeCount: snippet?.likeCount ?? 0,
          publishedAt: snippet?.publishedAt ?? "",
        };
      }) ?? []
    ).filter((comment) => comment.text);
  }

  async getTranscript(params: {
    videoId: string;
    sourceUrl: string;
    language: string;
  }): Promise<ShortsTranscript> {
    const tracks = await this.getCaptionTracks(params.videoId);
    const selectedTrack =
      tracks.find((track) => track.langCode === params.language) ?? tracks[0];

    if (!selectedTrack) {
      return unavailableTranscript();
    }

    const url = new URL("https://video.google.com/timedtext");
    url.searchParams.set("v", params.videoId);
    url.searchParams.set("lang", selectedTrack.langCode);
    url.searchParams.set("fmt", "json3");
    url.searchParams.set("name", selectedTrack.name);

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("YouTube transcript request failed");
    }

    const payload = (await response.json()) as TimedTextJsonResponse;
    const segments = toTranscriptSegments(payload);

    if (segments.length === 0) {
      return unavailableTranscript();
    }

    const fullText = segments.map((segment) => segment.text).join(" ");

    return {
      available: true,
      source: "youtube-caption",
      fullText,
      segments,
      first3SecText: textUntilSecond(segments, 3),
      first5SecText: textUntilSecond(segments, 5),
    };
  }

  private async getVideoMetadataFromApi(
    videoId: string,
  ): Promise<ShortsVideoMetadata | null> {
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,contentDetails,statistics");
    url.searchParams.set("id", videoId);
    url.searchParams.set("key", this.apiKey ?? "");

    const response = await fetch(url);
    const payload = (await response.json()) as YouTubeVideosResponse;
    if (!response.ok) {
      throw new Error(payload.error?.message ?? "YouTube metadata failed");
    }

    const item = payload.items?.[0];
    if (!item) {
      return null;
    }

    return {
      title: item.snippet?.title ?? "",
      thumbnail: bestThumbnail(item.snippet?.thumbnails),
      channel: item.snippet?.channelTitle ?? "",
      duration: parseIsoDuration(item.contentDetails?.duration ?? ""),
      viewCount: Number(item.statistics?.viewCount ?? 0),
    };
  }

  private async getVideoMetadataFromOEmbed(
    videoId: string,
  ): Promise<ShortsVideoMetadata> {
    const url = new URL("https://www.youtube.com/oembed");
    url.searchParams.set("url", `https://www.youtube.com/watch?v=${videoId}`);
    url.searchParams.set("format", "json");

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("YouTube oEmbed metadata failed");
    }

    const payload = (await response.json()) as YouTubeOEmbedResponse;
    return {
      title: payload.title ?? "",
      thumbnail: payload.thumbnail_url ?? "",
      channel: payload.author_name ?? "",
      duration: 0,
      viewCount: 0,
    };
  }

  private async getCaptionTracks(videoId: string): Promise<CaptionTrack[]> {
    const url = new URL("https://video.google.com/timedtext");
    url.searchParams.set("type", "list");
    url.searchParams.set("v", videoId);

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("YouTube caption list request failed");
    }

    return parseCaptionTracks(await response.text());
  }
}

const bestThumbnail = (
  thumbnails: Record<string, { url?: string }> | undefined,
) =>
  thumbnails?.maxres?.url ??
  thumbnails?.standard?.url ??
  thumbnails?.high?.url ??
  thumbnails?.medium?.url ??
  thumbnails?.default?.url ??
  "";

const parseIsoDuration = (duration: string) => {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) {
    return 0;
  }

  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
};

const parseCaptionTracks = (xml: string): CaptionTrack[] => {
  const trackMatches = xml.matchAll(/<track\b[^>]*>/g);
  return [...trackMatches].map((match) => ({
    langCode: decodeXmlAttribute(match[0].match(/lang_code="([^"]*)"/)?.[1]),
    name: decodeXmlAttribute(match[0].match(/name="([^"]*)"/)?.[1]),
  }));
};

const decodeXmlAttribute = (value = "") =>
  value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");

const toTranscriptSegments = (
  payload: TimedTextJsonResponse,
): TranscriptSegment[] =>
  payload.events
    ?.map((event) => {
      const text =
        event.segs
          ?.map((segment) => segment.utf8 ?? "")
          .join("")
          .trim() ?? "";
      const startSeconds = (event.tStartMs ?? 0) / 1000;
      const durationSeconds = (event.dDurationMs ?? 0) / 1000;

      return {
        startSeconds,
        endSeconds: startSeconds + durationSeconds,
        text,
      };
    })
    .filter((segment) => segment.text) ?? [];

const textUntilSecond = (
  segments: TranscriptSegment[],
  maxStartSeconds: number,
) => {
  const text = segments
    .filter((segment) => segment.startSeconds <= maxStartSeconds)
    .map((segment) => segment.text)
    .join(" ")
    .trim();

  return text || null;
};

export const unavailableTranscript = (): ShortsTranscript => ({
  available: false,
  source: "unavailable",
  fullText: null,
  segments: [],
  first3SecText: null,
  first5SecText: null,
});
