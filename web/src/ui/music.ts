/**
 * Song catalog and the picker reducer.
 *
 * Gleam is the home bed: the existing major loops. It follows the subject
 * being played, so Arithmetic stays on the first loop until a higher subject
 * crosses an evolution threshold. Skywave and Light the Lantern are each one
 * whole recording. The file fades out at the end and the buffer loops back
 * to the start. There is no bridge and no section grid. Switching songs
 * starts the chosen track from the beginning.
 */

import { EVOLUTIONS, bridgeFile, scheduleEvolution } from "./evolutions";

export const MUSIC_UNLOCK_STREAK = 50;

export const MOMENTUM_STEP = 12;

/** Playback does not crossfade Skywave. The whole track fades out and the buffer loops. */
export const SKYWAVE_LOOP_XFADE = 0.02;

export interface SongStage {
  file: string;
  /** One-shot pickup into this stage. The first stage has none. */
  bridge?: string;
}

export interface SongGrid {
  /** Beats per minute the stage cuts were measured on. */
  bpm: number;
  /** Seconds from the start of the source to the first downbeat. */
  firstBeat: number;
  /** Whole bars in each stage, counted from firstBeat. */
  bars: readonly number[];
}

export interface SongDef {
  id: string;
  title: string;
  credit: string;
  stages: readonly SongStage[];
  /** Present on the recorded songs. Gleam is not on this grid. */
  grid?: SongGrid;
}

export interface PickerState {
  open: boolean;
  committedId: string;
  pendingId: string | null;
  evoIndex: number;
  baseline: number;
}

export interface StagePlan {
  index: number;
  /** Bridge that leads into `index`. A drop has none. */
  bridgeIndex: number | null;
  waitForLoopEnd: boolean;
}

export function musicUnlocked(streak: number, bestStreak = 0): boolean {
  const live = Number.isFinite(streak) ? streak : 0;
  const best = Number.isFinite(bestStreak) ? bestStreak : 0;
  return live >= MUSIC_UNLOCK_STREAK || best >= MUSIC_UNLOCK_STREAK;
}

/** Stage from momentum gained since this song started. NaN and negatives stay on Evo 1. */
export function evoIndexForMomentum(gain: number, stageCount: number): number {
  const count = Number.isFinite(stageCount) ? Math.floor(stageCount) : 0;
  if (count <= 0) return 0;
  if (!Number.isFinite(gain) || gain < 0) return 0;
  return Math.min(count - 1, Math.floor(gain / MOMENTUM_STEP));
}

export function evoLabel(index: number): string {
  const n = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  return `Evo ${n + 1}`;
}

function wholeTrack(folder: string): SongStage[] {
  return [{ file: `audio/evolutions/cc/${folder}/track.wav` }];
}

function gleamStages(): SongStage[] {
  return EVOLUTIONS.map((track, index) => {
    const bridge = bridgeFile(index);
    return bridge ? { file: track.file, bridge } : { file: track.file };
  });
}

export const SONGS: readonly SongDef[] = [
  {
    id: "gleam",
    title: "Gleam",
    credit: "",
    stages: gleamStages(),
  },
  {
    id: "skywave",
    title: "Skywave",
    credit: "Producer and writer: Colin Cartwright",
    stages: wholeTrack("skywave"),
  },
  {
    id: "lantern",
    title: "Light the Lantern",
    credit: "Producer and writer: Colin Cartwright",
    stages: wholeTrack("lantern"),
  },
];

/** The song actually coming out of the speakers. An open picker demos the highlight. */
export function audibleSongId(state: PickerState): string {
  if (state.open && state.pendingId && SONGS.some((song) => song.id === state.pendingId)) return state.pendingId;
  return state.committedId;
}

/**
 * The generated pad and melody bells are the fallback when no song loop is up.
 * They stay silent while a loop, a bridge handoff, or a song load is in progress,
 * so a demo never plays under the previous bed.
 */
export function generatedVoicesAudible(state: {
  loopPlaying: boolean;
  armed: boolean;
  songLoading: boolean;
}): boolean {
  return !state.loopPlaying && !state.armed && !state.songLoading;
}

export function songById(id: string): SongDef {
  return SONGS.find((song) => song.id === id) ?? SONGS[0];
}

/** A saved "default", a blank, or an unknown id is Gleam. Skywave and Lantern stay. */
export function migrateSongId(id: string | null | undefined): string {
  if (id === "skywave" || id === "lantern" || id === "gleam") return id;
  return "gleam";
}

export function initialPicker(): PickerState {
  return { open: false, committedId: "gleam", pendingId: null, evoIndex: 0, baseline: 0 };
}

export function openPicker(state: PickerState): PickerState {
  return { ...state, open: true, pendingId: state.committedId };
}

/** Highlight a catalog song. Unknown ids are ignored. Does not start audio. */
export function previewSong(state: PickerState, id: string): PickerState {
  if (!SONGS.some((song) => song.id === id)) return state;
  return { ...state, pendingId: id };
}

/**
 * Close and keep the pending song.
 * A different song starts at Evo 1 and the baseline snaps to `steadyNow`.
 * The same song keeps its stage and baseline.
 */
export function confirmSong(state: PickerState, steadyNow: number): PickerState {
  const pending = state.pendingId;
  if (pending === null || pending === state.committedId || !SONGS.some((song) => song.id === pending)) {
    return { ...state, open: false, pendingId: null };
  }
  const steady = Number.isFinite(steadyNow) ? steadyNow : state.baseline;
  return {
    open: false,
    committedId: pending,
    pendingId: null,
    evoIndex: 0,
    baseline: steady,
  };
}

/** Close and drop the preview. The committed song stays. */
export function dismissPicker(state: PickerState): PickerState {
  return { ...state, open: false, pendingId: null };
}

/**
 * What the bed should play.
 * The first start does not wait. A climb plays the bridge into the target.
 * A drop waits for the downbeat and does not play a bridge.
 */
export function scheduleStage(playingIndex: number | null, targetIndex: number, stageCount: number): StagePlan {
  const count = Number.isFinite(stageCount) ? Math.floor(stageCount) : 0;
  const last = Math.max(0, count - 1);
  const target = Number.isFinite(targetIndex) ? Math.min(last, Math.max(0, Math.floor(targetIndex))) : 0;
  const playing =
    playingIndex !== null && Number.isInteger(playingIndex) && playingIndex >= 0 && playingIndex <= last
      ? playingIndex
      : null;
  if (playing === null || playing === target) {
    return { index: target, bridgeIndex: null, waitForLoopEnd: false };
  }
  return {
    index: target,
    bridgeIndex: target > playing ? target : null,
    waitForLoopEnd: true,
  };
}

/**
 * Fade used when Gleam arms a stage change.
 * Skywave and Lantern are one looped file, so the bed never arms a join for them.
 */
export function stageJoin(songId: string): { fadeOut: number; fadeIn: number; bridgeOverlap: number } {
  void songId;
  return { fadeOut: 0.28, fadeIn: 0.16, bridgeOverlap: 0.12 };
}

/**
 * What the bed should play for this song.
 * Gleam uses the subject level and ignores the answer count.
 * Skywave and Lantern are one file. Answers cannot move them to another section.
 */
export function songBedPlan(
  songId: string,
  playingIndex: number | null,
  level: number,
  answersSinceSong: number,
  stageCount: number,
): StagePlan {
  if (songId === "gleam") {
    const plan = scheduleEvolution(playingIndex, level);
    return { index: plan.index, bridgeIndex: plan.bridgeIndex, waitForLoopEnd: plan.waitForLoopEnd };
  }
  const count = Number.isFinite(stageCount) ? Math.floor(stageCount) : 0;
  const gained = Number.isFinite(answersSinceSong) ? answersSinceSong : 0;
  const target = evoIndexForMomentum(gained, Math.min(count, 1));
  return scheduleStage(playingIndex, target, count);
}
