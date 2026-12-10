const MUTE_KEY = "mathblitz.mute";

let muted = readMuted();
let audioCtx: AudioContext | null = null;
let primed = false;

interface AudioSession {
  type: "auto" | "playback" | "transient" | "transient-solo" | "ambient";
}

function audioConstructor(): typeof AudioContext | undefined {
  if (typeof window.AudioContext === "function") return window.AudioContext;
  const webkit = (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return typeof webkit === "function" ? webkit : undefined;
}

/** iOS plays Web Audio through the ringer switch unless the session is playback. */
function allowPlaybackWhileSilent(): void {
  const session = (navigator as Navigator & { audioSession?: AudioSession }).audioSession;
  if (!session) return;
  try {
    session.type = "playback";
  } catch {
    /* desktop browsers omit the session */
  }
}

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
  const ctx = context();
  if (ctx && primed && ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/**
 * Create and unlock the context inside a tap or key.
 * A one-sample buffer is what older iOS needs before later notes are audible.
 * Calling this from a timer leaves the context suspended.
 */
export function primeAudio(): AudioContext | null {
  allowPlaybackWhileSilent();
  const ctx = context();
  if (!ctx) return null;
  if (!primed) {
    primed = true;
    try {
      const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start();
    } catch {
      primed = false;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function context(): AudioContext | null {
  allowPlaybackWhileSilent();
  const Ctx = audioConstructor();
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

/**
 * A short rising chime for a first-time tier unlock.
 * Call it from the key handler that scored the answer so the browser allows audio.
 * Failures are ignored. A missing or blocked audio device must not stop the game.
 */
export function playUnlockChime(): void {
  if (muted) return;
  try {
    const ctx = primeAudio();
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
