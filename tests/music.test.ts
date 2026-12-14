import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { beforeEach, describe, expect, it } from "vitest";

import {
  audibleSongId,
  confirmSong,
  dismissPicker,
  evoIndexForMomentum,
  evoLabel,
  generatedVoicesAudible,
  initialPicker,
  migrateSongId,
  MUSIC_UNLOCK_STREAK,
  musicUnlocked,
  openPicker,
  previewSong,
  scheduleStage,
  SKYWAVE_LOOP_XFADE,
  songBedPlan,
  SONGS,
  stageJoin,
} from "../web/src/ui/music";
import {
  freezePace,
  noteAnswer,
  paceNow,
  readMomentumClock,
  resetPace,
  setPaceLoad,
  thawPace,
  tickPace,
  writeMomentumClock,
} from "../web/src/ui/pace";
import { EVOLUTIONS, evolutionIndexForLevel, scheduleEvolution } from "../web/src/ui/evolutions";

describe("music unlock", () => {
  it("opens at a streak of 50 and not before", () => {
    expect(MUSIC_UNLOCK_STREAK).toBe(50);
    expect(musicUnlocked(0)).toBe(false);
    expect(musicUnlocked(49)).toBe(false);
    expect(musicUnlocked(50)).toBe(true);
    expect(musicUnlocked(51)).toBe(true);
  });

  it("stays open when a saved best streak already reached 50", () => {
    expect(musicUnlocked(0, 50)).toBe(true);
    expect(musicUnlocked(3, 49)).toBe(false);
  });

  it("treats junk input as locked", () => {
    expect(musicUnlocked(Number.NaN)).toBe(false);
    expect(musicUnlocked(-100)).toBe(false);
  });

  // Operator: a new user (?new=1) must NEVER see the note until they reach a
  // 50 streak themselves. The browser's saved unlock flag and the saved
  // player's best streak belong to the old player, not the fresh run.
  const mainSrc = () =>
    readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/src/main.ts"), "utf8");
  const body = (src: string, name: string): string => {
    const start = src.indexOf(`function ${name}(`);
    expect(start, name).toBeGreaterThanOrEqual(0);
    const open = src.indexOf("{", start);
    let depth = 0;
    for (let i = open; i < src.length; i += 1) {
      if (src[i] === "{") depth += 1;
      else if (src[i] === "}" && --depth === 0) return src.slice(open, i + 1);
    }
    return src.slice(open);
  };

  it("ignores the saved unlock and saved best streak on a new-player run", () => {
    const open = body(mainSrc(), "musicIsOpen");
    // Saved state may only count when this is not a fresh (?new=1) run.
    expect(open).toMatch(/freshRun/);
    const persisted = open.split(/\|\||&&/).filter((part) => /MUSIC_UNLOCK_KEY|bestStreak\(/.test(part));
    expect(persisted.length).toBeGreaterThan(0);
    // Each saved-state term must be gated, e.g. (!freshRun && readStore(...) === "1").
    expect(open).toMatch(/!\s*freshRun[\s\S]*(MUSIC_UNLOCK_KEY|bestStreak\()/);
    expect(open).not.toMatch(/^\s*\{\s*return\s*\(\s*musicUnlockedSession\s*\|\|\s*readStore\(MUSIC_UNLOCK_KEY\)/);
  });

  it("does not latch the unlock from an old player's saved best on a new-player run", () => {
    // Every rememberMusicUnlock() trigger must ignore the saved best while freshRun.
    const src = mainSrc();
    const latches = src.split("\n").filter((line) => /rememberMusicUnlock\(\)/.test(line) && /musicUnlocked\(/.test(line));
    expect(latches.length).toBeGreaterThan(0);
    for (const line of latches) {
      if (/bestStreak\(/.test(line)) expect(line, line.trim()).toMatch(/freshRun/);
    }
    expect(body(src, "rememberMusicUnlock")).toMatch(/freshRun/);
  });

  it("forgets an earlier unlock when the player starts over as new", () => {
    expect(body(mainSrc(), "openAsNewPlayer")).toMatch(/musicUnlockedSession\s*=\s*false/);
  });

  // Operator (2026-12-13): "?new=1 ... Skywave was playing. Gleam is always the
  // default song when a new user plays." bootSong() runs before the ?new=1
  // query is read, so the old player's saved song gets loaded; the new-player
  // switch must put the picker back on Gleam.
  it("plays Gleam, not the old player's saved song, on a new-player run", () => {
    const open = body(mainSrc(), "openAsNewPlayer");
    expect(open).toMatch(/picker\s*=\s*initialPicker\(\)|committedId:\s*"gleam"/);
  });

  // Operator (2026-12-13): the two "Correct!" orientation frames are for a
  // player's FIRST EVER session only. Close and come back: never again.
  // A ?new=1 run is a brand-new player, so it gets them, without saving that.
  describe("first-ever Correct! orientation", () => {
    it("remembers across sessions that the player has been coached", () => {
      const src = mainSrc();
      // The count is saved under its own key, not only held in memory.
      expect(src).toMatch(/const\s+COACH\w*_KEY\s*=\s*"mathblitz\.[\w-]+"/);
      expect(src).toMatch(/arithmeticCoached\s*=[^;\n]*readStore\(\s*COACH\w*_KEY/);
      const finish = body(src, "finishAnswer");
      expect(finish).toMatch(/writeStore\(\s*COACH\w*_KEY/);
    });

    it("does not save the orientation from a new-player run, and gives a new player the orientation", () => {
      const src = mainSrc();
      const writes = src.split("\n").filter((line) => /writeStore\(\s*COACH\w*_KEY/.test(line));
      expect(writes.length).toBeGreaterThan(0);
      for (const line of writes) expect(line, line.trim()).toMatch(/!\s*freshRun/);
      expect(body(src, "openAsNewPlayer")).toMatch(/arithmeticCoached\s*=\s*0/);
    });

    // Operator (2026-12-13): "in test mode ... everything's unlocked, then that
    // would mean we're past that" - ?test=1 never shows the orientation.
    it("skips the orientation in test mode", () => {
      expect(body(mainSrc(), "enterTestMode")).toMatch(/arithmeticCoached\s*=\s*2\b/);
    });
  });

  // Operator (2026-12-13): the 35-answer suck swirl is a ONE-TIME first-run
  // moment: a player sees it once, ever. Test mode means "everything unlocked",
  // i.e. past it, so ?test=1 must not show it. ?new=1 (a brand-new player) still does.
  describe("one-time suck swirl", () => {
    it("test mode counts the suck as already seen", () => {
      const test = body(mainSrc(), "enterTestMode");
      expect(test).not.toMatch(/createTease\(\s*false\s*\)/);
      expect(test).toMatch(/createTease\(\s*true\s*\)/);
    });

    it("a returning player never sees it again, and a new player run still can", () => {
      const src = mainSrc();
      expect(src).toMatch(/let\s+tease[^=]*=\s*createTease\(\s*loadSingularitySeen\(\)\s*\)/);
      expect(src).toMatch(/!\s*testMode\s*&&\s*!\s*freshRun\)\s*markSingularitySeen\(\)/);
      expect(body(src, "openAsNewPlayer")).toMatch(/createTease\(\s*false\s*\)/);
    });
  });
});

describe("song catalog", () => {
  it("lists Gleam, Skywave, and Light the Lantern", () => {
    expect(SONGS.map((s) => s.id)).toEqual(["gleam", "skywave", "lantern"]);
    expect(SONGS.map((s) => s.title)).toEqual(["Gleam", "Skywave", "Light the Lantern"]);
  });

  it("maps a saved default id onto Gleam", () => {
    expect(migrateSongId("default")).toBe("gleam");
    expect(migrateSongId(null)).toBe("gleam");
    expect(migrateSongId("")).toBe("gleam");
    expect(migrateSongId("nope")).toBe("gleam");
    expect(migrateSongId("gleam")).toBe("gleam");
    expect(migrateSongId("skywave")).toBe("skywave");
    expect(migrateSongId("lantern")).toBe("lantern");
  });

  it("never mentions the excluded track or the old working title", () => {
    const text = JSON.stringify(SONGS).toLowerCase();
    expect(text).not.toContain("daddy");
    expect(text).not.toContain("aphex");
    expect(text).not.toContain("skinner music");
  });

  it("credits Colin Cartwright for Skywave and Light the Lantern in the README", () => {
    const readme = readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/README.md"),
      "utf8",
    );
    const credits = readme.slice(readme.indexOf("### Music credits"));
    expect(credits).toMatch(/Skywave/);
    expect(credits).toMatch(/Light the Lantern/);
    expect(credits).toMatch(/Colin Cartwright/);
    expect(credits).toMatch(/copyright-free/i);
  });

  // Operator (2026-12-13, "do it" on Grok's proposal): show the credit in the
  // picker as a line UNDER the dropdown that follows the selected song. The
  // song names themselves stay clean; the README credits stay too.
  it("has a credit line under the song dropdown, and no Evo stage, in the picker markup", () => {
    const html = readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/index.html"),
      "utf8",
    );
    const start = html.indexOf('id="music-modal"');
    expect(start).toBeGreaterThan(-1);
    const modal = html.slice(start, html.indexOf("</form>", start));
    const select = modal.indexOf('id="music-song"');
    const credit = modal.search(/id="music-credit"/);
    expect(select, "song dropdown").toBeGreaterThan(-1);
    expect(credit, "credit line element #music-credit").toBeGreaterThan(select);
    expect(modal).not.toMatch(/music-evo|\bevo\b/i);
  });

  it("updates the credit line whenever the selected song changes", () => {
    const main = readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/src/main.ts"),
      "utf8",
    );
    expect(main).toMatch(/#music-credit/);
    // The line's text comes from the song catalog's credit, not a hard-coded name.
    expect(main).toMatch(/\.credit\b/);
  });

  it("fades the music note in over 4 seconds instead of popping", () => {
    const css = readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/src/style.css"),
      "utf8",
    );
    const rule = (selector: string): string => {
      const at = css.indexOf(`${selector} {`);
      expect(at, selector).toBeGreaterThan(-1);
      return css.slice(at, css.indexOf("}", at));
    };
    // Rests invisible and untappable until it is on screen.
    const base = rule("#music-note");
    expect(base).toMatch(/opacity:\s*0;/);
    expect(base).toMatch(/pointer-events:\s*none;/);
    // Same hit target as before the fade work.
    expect(base).toMatch(/width:\s*104px;/);
    expect(base).toMatch(/height:\s*84px;/);
    // The 4 s fade (on the base rule or an armed html.hud-live rule).
    const fadeRules = [...css.matchAll(/(?:^|\n)(?:html\.hud-live )?#music-note \{[^}]*\}/g)].map((m) => m[0]);
    expect(fadeRules.some((r) => /transition:\s*opacity\s+4s\b/.test(r))).toBe(true);
    // The fade target is fully visible, and the displayed note is tappable for the whole fade.
    const shown = rule("body.is-awake #music-note.is-shown:not([hidden])");
    expect(shown).toMatch(/opacity:\s*1;/);
    const displayed = rule("body.is-awake #music-note:not([hidden])");
    expect(`${displayed}\n${shown}`).toMatch(/pointer-events:\s*auto;/);
    // Reduced motion shows it at once.
    const reduced = css
      .split("@media (prefers-reduced-motion: reduce)")
      .slice(1)
      .some((block) => /html\.hud-live #music-note,[^{}]*\{\s*transition:\s*none;/.test(block));
    expect(reduced).toBe(true);
  });

  it("arms the note fade a frame after it is displayed, so the transition runs", () => {
    const main = readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/src/main.ts"),
      "utf8",
    );
    const at = main.indexOf("function syncMusicNote");
    expect(at).toBeGreaterThan(-1);
    const body = main.slice(at, main.indexOf("\nfunction ", at + 10));
    // is-shown must not be added in the same frame that un-hides the note.
    expect(body).toMatch(/requestAnimationFrame[\s\S]*classList\.add\("is-shown"\)/);
    expect(body).toMatch(/classList\.remove\("is-shown"\)/);
  });

  it("credits each song with the operator-approved wording, outside the song name", () => {
    const credit = (id: string) =>
      (SONGS.find((s) => s.id === id) as { credit?: string } | undefined)?.credit;
    expect(credit("skywave")).toBe("Producer and writer: Colin Cartwright");
    expect(credit("lantern")).toBe("Producer and writer: Colin Cartwright");
    // Operator follow-up: no credit for Gleam, only the two Cartwright songs.
    expect(credit("gleam") ?? "").toBe("");
    for (const song of SONGS) {
      expect(song.title).not.toMatch(/cartwright|skinner|©|copyright/i);
    }
  });

  it("keeps the existing major bed as the default song", () => {
    const def = SONGS[0];
    expect(def.stages.map((s) => s.file)).toEqual(EVOLUTIONS.map((e) => e.file));
  });

  it("serves every stage as a wav under audio/evolutions", () => {
    for (const song of SONGS) {
      for (const stage of song.stages) {
        expect(stage.file).toMatch(/^audio\/evolutions\/.+\.wav$/);
      }
    }
  });

  it("moves Gleam by topic level, not by answer count (Arithmetic never bridges)", () => {
    // Regression the operator heard: Gleam bridged while still on Arithmetic.
    expect(evolutionIndexForLevel(1)).toBe(0);
    expect(evolutionIndexForLevel(2)).toBe(0);
    expect(evolutionIndexForLevel(3)).toBe(1);
    // A pile of answers does not leave stage 1, and does not arm a bridge.
    expect(songBedPlan("gleam", 0, 1, 10_000, 6)).toEqual(scheduleEvolution(0, 1));
    expect(songBedPlan("gleam", null, 1, 10_000, 6)).toEqual({
      index: 0,
      bridgeIndex: null,
      waitForLoopEnd: false,
    });
    expect(songBedPlan("gleam", 0, 2, 48, 6)).toEqual(scheduleEvolution(0, 2));
    expect(songBedPlan("gleam", 0, 2, 48, 6).bridgeIndex).toBeNull();
    // Pre-algebra is the first higher subject. It climbs through the lift bridge even with no answers.
    expect(songBedPlan("gleam", 0, 3, 0, 6)).toEqual({
      index: 1,
      bridgeIndex: 1,
      waitForLoopEnd: true,
    });
    const main = readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/src/main.ts"),
      "utf8",
    );
    const at = main.indexOf("function liveEvoIndex");
    expect(at).toBeGreaterThan(-1);
    const body = main.slice(at, main.indexOf("\nfunction ", at + 10));
    expect(body).toContain("evolutionIndexForLevel(");
    expect(body).toContain("musicLevel()");
    expect(body).not.toMatch(/songAnswers/);
    const musicTier = main.slice(main.indexOf("function musicTierId"), main.indexOf("function musicLevel"));
    expect(musicTier).toContain('return "arithmetic"');
    expect(musicTier).not.toMatch(/highestUnlocked/);
    const follow = main.slice(main.indexOf("function followPace"), main.indexOf("function syncMuteButton"));
    expect(follow).toContain("setSound(state.energy, state.bloom, musicLevel()");
    expect(follow).toContain("answersForBed()");
    const answers = main.slice(main.indexOf("function answersForBed"), main.indexOf("function followPace"));
    expect(answers).toContain("songAnswers - picker.baseline");
    expect(answers).toContain("return 0");
  });

});

/**
 * First channel of a 16-bit PCM wav: first/last sample, peak, length, and the
 * 99.9th percentile of sample-to-sample steps inside the music itself.
 */
function readPcm16(file: string): {
  first: number;
  last: number;
  peak: number;
  seconds: number;
  stepP999: number;
  maxStep: number;
} {
  const buf = readFileSync(file);
  expect(buf.toString("ascii", 0, 4)).toBe("RIFF");
  let offset = 12;
  let channels = 1;
  let rate = 44100;
  let bits = 16;
  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      channels = buf.readUInt16LE(body + 2);
      rate = buf.readUInt32LE(body + 4);
      bits = buf.readUInt16LE(body + 14);
    } else if (id === "data") {
      expect(bits).toBe(16);
      const frame = 2 * channels;
      const frames = Math.floor(Math.min(size, buf.length - body) / frame);
      let peak = 0;
      const steps = new Uint32Array(frames);
      let prev = buf.readInt16LE(body);
      for (let i = 0; i < frames; i += 1) {
        const v = buf.readInt16LE(body + i * frame);
        if (v > peak) peak = v;
        else if (-v > peak) peak = -v;
        steps[i] = Math.abs(v - prev);
        prev = v;
      }
      steps.sort();
      return {
        stepP999: steps[Math.floor(steps.length * 0.999)],
        maxStep: steps[frames - 1] ?? 0,
        first: buf.readInt16LE(body),
        last: buf.readInt16LE(body + (frames - 1) * frame),
        peak,
        seconds: frames / rate,
      };
    }
    offset = body + size + (size % 2);
  }
  throw new Error(`no data chunk in ${file}`);
}

describe("music assets on disk", () => {
  const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/public");

  it("ships every stage wav the catalog names", () => {
    for (const song of SONGS) {
      for (const stage of song.stages) {
        expect(existsSync(path.join(publicDir, stage.file)), stage.file).toBe(true);
      }
    }
  });

  it("serves nothing from the excluded track", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(path.join(dir, e.name)) : [e.name.toLowerCase()],
      );
    for (const name of walk(path.join(publicDir, "audio"))) {
      expect(name).not.toMatch(/daddy|aphex/);
    }
  });
});

describe("evo stages", () => {
  it("labels stages Evo 1, Evo 2, ...", () => {
    expect(evoLabel(0)).toBe("Evo 1");
    expect(evoLabel(3)).toBe("Evo 4");
  });

  it("starts at Evo 1 with no momentum and climbs every 12 steady", () => {
    expect(evoIndexForMomentum(0, 6)).toBe(0);
    expect(evoIndexForMomentum(11.9, 6)).toBe(0);
    expect(evoIndexForMomentum(12, 6)).toBe(1);
    expect(evoIndexForMomentum(24, 6)).toBe(2);
  });

  it("clamps to the last stage and never goes below Evo 1", () => {
    expect(evoIndexForMomentum(10_000, 4)).toBe(3);
    expect(evoIndexForMomentum(-5, 4)).toBe(0);
    expect(evoIndexForMomentum(Number.NaN, 4)).toBe(0);
  });

  it("never selects an earlier stage for more momentum", () => {
    let prev = 0;
    for (let gain = 0; gain <= 100; gain += 0.5) {
      const idx = evoIndexForMomentum(gain, 5);
      expect(idx).toBeGreaterThanOrEqual(prev);
      prev = idx;
    }
  });
});

describe("stage scheduling", () => {
  it("starts a fresh song on its target stage right away, with no bridge", () => {
    expect(scheduleStage(null, 0, 4)).toEqual({ index: 0, bridgeIndex: null, waitForLoopEnd: false });
  });

  it("climbs through the bridge into the target on the downbeat", () => {
    expect(scheduleStage(0, 1, 4)).toEqual({ index: 1, bridgeIndex: 1, waitForLoopEnd: true });
    expect(scheduleStage(1, 3, 4)).toEqual({ index: 3, bridgeIndex: 3, waitForLoopEnd: true });
  });

  it("drops on the downbeat without a bridge", () => {
    expect(scheduleStage(3, 1, 4)).toEqual({ index: 1, bridgeIndex: null, waitForLoopEnd: true });
  });

  it("holds when already on the target and clamps out-of-range targets", () => {
    expect(scheduleStage(2, 2, 4)).toEqual({ index: 2, bridgeIndex: null, waitForLoopEnd: false });
    expect(scheduleStage(3, 99, 4).index).toBe(3);
    expect(scheduleStage(0, -4, 4).index).toBe(0);
  });

});

describe("only the chosen song is heard", () => {
  it("keeps the generated pad and bells silent while a new song loads", () => {
    expect(generatedVoicesAudible({ loopPlaying: false, armed: false, songLoading: true })).toBe(false);
  });

  it("keeps them silent under a playing loop or a bridge handoff", () => {
    expect(generatedVoicesAudible({ loopPlaying: true, armed: false, songLoading: false })).toBe(false);
    expect(generatedVoicesAudible({ loopPlaying: false, armed: true, songLoading: false })).toBe(false);
  });

  it("lets them fill in only when no song is playing or loading", () => {
    expect(generatedVoicesAudible({ loopPlaying: false, armed: false, songLoading: false })).toBe(true);
  });
});

describe("song picker", () => {
  const fresh = () => initialPicker();

  it("new players start on the default song at Evo 1, closed", () => {
    const s = fresh();
    expect(s.open).toBe(false);
    expect(s.committedId).toBe("gleam");
    expect(s.evoIndex).toBe(0);
  });

  it("demos only the highlighted song while the picker is open", () => {
    let s = openPicker({ ...fresh(), evoIndex: 2 });
    expect(audibleSongId(s)).toBe("gleam");
    s = previewSong(s, "skywave");
    expect(audibleSongId(s)).toBe("skywave");
    s = previewSong(s, "lantern");
    expect(audibleSongId(s)).toBe("lantern");
  });

  it("cancelling the picker returns to the committed song", () => {
    let s = openPicker({ ...fresh(), evoIndex: 2 });
    s = dismissPicker(previewSong(s, "skywave"));
    expect(audibleSongId(s)).toBe("gleam");
    expect(s.evoIndex).toBe(2);
  });

  it("the checkmark keeps the demoed song", () => {
    const s = confirmSong(previewSong(openPicker(fresh()), "lantern"), 7);
    expect(audibleSongId(s)).toBe("lantern");
    expect(s.evoIndex).toBe(0);
  });

  it("a closed picker plays the committed song even if a stale preview remains", () => {
    const s = { ...initialPicker(), committedId: "skywave", pendingId: "lantern" };
    expect(audibleSongId(s)).toBe("skywave");
  });

  it("previewing does not commit the song or change its evo", () => {
    let s = { ...openPicker({ ...fresh(), evoIndex: 2 }) };
    s = previewSong(s, "skywave");
    expect(s.open).toBe(true);
    expect(s.pendingId).toBe("skywave");
    expect(s.committedId).toBe("gleam");
    expect(s.evoIndex).toBe(2);
    s = previewSong(s, "lantern");
    expect(s.committedId).toBe("gleam");
    expect(s.evoIndex).toBe(2);
  });

  it("confirming a different song switches it and restarts at Evo 1", () => {
    let s = openPicker({ ...fresh(), evoIndex: 3 });
    s = previewSong(s, "lantern");
    s = confirmSong(s, 40);
    expect(s.open).toBe(false);
    expect(s.committedId).toBe("lantern");
    expect(s.evoIndex).toBe(0);
    expect(s.baseline).toBe(40);
  });

  it("confirming the same song keeps its evo", () => {
    let s = openPicker({ ...fresh(), evoIndex: 3, baseline: 5 });
    s = confirmSong(s, 40);
    expect(s.open).toBe(false);
    expect(s.committedId).toBe("gleam");
    expect(s.evoIndex).toBe(3);
    expect(s.baseline).toBe(5);
  });

  it("dismissing without the checkmark discards the preview", () => {
    let s = openPicker({ ...fresh(), evoIndex: 2 });
    s = previewSong(s, "skywave");
    s = dismissPicker(s);
    expect(s.open).toBe(false);
    expect(s.committedId).toBe("gleam");
    expect(s.evoIndex).toBe(2);
    expect(s.pendingId === null || s.pendingId === "gleam").toBe(true);
  });

  it("switching back to a song does not restore its old evo", () => {
    let s = openPicker({ ...fresh(), evoIndex: 4 });
    s = confirmSong(previewSong(s, "skywave"), 10);
    s = { ...s, evoIndex: 2 };
    s = confirmSong(previewSong(openPicker(s), "gleam"), 30);
    expect(s.committedId).toBe("gleam");
    expect(s.evoIndex).toBe(0);
  });

  it("ignores unknown song ids", () => {
    const s = previewSong(openPicker(fresh()), "come-to-daddy");
    expect(confirmSong(s, 0).committedId).toBe("gleam");
  });
});

describe("momentum buffer while the picker is open", () => {
  beforeEach(() => {
    resetPace();
    setPaceLoad({ tierId: "arithmetic", op: "add", digits: 1 });
  });

  /** Steady run of quick correct answers, ticking the clock between them. */
  function buildRun(count: number, gapMs: number): number {
    let t = 1000;
    for (let i = 0; i < count; i += 1) {
      for (let k = 0; k < gapMs; k += 100) tickPace(t + k);
      t += gapMs;
      noteAnswer(true, 1, t);
    }
    return t;
  }

  function idle(from: number, ms: number): number {
    for (let k = 100; k <= ms; k += 100) tickPace(from + k);
    return from + ms;
  }

  it("undoes idle decay between the last solve and the note click", () => {
    const solvedAt = buildRun(30, 900);
    const atSolve = readMomentumClock();
    const steadyAtSolve = paceNow().steady;
    expect(steadyAtSolve).toBeGreaterThan(5);

    const clickAt = idle(solvedAt, 8000);
    expect(paceNow().steady).toBeLessThan(steadyAtSolve);

    writeMomentumClock(atSolve, clickAt);
    freezePace(clickAt);
    expect(paceNow().steady).toBeCloseTo(steadyAtSolve, 6);
  });

  it("holds momentum while open and does not resume decay on close", () => {
    const solvedAt = buildRun(30, 900);
    const atSolve = readMomentumClock();
    const steadyAtSolve = paceNow().steady;
    const tempoAtSolve = paceNow().tempo;

    const clickAt = idle(solvedAt, 8000);
    writeMomentumClock(atSolve, clickAt);
    freezePace(clickAt);
    const closeAt = idle(clickAt, 30_000);
    expect(paceNow().steady).toBeCloseTo(steadyAtSolve, 6);

    thawPace(closeAt);
    idle(closeAt, 1000);
    // Inside the 2 s idle grace after closing: nothing is shed yet.
    expect(paceNow().steady).toBeCloseTo(steadyAtSolve, 6);
    expect(paceNow().tempo).toBeGreaterThan(tempoAtSolve - 0.1);
  });

  it("does not hand back more than the player had at the last solve", () => {
    const solvedAt = buildRun(30, 900);
    const atSolve = readMomentumClock();
    const steadyAtSolve = paceNow().steady;
    const clickAt = idle(solvedAt, 500);
    writeMomentumClock(atSolve, clickAt);
    expect(paceNow().steady).toBeLessThanOrEqual(steadyAtSolve + 1e-9);
  });
});

// Operator: "Just don't even bother with the transitions... play the whole
// track. Loop it at the end, so the end should fade out quietly and it should
// seamlessly loop back to the beginning." Later: "you got the tracks right."
// Owned by the tests role; change only on an explicit operator decision.
describe("CC songs play whole (operator)", () => {
  const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web/public");

  it("keeps Gleam's evolutions but plays each CC song as one whole track", () => {
    expect(SONGS[0].stages.length).toBeGreaterThanOrEqual(2);
    for (const id of ["skywave", "lantern"]) {
      const song = SONGS.find((s) => s.id === id);
      expect(song?.stages, id).toHaveLength(1);
      expect((song as { grid?: unknown } | undefined)?.grid, `${id} has no section grid`).toBeUndefined();
      expect(song?.stages[0].bridge ?? null, id).toBeNull();
    }
  });

  it("plays the friend's songs in full and fades the tail to near-silence before the loop", () => {
    const fullSeconds: Record<string, number> = { skywave: 105.6, lantern: 128.0 };
    for (const song of SONGS.filter((s) => s.id !== "gleam")) {
      const file = path.join(publicDir, song.stages[0].file);
      const wav = readPcm16(file);
      expect(Math.abs(wav.seconds - fullSeconds[song.id]), `${song.id} is not the whole track`).toBeLessThan(1);
      const buf = readFileSync(file);
      const dataAt = buf.indexOf("data") + 8;
      const channels = buf.readUInt16LE(22);
      const total = Math.floor((buf.length - dataAt) / (2 * channels));
      const rate = buf.readUInt32LE(24);
      const rms = (from: number, to: number) => {
        let sum = 0;
        for (let i = from; i < to; i += 1) {
          const v = buf.readInt16LE(dataAt + i * 2 * channels);
          sum += v * v;
        }
        return Math.sqrt(sum / Math.max(1, to - from));
      };
      const body = rms(Math.floor(total * 0.3), Math.floor(total * 0.7));
      const tail = rms(total - Math.floor(rate * 0.25), total);
      expect(tail / body, `${song.id} does not fade out at the end`).toBeLessThan(0.05);
      expect(Math.abs(wav.first - wav.last), `${song.id} wraps with a click`).toBeLessThanOrEqual(wav.stepP999);
    }
  }, 30_000);

  it("leaves no chopped CC stages or bridge files", () => {
    for (const song of SONGS.filter((s) => s.id !== "gleam")) {
      for (const stage of song.stages) expect(stage.file, song.id).not.toMatch(/evo-\d|bridge-\d/);
      const dir = path.join(publicDir, path.dirname(song.stages[0].file));
      for (const name of readdirSync(dir)) {
        expect(name, `${song.id} folder holds a chopped slice`).not.toMatch(/evo-\d|bridge-\d/);
      }
    }
  });
});
