import math
import struct
import tempfile
import unittest
import wave
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
TEST_ROOT = PROJECT_ROOT / ".runtime" / "test-assets" / "audio-loop-seam"


class AudioLoopSeamTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        TEST_ROOT.mkdir(parents=True, exist_ok=True)

    def write_pcm16(self, path: Path, channels: int, sample_rate: int, values: list[int]) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        with wave.open(str(path), "wb") as target:
            target.setnchannels(channels)
            target.setsampwidth(2)
            target.setframerate(sample_rate)
            target.writeframes(b"".join(struct.pack("<h", value) for value in values))

    def test_mono_report_compares_wrap_delta_with_internal_steps(self) -> None:
        from scripts.audio.analyze_loop_seam import analyze_wav

        with tempfile.TemporaryDirectory(dir=TEST_ROOT) as temp_dir:
            path = Path(temp_dir) / "mono.wav"
            self.write_pcm16(path, channels=1, sample_rate=8, values=list(range(8)))

            report = analyze_wav(path, window_ms=250)

        self.assertEqual(report["channels"], 1)
        self.assertEqual(report["frame_count"], 8)
        self.assertEqual(report["window_frames"], 2)
        channel = report["per_channel"][0]
        self.assertEqual(channel["wrap_jump_counts"], 7)
        self.assertEqual(channel["internal_step_p95_counts"], 1)
        self.assertEqual(channel["boundary_vs_internal_step_p95_ratio"], 7.0)
        self.assertAlmostEqual(channel["start_window_rms_counts"], math.sqrt(0.5), places=3)
        self.assertAlmostEqual(channel["end_window_rms_counts"], math.sqrt(42.5), places=3)

    def test_stereo_channels_are_measured_independently(self) -> None:
        from scripts.audio.analyze_loop_seam import analyze_wav

        with tempfile.TemporaryDirectory(dir=TEST_ROOT) as temp_dir:
            path = Path(temp_dir) / "stereo.wav"
            interleaved = [10, 100, 20, 110, 30, 120, 40, 130]
            self.write_pcm16(path, channels=2, sample_rate=8, values=interleaved)

            report = analyze_wav(path, window_ms=250)

        self.assertEqual(len(report["per_channel"]), 2)
        self.assertEqual(
            [channel["wrap_jump_counts"] for channel in report["per_channel"]],
            [30, 30],
        )
        self.assertEqual(
            [channel["internal_step_p95_counts"] for channel in report["per_channel"]],
            [10, 10],
        )

    def test_rejects_non_pcm16_wav(self) -> None:
        from scripts.audio.analyze_loop_seam import analyze_wav

        with tempfile.TemporaryDirectory(dir=TEST_ROOT) as temp_dir:
            path = Path(temp_dir) / "pcm24.wav"
            with wave.open(str(path), "wb") as target:
                target.setnchannels(1)
                target.setsampwidth(3)
                target.setframerate(8)
                target.writeframes(b"\x00\x00\x00" * 8)

            with self.assertRaisesRegex(ValueError, "PCM16"):
                analyze_wav(path)

    def test_cli_input_must_remain_under_project_audio_qa(self) -> None:
        from scripts.audio.analyze_loop_seam import resolve_qa_input

        with tempfile.TemporaryDirectory(dir=TEST_ROOT) as temp_dir:
            path = Path(temp_dir) / "outside-audio-qa.wav"
            self.write_pcm16(path, channels=1, sample_rate=8, values=[0, 1, 2, 3])

            with self.assertRaisesRegex(ValueError, "must be under"):
                resolve_qa_input(str(path))


if __name__ == "__main__":
    unittest.main()
