// timing.ts - the film's clock.
// This is a voiceover-paced film (2:55): scene boundaries come from the narration's
// scripted timestamps, not from the beat grid. The detected beat grid is kept for
// reference and optional internal accents.

import { getRemotionEnvironment } from "remotion";
import beats from "../beats.json";
import { nearestBeat, type Scene } from "./scene-frames";

export const FPS = beats.fps;

export const SOUNDTRACK: string | null = beats.audio_file;
export const AUDIO_TRIM = 0;
export const MUSIC_VOLUME = 0.4;

/** Voiceover sets the pace; scene cuts are placed by script time, not backbeat. */
export const BEAT_SYNCED = false;

/** Seconds to master frame. */
export const atSeconds = (seconds: number): number => Math.round(seconds * FPS);

const onTimeline = (frames: number[]): number[] =>
  frames.map((f) => f - AUDIO_TRIM).filter((f) => f >= 0);

export const BEATS = onTimeline(beats.beat_frames);
export const BACKBEATS = onTimeline(beats.backbeat_frames);
export const DOWNBEATS = onTimeline(beats.downbeat_frames);

const pick = (frames: number[], n: number, kind: string): number => {
  const frame = frames[n];
  if (frame === undefined) {
    throw new Error(`[timing] ${kind} ${n} does not exist: the track has ${frames.length} of them.`);
  }
  return frame;
};

export const beatFrame = (n: number): number => pick(BEATS, n, "beat");
export const backbeatFrame = (n: number): number => pick(BACKBEATS, n, "backbeat");
export const nearestBackbeat = (frame: number): number => nearestBeat(frame, BACKBEATS) ?? frame;
export const isBackbeat = (frame: number, tolerance = 1): boolean =>
  BACKBEATS.some((b) => Math.abs(b - frame) <= tolerance);

// ---------------------------------------------------------------------------
// Scene list, in order. Ends are written in seconds from the 2:55 script.
// Change one number here and everything after it re-flows.
// ---------------------------------------------------------------------------
const SCENE_ENDS = {
  hook: atSeconds(20),
  entry: atSeconds(34),
  intake: atSeconds(63),
  treasury: atSeconds(90),
  privacy: atSeconds(106),
  claim: atSeconds(140),
  wallet: atSeconds(155),
  ops: atSeconds(167),
  cta: atSeconds(175),
} as const;

export type SceneName = keyof typeof SCENE_ENDS;

/** Each scene's start and duration in master frames. */
export const SCENES = (() => {
  const scenes = {} as Record<SceneName, Scene>;
  let start = 0;
  for (const name of Object.keys(SCENE_ENDS) as SceneName[]) {
    scenes[name] = { start, duration: SCENE_ENDS[name] - start };
    start = SCENE_ENDS[name];
  }
  return scenes;
})();

/** Scene-local frame of beat n. */
export const beatInScene = (n: number, scene: Scene): number => beatFrame(n) - scene.start;

export const TOTAL_FRAMES = Object.values(SCENES).reduce((sum, s) => sum + s.duration, 0);

/** Voiceover tracks, placed in the master with their scene's offset. */
export const VO_TRACKS: readonly { scene: SceneName; file: string; offsetFrames: number }[] = [
  { scene: "hook", file: "vo/scene-01.wav", offsetFrames: 24 },
  { scene: "entry", file: "vo/scene-02.wav", offsetFrames: 36 },
  { scene: "intake", file: "vo/scene-03.wav", offsetFrames: 36 },
  { scene: "treasury", file: "vo/scene-04.wav", offsetFrames: 36 },
  { scene: "privacy", file: "vo/scene-05.wav", offsetFrames: 30 },
  { scene: "claim", file: "vo/scene-06.wav", offsetFrames: 20 },
  { scene: "wallet", file: "vo/scene-07.wav", offsetFrames: 36 },
  { scene: "ops", file: "vo/scene-08.wav", offsetFrames: 12 },
  { scene: "cta", file: "vo/scene-09.wav", offsetFrames: 36 },
];

if (getRemotionEnvironment().isStudio) {
  if (!BEAT_SYNCED) console.info("[timing] Voiceover-paced film: scene ends are placed by script time.");
}
