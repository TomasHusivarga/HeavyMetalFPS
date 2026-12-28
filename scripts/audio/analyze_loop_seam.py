from __future__ import annotations

import argparse
import array
import json
import math
import statistics
import sys
import wave
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
QA_AUDIO_ROOT = PROJECT_ROOT / "outputs" / "qa" / "audio"
PCM16_SCALE = 32768.0


def decibels(value: float) -> float | None:
    if value <= 0.0:
        return None
    return round(20.0 * math.log10(value / PCM16_SCALE), 2)


def rms(values: array.array) -> float:
    return math.sqrt(math.fsum(int(value) ** 2 for value in values) / len(values))


def percentile(values: list[int], fraction: float) -> int:
    ordered = sorted(values)
    index = max(0, math.ceil(fraction * len(ordered)) - 1)
    return ordered[index]


def analyze_wav(path: Path, window_ms: float = 100.0) -> dict[str, object]:
    if not math.isfinite(window_ms) or window_ms <= 0.0:
        raise ValueError("window_ms must be a positive finite number.")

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
    if sample_rate <= 0 or frame_count < 2:
        raise ValueError("WAV must contain at least two frames and a valid sample rate.")

    interleaved = array.array("h")
    interleaved.frombytes(raw)
    if sys.byteorder != "little":
        interleaved.byteswap()
    if len(interleaved) != frame_count * channels:
        raise ValueError("WAV sample data does not match its frame count.")

    window_frames = min(frame_count, max(1, round(sample_rate * window_ms / 1000.0)))
    channel_reports = []
    for channel_index in range(channels):
        samples = interleaved[channel_index::channels]
        steps = [abs(int(second) - int(first)) for first, second in zip(samples, samples[1:])]
        internal_p95 = percentile(steps, 0.95)
        wrap_jump = abs(int(samples[0]) - int(samples[-1]))
        start_rms = rms(samples[:window_frames])
        end_rms = rms(samples[-window_frames:])
        start_db = decibels(start_rms)
        end_db = decibels(end_rms)

        channel_reports.append(
            {
                "channel": channel_index,
                "peak_counts": max(abs(int(sample)) for sample in samples),
                "rms_counts": round(rms(samples), 3),
                "rms_dbfs": decibels(rms(samples)),
                "start_sample": int(samples[0]),
                "end_sample": int(samples[-1]),
                "wrap_jump_counts": wrap_jump,
                "wrap_jump_dbfs": decibels(wrap_jump),
                "internal_step_p95_counts": internal_p95,
                "boundary_vs_internal_step_p95_ratio": (
                    round(wrap_jump / internal_p95, 4) if internal_p95 else None
                ),
                "start_window_rms_counts": round(start_rms, 3),
                "start_window_rms_dbfs": start_db,
                "end_window_rms_counts": round(end_rms, 3),
                "end_window_rms_dbfs": end_db,
                "end_minus_start_window_rms_db": (
                    round(end_db - start_db, 3)
                    if start_db is not None and end_db is not None
                    else None
                ),
                "start_window_mean_counts": round(statistics.fmean(samples[:window_frames]), 3),
                "end_window_mean_counts": round(statistics.fmean(samples[-window_frames:]), 3),
            }
        )

    return {
        "schema_version": 1,
        "format": "PCM16 WAV",
        "channels": channels,
        "sample_rate_hz": sample_rate,
        "frame_count": frame_count,
        "duration_seconds": round(frame_count / sample_rate, 6),
        "window_frames": window_frames,
        "window_ms": round(window_frames * 1000.0 / sample_rate, 3),
        "per_channel": channel_reports,
        "limitations": [
            "Sample and window metrics do not measure spectral or event continuity.",
            "Listening review is required before accepting a loop or game audio asset.",
        ],
    }


def resolve_qa_input(value: str) -> Path:
    path = Path(value)
    if not path.is_absolute():
        path = PROJECT_ROOT / path
    resolved = path.resolve(strict=True)
    try:
        resolved.relative_to(QA_AUDIO_ROOT.resolve())
    except ValueError as error:
        raise ValueError(f"Input WAV must be under {QA_AUDIO_ROOT}.") from error
    if not resolved.is_file():
        raise ValueError(f"Input WAV is not a file: {resolved}")
    return resolved


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("wav", help="PCM16 WAV under outputs/qa/audio")
    parser.add_argument("--window-ms", type=float, default=100.0)
    args = parser.parse_args(argv)

    try:
        path = resolve_qa_input(args.wav)
        report = analyze_wav(path, window_ms=args.window_ms)
    except (OSError, ValueError) as error:
        parser.error(str(error))

    report["source"] = path.relative_to(PROJECT_ROOT).as_posix()
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
