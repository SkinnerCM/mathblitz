"""Write Skywave and Lantern as one faded loop each.

Each CC song is the whole source file. A short squared fade-in and a longer
squared fade-out bring both ends to silence, so the buffer can loop without
a click and without a transition. Phrase slices and bridges are deleted.

Lantern is left alone when track.wav is already there, so a Skywave rerun
does not touch it. Skywave is rewritten from the source every time.

Reruns read the copies in web/audio-src/cc/ and do not need the main checkout.
A missing copy is fetched from $MATH_BLITZ_CC, then from the sibling repo's
CC folder (this worktree lives at <repo>/.mc-worktrees/<task>/). There is no
user-specific source path.

ffmpeg is resolved in order: PATH, the $FFMPEG executable, then the WinGet
Gyan package under %LOCALAPPDATA%. The script exits if none of those exist.
It does not skip a track.

Output is 16-bit WAV at 44100 Hz under web/public/audio/evolutions/cc/.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "web" / "audio-src" / "cc"
OUT = ROOT / "web" / "public" / "audio" / "evolutions" / "cc"

SR = 44100
PEAK = 0.89

SONGS = (
    {
        "folder": "skywave",
        "source_name": "Skywave.m4a",
        "main_name": "240908 - Skywave.m4a",
        "channels": 1,
    },
    {
        "folder": "lantern",
        "source_name": "Light-the-Lantern.mp3",
        "main_name": "261209 - Skinner Music (4).mp3",
        "channels": 2,
    },
)


def _expose(exe: Path) -> None:
    """Put the binary's directory on PATH for the rest of this process."""
    bin_dir = str(exe.parent)
    parts = os.environ.get("PATH", "").split(os.pathsep)
    if bin_dir not in parts:
        os.environ["PATH"] = bin_dir + os.pathsep + os.environ.get("PATH", "")


def ffmpeg_bin() -> str:
    """PATH, then $FFMPEG, then the WinGet Gyan build. No username is hardcoded."""
    found = shutil.which("ffmpeg")
    if found:
        return found
    override = os.environ.get("FFMPEG")
    if override and Path(override).is_file():
        _expose(Path(override))
        return override
    local = os.environ.get("LOCALAPPDATA")
    if local:
        matches = sorted(Path(local).glob("Microsoft/WinGet/Packages/Gyan.FFmpeg*/ffmpeg-*/bin/ffmpeg.exe"))
        if matches:
            _expose(matches[-1])
            return str(matches[-1])
    raise SystemExit("ffmpeg not found. Install it, or set FFMPEG to the executable.")


def source_candidates() -> list[Path]:
    dirs = []
    env = os.environ.get("MATH_BLITZ_CC")
    if env:
        dirs.append(Path(env))
    # Worktree lives at <repo>/.mc-worktrees/<task>/; the original CC folder is in <repo>.
    dirs.append(ROOT.parent.parent / "web" / "public" / "audio" / "evolutions" / "cc")
    dirs.append(ROOT / "web" / "public" / "audio" / "evolutions" / "cc")
    return dirs


def copy_sources() -> None:
    """Keep local copies in web/audio-src/cc. Fetch only names that are missing."""
    SRC.mkdir(parents=True, exist_ok=True)
    missing = [song for song in SONGS if not (SRC / str(song["source_name"])).is_file()]
    if not missing:
        return
    for song in missing:
        src: Path | None = None
        for folder in source_candidates():
            candidate = folder / str(song["main_name"])
            if candidate.is_file():
                src = candidate
                break
        if src is None:
            raise SystemExit(f"missing track {song['source_name']} (looked for {song['main_name']})")
        shutil.copyfile(src, SRC / str(song["source_name"]))


def decode(path: Path, channels: int) -> np.ndarray:
    cmd = [
        ffmpeg_bin(),
        "-v",
        "error",
        "-i",
        str(path),
        "-ac",
        str(channels),
        "-ar",
        str(SR),
        "-f",
        "f32le",
        "-acodec",
        "pcm_f32le",
        "pipe:1",
    ]
    raw = subprocess.check_output(cmd)
    frame = channels * 4
    usable = len(raw) - (len(raw) % frame)
    if usable < frame * SR:
        raise SystemExit(f"{path.name} decoded to {usable} bytes")
    audio = np.frombuffer(raw[:usable], dtype=np.float32).reshape(-1, channels).astype(np.float64)
    peak = float(np.max(np.abs(audio)))
    if peak < 1e-5:
        raise SystemExit(f"{path.name} is silent")
    return audio * (PEAK / peak)


def fade_track(audio: np.ndarray) -> np.ndarray:
    """Silence at both ends so the loop join is quiet."""
    out = np.array(audio, copy=True)
    count = len(out)
    fade_in = min(int(0.12 * SR), count // 10)
    fade_out = min(int(3.0 * SR), count // 3)
    if fade_in < 8 or fade_out < 8:
        raise SystemExit("track is too short to fade")
    head = np.linspace(0.0, 1.0, fade_in, dtype=np.float64)[:, None]
    tail = np.linspace(1.0, 0.0, fade_out, dtype=np.float64)[:, None]
    out[:fade_in] *= head * head
    out[-fade_out:] *= tail * tail
    out[0] = 0.0
    out[-1] = 0.0
    return out


def as_pcm(audio: np.ndarray) -> np.ndarray:
    """Same truncation write_wav uses, so a splice check is not tripped by rounding."""
    pcm = np.clip(audio, -1.0, 1.0)
    return (pcm * 32767.0).astype(np.int16)


def write_wav(path: Path, audio: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    ints = as_pcm(audio)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(ints.shape[1])
        handle.setsampwidth(2)
        handle.setframerate(SR)
        handle.writeframes(ints.tobytes())


def render_lantern(song: dict[str, object]) -> None:
    """One whole file, faded at both ends. Leaves an existing track.wav alone."""
    folder = str(song["folder"])
    dest = OUT / folder
    if (dest / "track.wav").is_file():
        print(f"{folder}: kept existing track.wav")
        return
    audio = decode(SRC / str(song["source_name"]), int(song["channels"]))
    faded = fade_track(audio)
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True)
    write_wav(dest / "track.wav", faded)
    print(f"{folder}: {audio.shape[0] / SR:.2f}s whole track, fade to silence, wrote track.wav")


def delete_chops(dest: Path) -> None:
    """Remove phrase slices so a rerun cannot leave evo-N or bridge-N behind."""
    if not dest.is_dir():
        return
    for path in dest.iterdir():
        if path.is_file() and (path.name.startswith("evo-") or path.name.startswith("bridge-")):
            path.unlink()


def render_skywave(song: dict[str, object]) -> None:
    """Replace the Skywave folder contents with one faded whole track."""
    audio = decode(SRC / str(song["source_name"]), int(song["channels"]))
    faded = fade_track(audio)
    dest = OUT / "skywave"
    dest.mkdir(parents=True, exist_ok=True)
    delete_chops(dest)
    write_wav(dest / "track.wav", faded)
    delete_chops(dest)
    print(f"skywave: {audio.shape[0] / SR:.2f}s whole track, fade to silence, wrote track.wav")


def main() -> None:
    print(f"ffmpeg: {ffmpeg_bin()}")
    copy_sources()
    by_folder = {str(song["folder"]): song for song in SONGS}
    render_skywave(by_folder["skywave"])
    render_lantern(by_folder["lantern"])


if __name__ == "__main__":
    main()
