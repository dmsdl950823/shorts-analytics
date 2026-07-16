import { execFile } from "node:child_process";
import { mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { sha256 } from "../utils/hash.js";

const execFileAsync = promisify(execFile);
const AUDIO_TMP_DIR = "/tmp/shorts-research-lab";

export const extractYoutubeAudio = async (url: string): Promise<string> => {
  await mkdir(AUDIO_TMP_DIR, { recursive: true });

  const hash = audioHash(url);
  const outputTemplate = path.join(AUDIO_TMP_DIR, `${hash}.%(ext)s`);

  await execFileAsync("yt-dlp", [
    "-x",
    "--audio-format",
    "mp3",
    "-o",
    outputTemplate,
    url,
  ]);

  const audioPath = await findExtractedAudioPath(hash);
  if (!audioPath) {
    throw new Error("yt-dlp finished but extracted audio file was not found");
  }

  return audioPath;
};

export const removeTempAudioFile = async (audioPath: string | null) => {
  if (!audioPath) {
    return;
  }

  await rm(audioPath, { force: true }).catch(() => undefined);
};

export const removeTempAudioFilesForUrl = async (url: string) => {
  const hash = audioHash(url);
  const entries = await readdir(AUDIO_TMP_DIR).catch(() => []);

  await Promise.all(
    entries
      .filter((entry) => entry.startsWith(`${hash}.`))
      .map((entry) =>
        rm(path.join(AUDIO_TMP_DIR, entry), { force: true }).catch(
          () => undefined,
        ),
      ),
  );
};

const findExtractedAudioPath = async (hash: string): Promise<string | null> => {
  const entries = await readdir(AUDIO_TMP_DIR).catch(() => []);
  const candidates = entries
    .filter((entry) => entry.startsWith(`${hash}.`))
    .map((entry) => path.join(AUDIO_TMP_DIR, entry));

  for (const candidate of candidates) {
    const fileStat = await stat(candidate).catch(() => null);
    if (fileStat?.isFile()) {
      return candidate;
    }
  }

  return null;
};

const audioHash = (url: string) => sha256(url).slice(0, 24);
