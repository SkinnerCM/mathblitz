import { appearAmount } from "./appear";
import { isMuted, primeAudio, sharedContext } from "./chime";
import {
  EVOLUTIONS,
  bridgeFile,
  evolutionAssetUrl,
  evolutionLoopSeconds,
  nextLoopBoundary,
  prefetchEvolutionIndex,
  scheduleEvolution,
  type EvolutionPlan,
} from "./evolutions";
import { melodyNote, noteGapMs, padChord } from "./melody";

let started = false;
let hidden = false;
let awake = false;
let tierLevel = 1;
/** Highest unlocked tier. The bed follows this, not the topic currently on screen. */
let evolutionLevel = 1;
let master: GainNode | null = null;
let melodyBus: GainNode | null = null;
let padGains: GainNode[] = [];
let padOscs: OscillatorNode[] = [];
let padPhrase = -1;
let step = 0;
let lastNoteAt = 0;
let heardAt: number | null = null;
/** Held while the singularity tease has the bed. followFade must not clear heardAt. */
let bedSuspended = false;

let bedGain: GainNode | null = null;
let bedFilter: BiquadFilterNode | null = null;
let loopVoice: Voice | null = null;
let playingIndex: number | null = null;
let cycleStart = 0;
let armed: Armed | null = null;

const buffers = new Map<string, AudioBuffer>();
const failed = new Set<string>();
const inflight = new Set<string>();

interface Voice {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

interface Armed {
  index: number;
  boundary: number;
  land: number;
  previous: Voice;
  bridge: Voice | null;
  upcoming: Voice;
}

const heldTargets = new WeakMap<AudioParam, number>();

function ramp(param: AudioParam, value: number, now: number, seconds = 0.45): void {
  const target = Math.max(0.00001, value);
  const prev = heldTargets.get(param);
  // followFade runs every 120 ms. Safari clicks if cancelScheduledValues cuts a live gain.
  if (prev !== undefined && Math.abs(prev - target) < 0.008) return;
  heldTargets.set(param, target);
  param.setTargetAtTime(target, now, Math.max(0.05, seconds));
}

function rampGain(param: AudioParam, from: number, to: number, when: number, seconds: number): void {
  const start = Math.max(0.0001, from);
  const end = Math.max(0.0001, to);
  param.cancelScheduledValues(when);
  param.setValueAtTime(start, when);
  param.exponentialRampToValueAtTime(end, when + Math.max(0.02, seconds));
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

function bedIsHot(): boolean {
  return loopVoice !== null || armed !== null;
}

function requestBuffer(file: string): void {
  if (buffers.has(file) || failed.has(file) || inflight.has(file)) return;
  const ctx = sharedContext();
  if (!ctx) return;
  inflight.add(file);
  // v=3 drops the cached hot-bass renders. iOS will keep playing a same-URL wav after a normal reload.
  const url = `${evolutionAssetUrl(file)}?v=3`;
  void fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`audio ${res.status}`);
      return res.arrayBuffer();
    })
    .then((bytes) => ctx.decodeAudioData(bytes.slice(0)))
    .then((buffer) => {
      buffers.set(file, buffer);
    })
    .catch(() => {
      failed.add(file);
    })
    .finally(() => {
      inflight.delete(file);
    });
}

function warm(plan: EvolutionPlan): void {
  const track = EVOLUTIONS[plan.index];
  if (track) requestBuffer(track.file);
  const ahead = prefetchEvolutionIndex(plan.index);
  if (ahead !== null) {
    const next = EVOLUTIONS[ahead];
    if (next) requestBuffer(next.file);
    const bridge = bridgeFile(ahead);
    if (bridge) requestBuffer(bridge);
  }
  if (plan.bridgeIndex !== null) {
    const bridge = bridgeFile(plan.bridgeIndex);
    if (bridge) requestBuffer(bridge);
  }
}

function spawn(file: string, when: number, loop: boolean, fadeIn: number): Voice | null {
  const ctx = sharedContext();
  const buffer = buffers.get(file);
  if (!ctx || !buffer || !bedFilter) return null;
  const gain = ctx.createGain();
  gain.gain.value = 0.0001;
  gain.connect(bedFilter);
  rampGain(gain.gain, 0.0001, 1, when, fadeIn);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = loop;
  src.connect(gain);
  src.onended = () => {
    try {
      gain.disconnect();
    } catch {
      /* already disconnected */
    }
  };
  try {
    src.start(when);
  } catch {
    gain.disconnect();
    return null;
  }
  return { src, gain };
}

function releaseVoice(voice: Voice, when: number): void {
  voice.src.onended = () => {
    try {
      voice.gain.disconnect();
    } catch {
      /* already disconnected */
    }
  };
  try {
    voice.src.stop(when);
  } catch {
    /* Already finished or already stopped. onended disconnects the gain. */
  }
}

function killVoice(voice: Voice, when: number): void {
  releaseVoice(voice, when);
}

function disarm(now: number): void {
  if (!armed) return;
  if (loopVoice) rampGain(loopVoice.gain.gain, 1, 1, now, 0.03);
  if (armed.bridge) killVoice(armed.bridge, now);
  killVoice(armed.upcoming, now);
  armed = null;
}

function settleArmed(now: number): void {
  if (!armed) return;
  const releaseAt = Math.max(armed.land, armed.boundary + 0.32);
  if (now < releaseAt) return;
  const previous = armed.previous;
  const bridge = armed.bridge;
  releaseVoice(previous, now + 0.02);
  if (bridge) releaseVoice(bridge, armed.land + 0.28);
  loopVoice = armed.upcoming;
  playingIndex = armed.index;
  cycleStart = armed.land;
  armed = null;
}

function armTransition(plan: EvolutionPlan, now: number): void {
  const ctx = sharedContext();
  const track = EVOLUTIONS[plan.index];
  const previous = loopVoice;
  if (!ctx || !track || !previous || !buffers.has(track.file)) return;

  let bridgeIndex = plan.bridgeIndex;
  let bridgePath: string | null = null;
  if (bridgeIndex !== null) {
    bridgePath = bridgeFile(bridgeIndex);
    if (!bridgePath || !buffers.has(bridgePath)) {
      if (bridgePath && failed.has(bridgePath)) {
        bridgeIndex = null;
        bridgePath = null;
      } else {
        return;
      }
    }
  }

  const loopSeconds = previous.src.buffer?.duration ?? evolutionLoopSeconds();
  let boundary = nextLoopBoundary(cycleStart, now + 0.02, loopSeconds);
  if (boundary - now > 0.22) return;
  if (boundary - now < 0.02) boundary = nextLoopBoundary(cycleStart, boundary + 0.01, loopSeconds);

  const bridgeBuffer = bridgePath ? buffers.get(bridgePath) : undefined;
  const spawnedBridge = bridgePath ? spawn(bridgePath, boundary, false, 0.1) : null;
  const bridge = spawnedBridge && bridgeBuffer ? spawnedBridge : null;
  if (spawnedBridge && !bridge) killVoice(spawnedBridge, now);
  const land = bridge && bridgeBuffer ? boundary + bridgeBuffer.duration - 0.12 : boundary;
  if (bridge) rampGain(bridge.gain.gain, 1, 0.0001, land, 0.22);
  const upcoming = spawn(track.file, land, true, 0.16);
  if (!upcoming) {
    rampGain(previous.gain.gain, 1, 1, now, 0.05);
    if (bridge) killVoice(bridge, now);
    return;
  }
  rampGain(previous.gain.gain, 1, 0.0001, boundary, 0.28);
  armed = { index: plan.index, boundary, land, previous, bridge, upcoming };
}

function serviceBed(): void {
  if (!started || !bedFilter) return;
  const ctx = sharedContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  settleArmed(now);

  const plan = scheduleEvolution(playingIndex, evolutionLevel);
  warm(plan);

  if (playingIndex === null) {
    const track = EVOLUTIONS[plan.index];
    if (!track || !buffers.has(track.file)) return;
    const voice = spawn(track.file, now + 0.05, true, 0.45);
    if (!voice) return;
    loopVoice = voice;
    playingIndex = plan.index;
    cycleStart = now + 0.05;
    return;
  }

  if (armed && armed.index !== plan.index && now + 0.01 < armed.boundary) disarm(now);
  if (armed) return;
  if (!plan.waitForLoopEnd || plan.index === playingIndex) return;
  armTransition(plan, now);
}

/** Build the bed on the first gesture. Later calls only resume a suspended context. */
export function resumeSound(): void {
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
  const ctx = primeAudio();
  if (!ctx) return;
  if (started) return;
  const build = (): void => {
    if (started || ctx.state === "suspended") return;
    buildBed(ctx);
  };
  if (ctx.state === "running") build();
  else void ctx.resume().then(build);
}

/** A phone speaker folds a low drone into a rattle. Desktop keeps the full mix. */
function phoneSpeaker(): boolean {
  return window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches;
}

function connectSpeaker(ctx: AudioContext, from: AudioNode): void {
  if (!phoneSpeaker()) {
    from.connect(ctx.destination);
    return;
  }
  const low = ctx.createBiquadFilter();
  low.type = "highpass";
  low.frequency.value = 180;
  low.Q.value = 0.7;
  const low2 = ctx.createBiquadFilter();
  low2.type = "highpass";
  low2.frequency.value = 180;
  low2.Q.value = 0.7;
  from.connect(low);
  low.connect(low2);
  low2.connect(ctx.destination);
}

/** Oscillators started while the context is still suspended stay silent on iOS. */
function buildBed(ctx: AudioContext): void {
  if (started) return;
  try {
    master = ctx.createGain();
    master.gain.value = 0.00001;
    connectSpeaker(ctx, master);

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

    bedGain = ctx.createGain();
    bedGain.gain.value = 0.00001;
    bedGain.connect(master);
    bedFilter = ctx.createBiquadFilter();
    bedFilter.type = "lowpass";
    bedFilter.frequency.value = 16000;
    bedFilter.Q.value = 0.55;
    bedFilter.connect(bedGain);

    started = true;
    followFade();
    serviceBed();
  } catch {
    started = false;
  }
}

/** Drop the bed to silence without restarting the loop or the appear curve. */
export function setBedSuspended(next: boolean): void {
  bedSuspended = next;
  followFade();
}

/** Creep the bed in on a long curve. Silence still drops quickly. */
function followFade(): void {
  if (!started || !master) return;
  const ctx = sharedContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const audible = awake && !hidden && !isMuted() && !bedSuspended;
  const hot = bedIsHot();
  if (!audible) {
    if (!bedSuspended) heardAt = null;
    const fade = bedSuspended ? 1.05 : 0.6;
    ramp(master.gain, 0.00001, now, fade);
    for (const gain of padGains) ramp(gain.gain, 0.00001, now, fade);
    if (bedGain) ramp(bedGain.gain, 0.00001, now, fade);
    return;
  }
  if (heardAt === null) heardAt = now;
  const amount = appearAmount(now - heardAt);
  const phone = phoneSpeaker();
  ramp(master.gain, (phone ? 0.46 : 0.72) * amount, now, 0.4);
  const padLevel = hot ? 0.00001 : (phone ? 0.01 : 0.016) * amount;
  for (const gain of padGains) ramp(gain.gain, padLevel, now, 0.4);
  if (bedGain) ramp(bedGain.gain, hot ? (phone ? 0.48 : 0.86) : 0.00001, now, 0.45);
}

function pump(): void {
  followFade();
  serviceBed();
  const hot = bedIsHot();
  if (hot) lastNoteAt = 0;
  const audible = started && awake && !hidden && !isMuted() && !bedSuspended && melodyBus !== null && !hot;
  if (!audible) {
    lastNoteAt = 0;
    return;
  }
  const ctx = sharedContext();
  if (!ctx || !melodyBus) return;
  const now = ctx.currentTime;
  const gap = noteGapMs(0.5) / 1000;
  if (lastNoteAt === 0) lastNoteAt = now - gap;
  const horizon = now + 0.12;
  let placed = 0;
  while (lastNoteAt + gap <= horizon && placed < 2) {
    const when = Math.max(now + 0.02, lastNoteAt + gap);
    const note = melodyNote(step, 0.5, tierLevel);
    const dur = Math.min(2.4, gap * 1.35 + 0.55);
    const peak = 0.075;
    bell(ctx, melodyBus, when, note.hz, peak, dur);
    if (note.harmonyHz) bell(ctx, melodyBus, when + 0.04, note.harmonyHz, peak * 0.32, dur * 0.85);
    holdPad(Math.floor(step / 8), now);
    step += 1;
    lastNoteAt = when;
    placed += 1;
  }
}

export function setSound(
  nextEnergy: number,
  nextAwake: boolean,
  level: number,
  nextTempo = 0,
  unlockedLevel = level,
): void {
  void nextEnergy;
  void nextTempo;
  awake = nextAwake;
  tierLevel = level;
  const opened = Number.isFinite(unlockedLevel) ? unlockedLevel : level;
  evolutionLevel = Math.min(14, Math.max(1, opened));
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
