from __future__ import annotations

import argparse
import array
import json
import math
import sys
import wave
from pathlib import Path

try:
    from .analyze_loop_seam import QA_AUDIO_ROOT, analyze_wav, resolve_qa_input
except ImportError:
    from analyze_loop_seam import QA_AUDIO_ROOT, analyze_wav, resolve_qa_input


PCM16_MIN = -32768
PCM16_MAX = 32767
DEFAULT_OVERLAP_MS = 200.0


def crossfade_pcm16(samples: array.array, channels: int, overlap_frames: int) -> array.array:
    if samples.typecode != "h":
        raise ValueError("samples must use signed 16-bit integers.")
    if channels not in (1, 2):
        raise ValueError("Only mono and stereo WAV files are supported.")
    if len(samples) % channels:
        raise ValueError("Sample data does not match the channel count.")

    frame_count = len(samples) // channels
    if overlap_frames < 2 or overlap_frames * 2 >= frame_count:
        raise ValueError("overlap_frames must be at least 2 and less than half the frame count.")

    middle_start = overlap_frames * channels
    middle_end = (frame_count - overlap_frames) * channels
    output = array.array("h", samples[middle_start:middle_end])
    fade_scale = math.pi / (2 * (overlap_frames - 1))
    for frame_index in range(overlap_frames):
        position = frame_index * fade_scale
        tail_weight = math.cos(position)
        head_weight = math.sin(position)
        tail_offset = (frame_count - overlap_frames + frame_index) * channels
        head_offset = frame_index * channels
        for channel in range(channels):
            mixed = round(
                samples[tail_offset + channel] * tail_weight
                + samples[head_offset + channel] * head_weight
            )
            if not PCM16_MIN <= mixed <= PCM16_MAX:
                raise ValueError(
                    "Equal-power crossfade would clip PCM16; reduce source level or use a shorter fade."
                )
            output.append(mixed)
    return output


def read_pcm16_wav(path: Path) -> tuple[array.array, int, int, int]:
    try:
        with wave.open(str(path), "rb") as source:
            channels = source.getnchannels()
            sample_width = source.getsampwidth()
            sample_rate = source.getframerate()
            frame_count = source.getnframes()
            compression = source.getcomptype()
            raw = source.readframes(frame_count)
    except (OSError, wave.Error) as error:
        raise ValueError(f"Unable to read WAV file: {path}") from error

    if compression != "NONE" or sample_width != 2:
        raise ValueError("Only uncompressed PCM16 WAV files are supported.")
    if channels not in (1, 2):
        raise ValueError("Only mono and stereo WAV files are supported.")
    if sample_rate <= 0 or frame_count < 4:
        raise ValueError("WAV must contain at least four frames and a valid sample rate.")

    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder != "little":
        samples.byteswap()
    if len(samples) != frame_count * channels:
        raise ValueError("WAV sample data does not match its frame count.")
    return samples, channels, sample_rate, frame_count


def resolve_qa_output(value: str) -> Path:
    path = Path(value)
    if not path.is_absolute():
        path = QA_AUDIO_ROOT.parents[2] / path
    resolved = path.resolve(strict=False)
    try:
        resolved.relative_to(QA_AUDIO_ROOT.resolve())
    except ValueError as error:
        raise ValueError(f"Output WAV must be under {QA_AUDIO_ROOT}.") from error
    if resolved.exists():
        raise ValueError(f"Output already exists: {resolved}")
    if resolved.suffix.lower() != ".wav":
        raise ValueError("Output filename must end in .wav.")
    return resolved


def create_loopable_wav(source_path: Path, output_path: Path, overlap_ms: float) -> dict[str, object]:
    if not math.isfinite(overlap_ms) or overlap_ms <= 0.0:
        raise ValueError("overlap_ms must be a positive finite number.")

    samples, channels, sample_rate, frame_count = read_pcm16_wav(source_path)
    overlap_frames = round(sample_rate * overlap_ms / 1000.0)
    if overlap_frames < 2:
        raise ValueError("overlap_ms is too short for the sample rate.")
    processed = crossfade_pcm16(samples, channels, overlap_frames)
    output_frames = len(processed) // channels

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_bytes = processed.tobytes()
    if sys.byteorder != "little":
        output_copy = array.array("h", processed)
        output_copy.byteswap()
        output_bytes = output_copy.tobytes()
    try:
        with wave.open(str(output_path), "wb") as target:
            target.setnchannels(channels)
            target.setsampwidth(2)
            target.setframerate(sample_rate)
            target.writeframes(output_bytes)
    except (OSError, wave.Error) as error:
        raise ValueError(f"Unable to write WAV file: {output_path}") from error

    return {
        "source": source_path.relative_to(QA_AUDIO_ROOT.parents[2]).as_posix(),
        "output": output_path.relative_to(QA_AUDIO_ROOT.parents[2]).as_posix(),
        "channels": channels,
        "sample_rate_hz": sample_rate,
        "source_frame_count": frame_count,
        "output_frame_count": output_frames,
        "overlap_frames": overlap_frames,
        "overlap_ms": round(overlap_frames * 1000.0 / sample_rate, 3),
        "source_duration_seconds": round(frame_count / sample_rate, 6),
        "output_duration_seconds": round(output_frames / sample_rate, 6),
        "loop_analysis": analyze_wav(output_path),
        "limitations": [
            "The output is shorter by the overlap duration.",
            "Numeric seam checks do not assess event or spectral continuity; listening review is required.",
        ],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Make a PCM16 WAV loop transition with an equal-power crossfade."
    )
    parser.add_argument("wav", help="Source PCM16 WAV under outputs/qa/audio")
    parser.add_argument("--output", required=True, help="New WAV path under outputs/qa/audio")
    parser.add_argument("--overlap-ms", type=float, default=DEFAULT_OVERLAP_MS)
    args = parser.parse_args(argv)

    try:
        source_path = resolve_qa_input(args.wav)
        output_path = resolve_qa_output(args.output)
        report = create_loopable_wav(source_path, output_path, args.overlap_ms)
    except (OSError, ValueError) as error:
        parser.error(str(error))

    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
