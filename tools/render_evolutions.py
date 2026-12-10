"""Render the Math Blitz evolution beds.

One D-dorian piece in five looping sections, plus a two-bar bridge into each
section after the first. Loops are 8 bars at 80 BPM (24 s), mono, 22050 Hz,
16-bit. Each loop is rendered for two cycles and the second cycle is kept so
delay tails wrap the seam.

Timing matches web/src/ui/evolutions.ts.
"""

from __future__ import annotations

import math
import wave
from pathlib import Path

import numpy as np

SR = 22050
BPM = 80
BEAT = 60.0 / BPM
LOOP_BARS = 8
LOOP_S = LOOP_BARS * 4 * BEAT
BRIDGE_S = 2 * 4 * BEAT
LOOP_N = int(round(LOOP_S * SR))
BRIDGE_N = int(round(BRIDGE_S * SR))

OUT = Path(__file__).resolve().parents[1] / "web" / "public" / "audio" / "evolutions"

# Equal-tempered pitches. Drones snap onto the 24 s loop so the seam has no click.
P = {
    "C2": 65.406, "D2": 73.416, "E2": 82.407, "F2": 87.307, "F#2": 92.499, "G2": 97.999, "A2": 110.0, "B2": 123.471,
    "C3": 130.813, "D3": 146.832, "E3": 164.814, "F3": 174.614, "F#3": 184.997, "G3": 195.998, "A3": 220.0, "B3": 246.942,
    "C4": 261.626, "D4": 293.665, "E4": 329.628, "F4": 349.228, "G4": 391.995,
    "A4": 440.0, "B4": 493.883, "C5": 523.251, "D5": 587.330, "E5": 659.255,
    "F5": 698.456, "F#4": 369.994, "F#5": 739.989, "G5": 783.991, "A5": 880.0,
}


def snap(hz: float, seconds: float = LOOP_S) -> float:
    return max(1.0 / seconds, round(hz * seconds) / seconds)


def add_tone(buf: np.ndarray, start: float, dur: float, hz: float, amp: float, decay: float) -> None:
    if dur <= 0 or amp == 0:
        return
    i0 = int(round(start * SR))
    n = int(round(dur * SR))
    if n <= 0:
        return
    i0 = max(0, i0)
    if i0 >= len(buf):
        return
    n = min(n, len(buf) - i0)
    t = np.arange(n, dtype=np.float64) / SR
    attack = min(n, int(0.012 * SR))
    env = np.exp(-t / max(0.05, dur * decay))
    if attack > 1:
        env[:attack] *= np.linspace(0.0, 1.0, attack)
    tone = np.sin(2 * math.pi * hz * t)
    tone += 0.16 * np.sin(2 * math.pi * hz * 2 * t)
    tone += 0.22 * np.sin(2 * math.pi * snap(hz * 1.004) * t)
    buf[i0 : i0 + n] += amp * env * tone


def add_pad(buf: np.ndarray, start: float, end: float, freqs: list[float], amp: float) -> None:
    i0 = max(0, int(round(start * SR)))
    i1 = min(len(buf), int(round(end * SR)))
    n = i1 - i0
    if n <= 8:
        return
    t = np.arange(n, dtype=np.float64) / SR
    attack = min(n // 3, int(0.85 * SR))
    release = min(n // 3, int(1.05 * SR))
    env = np.ones(n, dtype=np.float64)
    if attack > 1:
        env[:attack] = np.linspace(0.0, 1.0, attack)
    if release > 1:
        env[-release:] *= np.linspace(1.0, 0.0, release)
    sig = np.zeros(n, dtype=np.float64)
    for k, hz in enumerate(freqs):
        weight = 1.0 / (1.0 + 0.35 * k)
        locked = snap(hz)
        sig += weight * np.sin(2 * math.pi * locked * t)
        sig += weight * 0.2 * np.sin(2 * math.pi * snap(locked * 1.003) * t)
    sig *= amp / max(1.0, np.max(np.abs(sig)))
    buf[i0:i1] += env * sig


def add_drone(buf: np.ndarray, hz: float, amp: float) -> None:
    t = np.arange(len(buf), dtype=np.float64) / SR
    locked = snap(hz)
    buf += amp * np.sin(2 * math.pi * locked * t)
    buf += amp * 0.28 * np.sin(2 * math.pi * snap(locked * 2) * t)


def add_blip(buf: np.ndarray, start: float, amp: float, rng: np.random.Generator) -> None:
    n = int(0.045 * SR)
    i0 = int(round(start * SR))
    if i0 < 0 or i0 + n > len(buf) or n <= 0:
        return
    t = np.arange(n, dtype=np.float64) / SR
    env = np.exp(-t / 0.012)
    env[: min(8, n)] *= np.linspace(0.0, 1.0, min(8, n))
    body = np.sin(2 * math.pi * snap(P["D2"]) * t)
    noise = rng.standard_normal(n) * 0.35
    buf[i0 : i0 + n] += amp * env * (body + noise)


def add_hat(buf: np.ndarray, start: float, amp: float, rng: np.random.Generator) -> None:
    n = int(0.028 * SR)
    i0 = int(round(start * SR))
    if i0 < 0 or i0 + n > len(buf) or n <= 0:
        return
    noise = rng.standard_normal(n)
    # Cheap high emphasis: difference from a short moving average.
    kernel = np.ones(5) / 5
    smooth = np.convolve(noise, kernel, mode="same")
    hat = noise - smooth
    env = np.linspace(1.0, 0.0, n) ** 2
    buf[i0 : i0 + n] += amp * env * hat


def add_swell(buf: np.ndarray, center: float, amp: float, rng: np.random.Generator) -> None:
    n = int(0.7 * SR)
    i1 = int(round(center * SR))
    i0 = i1 - n
    if i0 < 0 or i1 > len(buf):
        return
    env = np.linspace(0.0, 1.0, n) ** 2
    noise = rng.standard_normal(n)
    buf[i0:i1] += amp * env * noise


Note = tuple[float, float, float, float]


def notes(rows: list[tuple[float, float, str, float]]) -> list[Note]:
    return [(beat * BEAT, dur * BEAT, P[name], amp) for beat, dur, name, amp in rows]


# Shared 8-bar harmony: Dm9, Em7, G9, Dm11. Two bars each.
CHORDS: list[tuple[float, float, list[str]]] = [
    (0.0, 6.0, ["D2", "A2", "D3", "F3", "A3", "C4", "E4"]),
    (6.0, 12.0, ["E2", "B2", "E3", "G3", "B3", "D4"]),
    (12.0, 18.0, ["G2", "D3", "G3", "B3", "D4", "F4", "A4"]),
    (18.0, 24.0, ["D2", "A2", "D3", "F3", "A3", "C4", "G4"]),
]

ARP: list[tuple[float, float, list[str]]] = [
    (0.0, 8.0, ["D4", "F4", "A4", "C5"]),
    (8.0, 16.0, ["E4", "G4", "B4", "D5"]),
    (16.0, 24.0, ["G4", "B4", "D5", "F5"]),
    (24.0, 32.0, ["D4", "F4", "A4", "C5"]),
]

DRIFT = notes([
    (0.0, 2.0, "D4", 0.16), (2.5, 1.5, "F4", 0.14), (5.0, 2.5, "A4", 0.15),
    (8.0, 2.0, "G4", 0.13), (11.0, 2.0, "E4", 0.14), (14.0, 1.5, "D4", 0.12),
    (16.0, 2.0, "B4", 0.15), (18.5, 1.5, "A4", 0.13), (20.5, 2.0, "G4", 0.14), (23.0, 1.0, "F4", 0.11),
    (24.0, 2.0, "E4", 0.14), (27.0, 2.0, "C4", 0.12), (30.0, 2.0, "D4", 0.15),
])

WAKE = notes([
    (0.0, 1.0, "D4", 0.15), (1.5, 1.0, "F4", 0.14), (3.0, 1.5, "A4", 0.16), (5.0, 1.0, "C5", 0.14), (6.5, 1.5, "A4", 0.13),
    (8.0, 1.0, "G4", 0.14), (9.5, 1.0, "B4", 0.15), (11.0, 1.5, "D5", 0.16), (13.0, 1.0, "B4", 0.13), (14.5, 1.5, "G4", 0.13),
    (16.0, 1.0, "A4", 0.15), (17.5, 1.0, "B4", 0.14), (19.0, 1.5, "D5", 0.16), (21.0, 1.0, "A4", 0.13), (22.5, 1.5, "G4", 0.13),
    (24.0, 1.0, "F4", 0.14), (25.5, 1.0, "A4", 0.15), (27.0, 1.5, "C5", 0.15), (29.0, 1.0, "E4", 0.12), (30.5, 1.5, "D4", 0.15),
])

CURRENT = notes([
    (0.5, 1.0, "A4", 0.15), (2.0, 0.75, "F4", 0.13), (3.5, 1.5, "E4", 0.14), (5.5, 1.0, "D4", 0.12), (7.0, 1.0, "A4", 0.14),
    (8.5, 1.0, "B4", 0.15), (10.0, 0.75, "G4", 0.13), (11.5, 1.5, "D5", 0.16), (13.5, 1.0, "B4", 0.13), (15.0, 1.0, "G4", 0.12),
    (16.5, 1.0, "D5", 0.16), (18.0, 0.75, "B4", 0.13), (19.5, 1.5, "A4", 0.14), (21.5, 1.0, "G4", 0.13), (23.0, 1.0, "F4", 0.12),
    (24.5, 1.0, "A4", 0.14), (26.0, 0.75, "G4", 0.12), (27.5, 1.5, "E4", 0.14), (29.5, 1.0, "C4", 0.12), (31.0, 1.0, "D4", 0.15),
])

COUNTER = notes([
    (0.0, 4.0, "D3", 0.07), (4.0, 4.0, "F3", 0.06), (8.0, 4.0, "E3", 0.07), (12.0, 4.0, "G3", 0.06),
    (16.0, 4.0, "G3", 0.07), (20.0, 4.0, "B3", 0.06), (24.0, 4.0, "D3", 0.07), (28.0, 4.0, "A3", 0.06),
])

DEPTH = notes([
    (0.0, 1.0, "G4", 0.14), (1.2, 1.5, "F4", 0.15), (3.0, 1.5, "A4", 0.14), (5.0, 1.2, "C5", 0.15), (6.5, 1.5, "E4", 0.12),
    (8.0, 1.0, "A4", 0.14), (9.2, 1.5, "G4", 0.15), (11.0, 1.5, "B4", 0.14), (13.0, 1.0, "D5", 0.16), (14.5, 1.5, "B4", 0.13),
    (16.0, 3.0, "D5", 0.15), (20.0, 3.0, "A4", 0.13),
    (24.0, 1.0, "G4", 0.14), (25.2, 1.5, "F4", 0.15), (27.0, 1.5, "A4", 0.14), (29.0, 1.0, "C5", 0.14), (30.5, 1.5, "D4", 0.16),
])

HORIZON = notes([
    (0.0, 0.75, "D4", 0.14), (1.0, 0.75, "F4", 0.14), (2.0, 0.75, "A4", 0.15), (3.0, 1.0, "C5", 0.15),
    (4.5, 1.0, "E5", 0.14), (6.0, 1.5, "D5", 0.15),
    (8.0, 0.75, "E4", 0.13), (9.0, 0.75, "G4", 0.14), (10.0, 0.75, "B4", 0.15), (11.0, 1.0, "D5", 0.15),
    (12.5, 1.0, "E5", 0.14), (14.0, 1.5, "D5", 0.15),
    (16.0, 0.75, "G4", 0.14), (17.0, 0.75, "B4", 0.15), (18.0, 0.75, "D5", 0.15), (19.0, 1.0, "F5", 0.14),
    (20.5, 1.0, "A5", 0.12), (22.0, 1.5, "G5", 0.13),
    (24.0, 0.75, "A4", 0.14), (25.0, 0.75, "C5", 0.14), (26.0, 0.75, "E5", 0.14), (27.5, 1.0, "G5", 0.13),
    (29.0, 1.0, "E5", 0.13), (30.5, 1.5, "D5", 0.16),
])


def place_notes(buf: np.ndarray, rows: list[Note], origin: float, decay: float) -> None:
    for start, dur, hz, amp in rows:
        add_tone(buf, origin + start, dur, hz, amp, decay)


def place_pads(buf: np.ndarray, origin: float, amp: float) -> None:
    for start, end, names in CHORDS:
        add_pad(buf, origin + start, origin + end, [P[name] for name in names], amp)


def place_arp(buf: np.ndarray, origin: float, amp: float, skip: tuple[float, float] | None) -> None:
    step = BEAT / 2
    for begin, end, names in ARP:
        beat = begin
        k = 0
        while beat < end - 0.01:
            if skip and skip[0] <= beat < skip[1]:
                beat += step
                k += 1
                continue
            name = names[k % len(names)]
            add_tone(buf, origin + beat * BEAT, step * 0.92, P[name], amp, 0.55)
            beat += step
            k += 1


def place_pulse(buf: np.ndarray, origin: float, amp: float, rng: np.random.Generator, skip: tuple[float, float] | None) -> None:
    beat = 0.5
    while beat < 32:
        if not (skip and skip[0] <= beat < skip[1]):
            add_blip(buf, origin + beat * BEAT, amp, rng)
        beat += 1.0


def place_hats(buf: np.ndarray, origin: float, amp: float, rng: np.random.Generator, skip: tuple[float, float] | None) -> None:
    beat = 0.0
    while beat < 32 - 0.01:
        if not (skip and skip[0] <= beat < skip[1]):
            add_hat(buf, origin + beat * BEAT, amp, rng)
        beat += 0.25


def cutoff_curve(n: int, open_hz: float, closed_hz: float = 620.0) -> np.ndarray:
    """Dark, then open through the G section, then close into the next downbeat."""
    t = np.arange(n, dtype=np.float64) / SR
    phase = (t % LOOP_S) / LOOP_S
    # Two smooth lobes: lift into bar 5, settle by the seam.
    lift = 0.5 - 0.5 * np.cos(2 * math.pi * np.clip((phase - 0.18) / 0.55, 0, 1))
    close = np.clip((phase - 0.78) / 0.22, 0, 1)
    amount = lift * (1 - close)
    return closed_hz + (open_hz - closed_hz) * amount


def highpass(x: np.ndarray, cutoff: float) -> np.ndarray:
    """One-pole highpass. A phone speaker and earbuds distort a hot C2 into a click; a desktop woofer does not."""
    r = math.exp(-2.0 * math.pi * min(cutoff, SR * 0.45) / SR)
    try:
        from scipy.signal import lfilter
    except ImportError:
        lfilter = None
    if lfilter is not None:
        out, _ = lfilter([r, -r], [1.0, -r], x, zi=np.zeros(1))
        return np.asarray(out, dtype=np.float64)
    y = np.empty_like(x)
    prev_x = 0.0
    prev_y = 0.0
    for i, sample in enumerate(x):
        value = float(sample)
        prev_y = r * (prev_y + value - prev_x)
        prev_x = value
        y[i] = prev_y
    return y


def lowpass(x: np.ndarray, cutoff: np.ndarray) -> np.ndarray:
    try:
        from scipy.signal import lfilter
    except ImportError:
        lfilter = None
    y = np.empty_like(x)
    state = np.zeros(1, dtype=np.float64)
    block = 2048
    for i in range(0, len(x), block):
        j = min(len(x), i + block)
        fc = float(min(cutoff[i], SR * 0.45))
        r = math.exp(-2.0 * math.pi * fc / SR)
        seg = x[i:j]
        if lfilter is not None:
            out, state = lfilter([1.0 - r], [1.0, -r], seg, zi=state)
            y[i:j] = out
        else:
            acc = float(state[0])
            a = 1.0 - r
            out = np.empty_like(seg)
            for k in range(len(seg)):
                acc = a * float(seg[k]) + r * acc
                out[k] = acc
            state[0] = acc
            y[i:j] = out
    return y


def space(x: np.ndarray) -> np.ndarray:
    """A few long repeats. The short 29–71 ms copies clustered every attack into a crackle on a phone speaker."""
    y = x.copy()
    delay = int(round(0.5625 * SR))
    for k, amp in enumerate((0.30, 0.18, 0.10, 0.06)):
        shift = delay * (k + 1)
        if shift < len(y):
            y[shift:] += amp * x[:-shift]
    return y


def finish(take: np.ndarray, fade: bool) -> np.ndarray:
    peak = float(np.max(np.abs(take))) if take.size else 0.0
    if peak > 0.42:
        take = take * (0.42 / peak)
    elif peak < 0.08 and peak > 0:
        take = take * (0.16 / peak)
    take = np.tanh(take * 1.15)
    if not fade and take.size > 64:
        # Spread the loop join across 12 ms so the seam is a slope, not a click.
        n = int(0.012 * SR)
        delta = float(take[0] - take[-1])
        take[-n:] += delta * np.linspace(0.0, 1.0, n)
    if fade:
        inn = int(0.012 * SR)
        out = int(0.08 * SR)
        if inn > 1:
            take[:inn] *= np.linspace(0.0, 1.0, inn)
        if out > 1:
            take[-out:] *= np.linspace(1.0, 0.0, out)
    return take


def write_wav(path: Path, audio: np.ndarray) -> None:
    pcm = np.clip(audio, -1.0, 1.0)
    ints = (pcm * 32767.0).astype(np.int16)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        handle.writeframes(ints.tobytes())


def seam_jump(take: np.ndarray) -> float:
    if take.size < 2:
        return 0.0
    return float(abs(take[0] - take[-1]))


def render_loop(name: str, melody: list[Note], open_hz: float, arp: bool, pulse: bool, hats: bool, counter: bool, breakdown: bool) -> np.ndarray:
    """Build one dry cycle, tile it, then keep the second pass so delays wrap."""
    rng = np.random.default_rng(1073)
    body = np.zeros(LOOP_N, dtype=np.float64)
    lead = np.zeros(LOOP_N, dtype=np.float64)
    add_drone(body, P["D2"], 0.055)
    skip = (16.0, 24.0) if breakdown else None
    place_pads(body, 0.0, 0.11)
    add_swell(body, 12.0, 0.02 if name == "drift" else 0.045, rng)
    place_notes(lead, melody, 0.0, 0.42)
    if counter:
        place_notes(lead, COUNTER, 0.0, 0.5)
    if arp:
        place_arp(body, 0.0, 0.045, skip)
    if pulse:
        place_pulse(body, 0.0, 0.04, rng, skip)
    if hats:
        place_hats(lead, 0.0, 0.018, rng, skip)
    curve = np.tile(cutoff_curve(LOOP_N, open_hz), 2)
    mixed = lowpass(np.tile(body, 2), curve) + np.tile(lead, 2)
    wet = space(mixed)
    return finish(wet[LOOP_N : LOOP_N * 2], fade=False)


def render_bridge(index: int) -> np.ndarray:
    rng = np.random.default_rng(2000 + index)
    extra = int(SR)
    n = BRIDGE_N + extra
    body = np.zeros(n, dtype=np.float64)
    lead = np.zeros(n, dtype=np.float64)
    t = np.arange(n, dtype=np.float64) / SR
    body += 0.07 * np.sin(2 * math.pi * P["D2"] * t) * np.linspace(0.3, 1.0, n)
    body += 0.04 * np.sin(2 * math.pi * P["A2"] * t) * np.linspace(0.2, 0.9, n)
    rises = [
        [(0.0, 0.9, "D4", 0.14), (1.0, 0.9, "E4", 0.14), (2.0, 0.9, "F4", 0.15), (3.2, 1.0, "G4", 0.15), (4.4, 1.2, "A4", 0.14)],
        [(0.0, 0.7, "D4", 0.13), (0.9, 0.7, "F4", 0.14), (1.8, 0.7, "A4", 0.15), (2.8, 0.8, "C5", 0.14), (3.8, 0.8, "D5", 0.13), (4.8, 1.0, "E5", 0.11)],
        [(0.2, 1.0, "A4", 0.14), (1.4, 1.0, "C5", 0.15), (2.6, 0.8, "B4", 0.13), (3.6, 0.9, "D5", 0.15), (4.6, 1.1, "E5", 0.12)],
        [(0.0, 0.6, "D4", 0.13), (0.7, 0.6, "F4", 0.14), (1.4, 0.6, "A4", 0.15), (2.2, 0.7, "C5", 0.15), (3.0, 0.7, "E5", 0.13), (3.8, 0.7, "G5", 0.11), (4.6, 1.0, "A5", 0.09)],
    ]
    for beat_start, dur, name, amp in rises[index - 1]:
        add_tone(lead, beat_start, dur, P[name], amp, 0.4)
    if index >= 2:
        step = BEAT / 2
        names = ["D4", "F4", "A4", "C5"]
        beat = 0.0
        k = 0
        while beat < BRIDGE_S - 0.2:
            add_tone(body, beat, step * 0.9, P[names[k % 4]], 0.03 + 0.008 * index, 0.5)
            beat += step
            k += 1
    if index >= 3:
        place_at = 0.5
        while place_at < BRIDGE_S - 0.3:
            add_blip(body, place_at, 0.03, rng)
            place_at += 0.75
    sweep = np.linspace(520.0, 2800.0 + 500.0 * index, n)
    mixed = lowpass(body, sweep) + lead
    wet = space(mixed)[:BRIDGE_N]
    return finish(wet, fade=True)


C_IONIAN = {"C", "D", "E", "F", "G", "A", "B"}
G_IONIAN = {"G", "A", "B", "C", "D", "E", "F#"}
MAJOR_OUT = OUT / "major"
ChordBeats = list[tuple[float, float, list[str]]]


def pitch_class(name: str) -> str:
    return name.rstrip("0123456789")


def assert_in_key(names: list[str], allowed: set[str], label: str) -> None:
    bad = [name for name in names if pitch_class(name) not in allowed or name not in P]
    if bad:
        raise SystemExit(f"{label} left the key or is unknown: {bad}")
    for name in names:
        hz = P[name]
        locked = snap(hz)
        cents = abs(1200.0 * math.log2(locked / hz))
        if cents > 20:
            raise SystemExit(f"{label} {name} snap moved {cents:.1f} cents")


def collect_names(melody: list[Note], chords: ChordBeats) -> list[str]:
    """Melody rows are already converted to Hz, so callers pass raw name rows separately."""
    names: list[str] = []
    for _start, _end, chord in chords:
        names.extend(chord)
    return names


def place_drive(
    buf: np.ndarray,
    origin: float,
    chords: ChordBeats,
    amp: float,
    allowed: set[str],
    sixteenths: bool,
) -> None:
    """8th-note gated pluck. Quarters are accented. 16ths join from bar 5 when asked."""
    beat = 0.0
    k = 0
    while beat < 31.76:
        chord = next((names for start, end, names in chords if start <= beat < end), None)
        on_quarter = abs(beat - round(beat)) < 1e-6
        on_eighth = abs(beat * 2 - round(beat * 2)) < 1e-6
        if chord is None or (not on_eighth and not (sixteenths and beat >= 16)):
            beat += 0.25
            continue
        name = chord[k % len(chord)]
        assert_in_key([name], allowed, "pulse")
        if on_quarter:
            level = amp
        elif on_eighth:
            level = amp * 0.48
        else:
            level = amp * 0.22
        add_tone(buf, origin + beat * BEAT, 0.07 if on_eighth else 0.045, P[name], level, 0.28)
        if on_eighth and not on_quarter:
            tick = f"{pitch_class(name)}5" if name.endswith("4") else None
            if tick in P:
                assert_in_key([tick], allowed, "tick")
                add_tone(buf, origin + beat * BEAT, 0.035, P[tick], level * 0.28, 0.22)
        k += 1
        beat += 0.25


def render_major_loop(
    melody_rows: list[tuple[float, float, str, float]],
    chords: ChordBeats,
    pulse: ChordBeats,
    allowed: set[str],
    drone: str,
    open_hz: float,
    drive: float,
    sixteenths: bool,
) -> np.ndarray:
    names = [row[2] for row in melody_rows] + collect_names([], chords) + collect_names([], pulse) + [drone]
    assert_in_key(names, allowed, "loop")
    melody = notes(melody_rows)
    body = np.zeros(LOOP_N, dtype=np.float64)
    lead = np.zeros(LOOP_N, dtype=np.float64)
    add_drone(body, P[drone], 0.05)
    for start, end, chord in chords:
        add_pad(body, start * BEAT, end * BEAT, [P[name] for name in chord], 0.1)
    place_notes(lead, melody, 0.0, 0.4)
    # The eighth-note pulse and its octave tick are what a phone speaker turns into crackle.
    del drive, pulse, allowed, sixteenths
    # Two poles around 110 Hz. C2 (65 Hz) is what small drivers clip; the chord tones above it stay.
    body = highpass(highpass(np.tile(body, 2), 110.0), 110.0)
    curve = np.tile(cutoff_curve(LOOP_N, open_hz, closed_hz=900.0), 2)
    mixed = lowpass(body, curve) + np.tile(lead, 2)
    wet = space(mixed)
    return finish(wet[LOOP_N : LOOP_N * 2], fade=False)


def render_major_bridge(rows: list[tuple[float, float, str, float]], pulse: list[str], drone: str, allowed: set[str], drive: float) -> np.ndarray:
    assert_in_key([row[2] for row in rows] + pulse + [drone], allowed, "bridge")
    extra = int(SR)
    n = BRIDGE_N + extra
    body = np.zeros(n, dtype=np.float64)
    lead = np.zeros(n, dtype=np.float64)
    t = np.arange(n, dtype=np.float64) / SR
    body += 0.06 * np.sin(2 * math.pi * snap(P[drone], BRIDGE_S) * t) * np.linspace(0.35, 1.0, n)
    for start, dur, name, amp in rows:
        add_tone(lead, start, dur, P[name], amp, 0.38)
    # The half-beat plucks were the same crackle, one step shorter.
    del pulse, drive
    body = highpass(highpass(body, 110.0), 110.0)
    sweep = np.linspace(700.0, 4200.0, n)
    mixed = lowpass(body, sweep) + lead
    return finish(space(mixed)[:BRIDGE_N], fade=True)


def write_checked(path: Path, audio: np.ndarray, expected: int) -> None:
    write_wav(path, audio)
    jump = seam_jump(audio)
    peak = float(np.max(np.abs(audio)))
    print(f"{path.name}: frames={audio.size} peak={peak:.3f} seam={jump:.5f} bytes={path.stat().st_size}")
    if audio.size != expected:
        raise SystemExit(f"{path.name} length {audio.size} != {expected}")
    if expected == LOOP_N and jump > 0.05:
        raise SystemExit(f"{path.name} seam jump {jump:.4f} is too large")


def render_major() -> None:
    """Bright Ionian beds. C major first, then G major. No Dorian pitches."""
    c_maj9 = ["C2", "E3", "G3", "B3", "D4"]
    f_maj9 = ["F2", "A2", "C3", "E3", "G3"]
    g9 = ["G2", "B2", "D3", "F3", "A3"]
    g69 = ["G2", "B2", "D3", "E3", "A3"]
    g_maj9 = ["G2", "B2", "D3", "F#3", "A3"]
    c_maj9_g = ["C3", "E3", "G3", "B3", "D4"]
    d9 = ["D3", "F#3", "A3", "C4", "E4"]
    d69 = ["D3", "F#3", "A3", "B3", "E4"]
    loops = [
        ("gleam", C_IONIAN, "C2", 2200, 0.07, False, [
            (0, 2.0, "E4", 0.16), (2.5, 1.5, "G4", 0.15), (4.5, 2.0, "C5", 0.17),
            (8, 1.5, "A4", 0.14), (10, 1.5, "F4", 0.13), (12.5, 2.0, "C5", 0.15),
            (16, 2.0, "G4", 0.16), (18.5, 1.5, "E4", 0.14), (21, 2.0, "D5", 0.15),
            (24, 1.5, "B4", 0.15), (26, 1.5, "A4", 0.14), (28, 1.5, "G4", 0.14), (30.5, 1.5, "E4", 0.15),
        ], [(0, 8, c_maj9), (8, 16, f_maj9), (16, 24, c_maj9), (24, 32, g9)],
           [(0, 8, ["C4", "E4", "G4", "B4"]), (8, 16, ["F4", "A4", "C5", "E5"]), (16, 24, ["C4", "E4", "G4", "B4"]), (24, 32, ["G4", "B4", "D5", "F5"])]),
        ("lift", C_IONIAN, "C2", 2800, 0.08, False, [
            (0, 1.0, "C5", 0.16), (1.5, 1.0, "E5", 0.15), (3, 1.5, "G4", 0.14), (5, 1.0, "A4", 0.14), (6.5, 1.5, "G4", 0.13),
            (8, 1.0, "B4", 0.16), (9.5, 1.0, "D5", 0.15), (11, 1.5, "G5", 0.14), (13, 1.0, "E5", 0.13), (14.5, 1.5, "D5", 0.13),
            (16, 1.0, "A4", 0.15), (17.5, 1.0, "C5", 0.15), (19, 1.5, "F5", 0.14), (21, 1.0, "E5", 0.13), (22.5, 1.5, "C5", 0.14),
            (24, 1.0, "G4", 0.15), (26, 1.5, "E5", 0.15), (28, 1.5, "D5", 0.14), (30, 2.0, "C5", 0.16),
        ], [(0, 8, c_maj9), (8, 16, g69), (16, 24, f_maj9), (24, 32, c_maj9)],
           [(0, 8, ["C4", "E4", "G4"]), (8, 16, ["G4", "B4", "D5", "E5"]), (16, 24, ["F4", "A4", "C5"]), (24, 32, ["C4", "E4", "G4", "D5"])]),
        ("spire", C_IONIAN, "C2", 3400, 0.09, True, [
            (0, 1.5, "F4", 0.14), (2, 1.0, "A4", 0.15), (3.5, 1.5, "C5", 0.16), (5.5, 1.5, "E5", 0.14),
            (8, 1.0, "E4", 0.14), (9.5, 1.0, "G4", 0.15), (11, 1.5, "C5", 0.16), (13, 1.0, "B4", 0.13), (14.5, 1.5, "G4", 0.13),
            (16, 1.0, "D5", 0.16), (17.5, 1.0, "B4", 0.14), (19, 1.5, "G5", 0.15), (21, 1.0, "F5", 0.13), (23, 1.0, "D5", 0.13),
            (24.5, 1.0, "E5", 0.15), (26, 1.0, "C5", 0.14), (28, 1.5, "G4", 0.14), (30.5, 1.5, "C5", 0.16),
        ], [(0, 8, f_maj9), (8, 16, c_maj9), (16, 24, g9), (24, 32, c_maj9)],
           [(0, 8, ["F4", "A4", "C5", "G4"]), (8, 16, ["C4", "E4", "G4", "B4"]), (16, 24, ["G4", "B4", "D5", "F5"]), (24, 32, ["C5", "E5", "G4", "D5"])]),
        ("glow", G_IONIAN, "G2", 2600, 0.08, False, [
            (0, 2.0, "B4", 0.16), (2.5, 1.5, "D5", 0.15), (4.5, 2.0, "G4", 0.16),
            (8, 1.5, "E5", 0.15), (10, 1.5, "C5", 0.14), (12.5, 2.0, "G5", 0.15),
            (16, 2.0, "D5", 0.16), (18.5, 1.5, "B4", 0.14), (21, 2.0, "A4", 0.14),
            (24, 1.5, "F#5", 0.15), (26.5, 1.5, "E5", 0.14), (28.5, 1.5, "D5", 0.14), (30.5, 1.5, "B4", 0.15),
        ], [(0, 8, g_maj9), (8, 16, c_maj9_g), (16, 24, g_maj9), (24, 32, d9)],
           [(0, 8, ["G4", "B4", "D5", "F#5"]), (8, 16, ["C5", "E5", "G4", "B4"]), (16, 24, ["G4", "B4", "D5"]), (24, 32, ["D5", "F#5", "A4", "C5"])]),
        ("crest", G_IONIAN, "G2", 3200, 0.09, True, [
            (0, 1.0, "G4", 0.15), (1.5, 1.0, "B4", 0.16), (3, 1.5, "D5", 0.15), (5, 1.0, "E5", 0.14), (6.5, 1.5, "D5", 0.13),
            (8, 1.0, "F#5", 0.16), (9.5, 1.0, "A4", 0.14), (11, 1.5, "D5", 0.15), (13, 1.0, "B4", 0.14), (14.5, 1.5, "G4", 0.13),
            (16, 1.0, "E5", 0.15), (17.5, 1.0, "C5", 0.14), (19, 1.5, "G5", 0.15), (21, 1.0, "E5", 0.13), (23, 1.0, "C5", 0.13),
            (24.5, 1.0, "D5", 0.15), (26, 1.0, "B4", 0.14), (28, 1.5, "G5", 0.15), (30.5, 1.5, "G4", 0.16),
        ], [(0, 8, g_maj9), (8, 16, d69), (16, 24, c_maj9_g), (24, 32, g_maj9)],
           [(0, 8, ["G4", "B4", "D5"]), (8, 16, ["D5", "F#5", "A4", "B4"]), (16, 24, ["C5", "E5", "G4"]), (24, 32, ["G4", "B4", "D5", "F#5"])]),
        ("aurora", G_IONIAN, "G2", 4000, 0.1, True, [
            (0, 1.0, "E5", 0.15), (1.5, 1.0, "G5", 0.16), (3, 1.5, "C5", 0.14), (5, 1.5, "E5", 0.14),
            (8, 1.0, "D5", 0.15), (9.5, 1.0, "G5", 0.16), (11, 1.5, "B4", 0.14), (13, 1.0, "D5", 0.14), (14.5, 1.5, "G4", 0.13),
            (16, 0.75, "F#5", 0.16), (17.5, 0.75, "A5", 0.14), (19, 1.5, "D5", 0.15), (21, 1.0, "F#5", 0.14), (23, 1.0, "E5", 0.13),
            (24.5, 1.0, "D5", 0.15), (26, 1.0, "B4", 0.14), (28, 1.5, "G5", 0.16), (30.5, 1.5, "G4", 0.16),
        ], [(0, 8, c_maj9_g), (8, 16, g_maj9), (16, 24, d9), (24, 32, g_maj9)],
           [(0, 8, ["C5", "E5", "G4", "B4"]), (8, 16, ["G4", "B4", "D5", "F#5"]), (16, 24, ["D5", "F#5", "A4", "C5"]), (24, 32, ["G4", "B4", "D5"])]),
    ]
    bridges = [
        (C_IONIAN, "C2", 0.08, ["C4", "E4", "G4", "C5"], [
            (0.0, 0.9, "C4", 0.14), (1.1, 0.9, "E4", 0.15), (2.2, 0.9, "G4", 0.16), (3.4, 1.0, "C5", 0.15), (4.6, 1.1, "E5", 0.13),
        ]),
        (C_IONIAN, "C2", 0.085, ["F4", "A4", "C5", "G4"], [
            (0.0, 0.8, "F4", 0.14), (1.0, 0.8, "G4", 0.15), (2.0, 0.8, "A4", 0.15), (3.1, 0.9, "B4", 0.14), (4.2, 1.2, "C5", 0.16),
        ]),
        # Shared tones only, so the C-to-G handoff never borrows F or F#.
        ({"C", "D", "E", "G", "A", "B"}, "G2", 0.09, ["G4", "B4", "D5", "G5"], [
            (0.0, 0.7, "G4", 0.15), (0.9, 0.7, "A4", 0.14), (1.8, 0.7, "B4", 0.16), (2.8, 0.8, "D5", 0.16), (3.8, 0.8, "G5", 0.15), (4.8, 1.0, "D5", 0.13),
        ]),
        (G_IONIAN, "G2", 0.09, ["G4", "B4", "D5", "A4"], [
            (0.0, 0.8, "G4", 0.14), (1.0, 0.8, "B4", 0.15), (2.0, 0.8, "D5", 0.16), (3.2, 0.9, "E5", 0.14), (4.4, 1.2, "G5", 0.15),
        ]),
        (G_IONIAN, "G2", 0.1, ["D5", "F#5", "A4", "G4"], [
            (0.0, 0.7, "D5", 0.15), (0.9, 0.7, "E5", 0.14), (1.7, 0.7, "F#5", 0.16), (2.6, 0.8, "G5", 0.16), (3.6, 0.8, "B4", 0.14), (4.6, 1.1, "G5", 0.15),
        ]),
    ]
    MAJOR_OUT.mkdir(parents=True, exist_ok=True)
    for name, allowed, drone, open_hz, drive, sixteenths, melody_rows, chords, pulse in loops:
        audio = render_major_loop(melody_rows, chords, pulse, allowed, drone, open_hz, drive, sixteenths)
        write_checked(MAJOR_OUT / f"{name}.wav", audio, LOOP_N)
    for index, (allowed, drone, drive, pulse, rows) in enumerate(bridges, start=1):
        audio = render_major_bridge(rows, pulse, drone, allowed, drive)
        write_checked(MAJOR_OUT / f"bridge-{index}.wav", audio, BRIDGE_N)


def main() -> None:
    render_major()


if __name__ == "__main__":
    main()
