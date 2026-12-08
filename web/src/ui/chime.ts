const MUTE_KEY = "mathblitz.mute";

let muted = readMuted();
let audioCtx: AudioContext | null = null;

function readMuted(): boolean {
  try {
    return globalThis.localStorage?.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  return muted;
}

/** Flip the unlock chime off or on. The choice sticks in this browser. */
export function toggleMute(): boolean {
  muted = !muted;
  try {
    globalThis.localStorage?.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* the in-memory flag still applies for this tab */
  }
  return muted;
}

/** One audio context for the chime and the session bed. */
export function sharedContext(): AudioContext | null {
  return context();
}

function context(): AudioContext | null {
  const Ctx = window.AudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

/**
 * A very soft two-note fifth for a correct answer on an upper tier.
 * Same mute switch as the unlock chime. Failures are ignored.
 */
export function playConfirmTone(): void {
  if (muted) return;
  try {
    const ctx = context();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 783.99];
    for (let i = 0; i < notes.length; i += 1) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = notes[i] ?? 523.25;
      const start = now + i * 0.07;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.04, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.16);
    }
  } catch {
    /* a blocked audio device should not stop the next problem */
  }
}

/**
 * A short rising chime for a first-time tier unlock.
 * Call it from the key handler that scored the answer so the browser allows audio.
 * Failures are ignored. A missing or blocked audio device must not stop the game.
 */
export function playUnlockChime(): void {
  if (muted) return;
  try {
    const ctx = context();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    for (let i = 0; i < notes.length; i += 1) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = notes[i] ?? 523.25;
      const start = now + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    }
  } catch {
    /* a blocked audio device should not stop the unlock */
  }
}
