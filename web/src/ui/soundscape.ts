import { appearAmount } from "./appear";
import { isMuted, sharedContext } from "./chime";
import { melodyNote, noteGapMs, padChord } from "./melody";

let started = false;
let hidden = false;
let energy = 0;
let tempo = 0;
let awake = false;
let tierLevel = 1;
let master: GainNode | null = null;
let melodyBus: GainNode | null = null;
let padGains: GainNode[] = [];
let padOscs: OscillatorNode[] = [];
let padPhrase = -1;
let step = 0;
let lastNoteAt = 0;
let heardAt: number | null = null;

function ramp(param: AudioParam, value: number, now: number, seconds = 0.45): void {
  const from = Number.isFinite(param.value) ? Math.max(0.00001, param.value) : 0.00001;
  param.cancelScheduledValues(now);
  param.setValueAtTime(from, now);
  param.setTargetAtTime(Math.max(0.00001, value), now, seconds);
}

function bell(ctx: AudioContext, into: AudioNode, when: number, hz: number, peak: number, dur: number): void {
  const gain = ctx.createGain();
  gain.connect(into);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + 0.045);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

  const fundamental = ctx.createOscillator();
  fundamental.type = "sine";
  fundamental.frequency.value = hz;
  fundamental.connect(gain);

  const overtone = ctx.createOscillator();
  const overGain = ctx.createGain();
  overtone.type = "sine";
  overtone.frequency.value = hz * 2;
  overGain.gain.value = 0.18;
  overtone.connect(overGain);
  overGain.connect(gain);

  fundamental.start(when);
  overtone.start(when);
  fundamental.stop(when + dur + 0.06);
  overtone.stop(when + dur + 0.06);
}

function holdPad(phrase: number, now: number): void {
  if (phrase === padPhrase || padOscs.length === 0) return;
  padPhrase = phrase;
  const chord = padChord(phrase);
  chord.forEach((hz, index) => {
    padOscs[index]?.frequency.setTargetAtTime(hz, now, 0.9);
  });
}

/** Build the bed on the first gesture. Later calls only resume a suspended context. */
export function resumeSound(): void {
  const ctx = sharedContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  if (started) return;
  try {
    master = ctx.createGain();
    master.gain.value = 0.00001;
    master.connect(ctx.destination);

    melodyBus = ctx.createGain();
    melodyBus.gain.value = 1;
    melodyBus.connect(master);

    const echo = ctx.createDelay(1);
    echo.delayTime.value = 0.34;
    const echoGain = ctx.createGain();
    echoGain.gain.value = 0.22;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = "lowpass";
    echoFilter.frequency.value = 2200;
    melodyBus.connect(echo);
    echo.connect(echoFilter);
    echoFilter.connect(echoGain);
    echoGain.connect(echo);
    echoGain.connect(master);

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.value = 1400;
    padFilter.Q.value = 0.4;
    padFilter.connect(master);

    padChord(0).forEach((hz, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = hz;
      osc.detune.value = index === 1 ? 7 : index === 2 ? -6 : 0;
      gain.gain.value = 0.012;
      osc.connect(gain);
      gain.connect(padFilter);
      osc.start();
      padOscs.push(osc);
      padGains.push(gain);
    });

    started = true;
    followFade();
  } catch {
    started = false;
  }
}

/** Creep the bed in on a long curve. Silence still drops quickly. */
function followFade(): void {
  if (!started || !master) return;
  const ctx = sharedContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const audible = awake && !hidden && !isMuted();
  if (!audible) {
    heardAt = null;
    ramp(master.gain, 0.00001, now, 0.6);
    for (const gain of padGains) ramp(gain.gain, 0.00001, now, 0.6);
    return;
  }
  if (heardAt === null) heardAt = now;
  const amount = appearAmount(now - heardAt);
  const settled = 0.55 + energy * 0.35;
  ramp(master.gain, settled * amount, now, 0.4);
  const padLevel = (0.01 + tempo * 0.012) * amount;
  for (const gain of padGains) ramp(gain.gain, padLevel, now, 0.4);
}

function pump(): void {
  followFade();
  const audible = started && awake && !hidden && !isMuted() && melodyBus !== null;
  if (!audible) {
    lastNoteAt = 0;
    return;
  }
  const ctx = sharedContext();
  if (!ctx || !melodyBus) return;
  const now = ctx.currentTime;
  const gap = noteGapMs(tempo) / 1000;
  if (lastNoteAt === 0) lastNoteAt = now - gap;
  const horizon = now + 0.12;
  let placed = 0;
  while (lastNoteAt + gap <= horizon && placed < 2) {
    const when = Math.max(now + 0.02, lastNoteAt + gap);
    const note = melodyNote(step, tempo, tierLevel);
    const dur = Math.min(2.4, gap * 1.35 + 0.55);
    const peak = 0.055 + tempo * 0.04;
    bell(ctx, melodyBus, when, note.hz, peak, dur);
    if (note.harmonyHz) bell(ctx, melodyBus, when + 0.04, note.harmonyHz, peak * 0.32, dur * 0.85);
    holdPad(Math.floor(step / 8), now);
    step += 1;
    lastNoteAt = when;
    placed += 1;
  }
}

export function setSound(nextEnergy: number, nextAwake: boolean, level: number, nextTempo = 0): void {
  energy = Math.min(1, Math.max(0, nextEnergy));
  tempo = Math.min(1, Math.max(0, nextTempo));
  awake = nextAwake;
  tierLevel = level;
  followFade();
  pump();
}

export function setSoundMuted(): void {
  followFade();
}

function watchVisibility(): void {
  document.addEventListener("visibilitychange", () => {
    hidden = document.hidden;
    followFade();
  });
}

watchVisibility();
window.setInterval(pump, 120);
