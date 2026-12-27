// Makes a video smaller on the person's own phone or laptop before it is uploaded.
// Nothing is sent anywhere here. The converter is loaded only when somebody uploads a video.

/** Biggest file we try to open. It is only read on the device, never uploaded at this size. */
export const MAX_SOURCE_BYTES = 700 * 1024 * 1024;
const SHORT_SIDE = 1080, LONG_SIDE = 1920, MAX_FPS = 30, TOP_BITRATE = 3_200_000;

/** Picture size and data rate for a clip: never larger than it came in, never above 1080 by 1920. */
export function videoTarget(width: number, height: number) {
  const k = Math.min(1, SHORT_SIDE / Math.min(width, height), LONG_SIDE / Math.max(width, height));
  const even = (n: number) => Math.max(2, Math.round((n * k) / 2) * 2);
  const w = even(width), h = even(height);
  const bitrate = Math.round(Math.max(700_000, TOP_BITRATE * Math.pow((w * h) / (SHORT_SIDE * LONG_SIDE), 0.75)));
  return { width: w, height: h, bitrate, scaled: k < 1 };
}

export interface SmallVideo {
  video: Blob;
  type: "video/mp4";
  /** The clip's sound on its own, so a borrowed sound does not download the whole video. */
  audio: Blob | null;
  seconds: number;
}

/**
 * Cuts the clip and makes it small. Gives null when this browser cannot do it without losing
 * picture or sound; the caller then uploads the original file.
 */
export async function shrinkVideo(file: Blob, o: { start: number; end: number; audio?: boolean; onProgress?: (part: number) => void }): Promise<SmallVideo | null> {
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") return null;
  // Keeps the phone awake: a sleeping screen would stop the work half way.
  const awake = await navigator.wakeLock?.request("screen").catch(() => null);
  try {
    const m = await import("mediabunny");
    const open = () => new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
    const input = open();
    const track = await input.getPrimaryVideoTrack();
    if (!track) return null;
    const sound = await input.getPrimaryAudioTrack();
    const [width, height, codec, stats] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight(), track.getCodec(), track.computePacketStats(240)]);
    const want = videoTarget(width, height);
    // Already small and in the right format: only cut it, so no quality is lost twice.
    const small = codec === "avc" && !want.scaled && stats.averageBitrate <= want.bitrate * 1.2;
    const trim = { start: o.start, end: o.end };
    const target = new m.BufferTarget();
    const job = await m.Conversion.init({
      input,
      output: new m.Output({ format: new m.Mp4OutputFormat({ fastStart: "in-memory" }), target }),
      tracks: "primary",
      trim,
      video: small ? {} : {
        codec: "avc", width: want.width, height: want.height, fit: "contain", bitrate: want.bitrate, keyFrameInterval: 2, forceTranscode: true,
        ...(stats.averagePacketRate > MAX_FPS + 1 ? { frameRate: MAX_FPS } : {}),
      },
      audio: { codec: "aac" },
      tags: {},
      showWarnings: false,
    });
    const lost = job.discardedTracks.some((d) => d.track === track || d.track === sound);
    if (!job.isValid || lost) return null;
    job.onProgress = (p) => o.onProgress?.(p * (o.audio ? 0.96 : 1));
    await job.execute();
    if (!target.buffer) return null;
    const video = new Blob([target.buffer], { type: "video/mp4" });
    const audio = o.audio && sound ? await soundOnly(m, video) : null;
    o.onProgress?.(1);
    return { video, type: "video/mp4", audio, seconds: o.end - o.start };
  } catch (e) {
    console.warn("Could not make this video smaller", e);
    return null;
  } finally {
    void awake?.release().catch(() => undefined);
  }
}

/** Copies the finished clip's sound into its own small file. A missing sound file is not a reason to stop. */
async function soundOnly(m: typeof import("mediabunny"), clip: Blob) {
  try {
    const target = new m.BufferTarget();
    const job = await m.Conversion.init({
      input: new m.Input({ source: new m.BlobSource(clip), formats: m.ALL_FORMATS }),
      output: new m.Output({ format: new m.Mp4OutputFormat({ fastStart: "in-memory" }), target }),
      video: { discard: true },
      showWarnings: false,
    });
    if (!job.isValid) return null;
    await job.execute();
    return target.buffer ? new Blob([target.buffer], { type: "video/mp4" }) : null;
  } catch { return null; }
}

export const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
