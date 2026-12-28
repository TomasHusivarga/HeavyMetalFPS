import subprocess
import sys
import wave
from pathlib import Path


def prepare(source, name, length, channels):
    out = Path(__file__).resolve().parents[2] / "outputs" / "roadie" / "sound"
    with wave.open(str(source), "rb") as audio:
        if audio.getnframes() != length * audio.getframerate():
            raise ValueError(f"{name} requires the {length}-second master")
    out.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            str(source),
            "-map_metadata",
            "-1",
            "-ac",
            str(channels),
            "-ar",
            "48000",
            "-c:a",
            "libmp3lame",
            "-q:a",
            "2",
            str(out / (name + ".mp3")),
        ],
        check=True,
    )


if __name__ == "__main__":
    prepare(sys.argv[1], "score", 50, 2)
    prepare(sys.argv[2], "boots", 9, 1)
