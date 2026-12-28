import array
import contextlib
import io
import struct
import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
QA_AUDIO_ROOT = PROJECT_ROOT / "outputs" / "qa" / "audio"
TEST_ROOT = QA_AUDIO_ROOT / ".test-loop-crossfade"


class AudioLoopCrossfadeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        TEST_ROOT.mkdir(parents=True, exist_ok=True)

    def write_pcm16(
        self,
        path: Path,
        channels: int,
        sample_rate: int,
        values: list[int],
    ) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        with wave.open(str(path), "wb") as target:
            target.setnchannels(channels)
            target.setsampwidth(2)
            target.setframerate(sample_rate)
            target.writeframes(b"".join(struct.pack("<h", value) for value in values))

    def test_crossfade_replaces_wrap_jump_with_adjacent_source_samples(self) -> None:
        from scripts.audio.crossfade_loop import crossfade_pcm16

        values = array.array(
            "h",
            [1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, -10000, 30000],
        )

        result = crossfade_pcm16(values, channels=1, overlap_frames=3)

        self.assertEqual(len(result), len(values) - 3)
        self.assertEqual(result[0], values[3])
        self.assertEqual(result[-1], values[2])
        self.assertLess(abs(result[0] - result[-1]), abs(values[0] - values[-1]))

    def test_stereo_channels_remain_interleaved_and_duration_shrinks_by_overlap(self) -> None:
        from scripts.audio.crossfade_loop import crossfade_pcm16

        values = array.array(
            "h", [100, -100, 200, -200, 300, -300, 400, -400, 500, -500, 600, -600]
        )

        result = crossfade_pcm16(values, channels=2, overlap_frames=2)

        self.assertEqual(len(result), len(values) - 2 * 2)
        self.assertEqual(result[:2], array.array("h", [300, -300]))
        self.assertEqual(result[-2:], array.array("h", [200, -200]))

    def test_rejects_equal_power_peak_that_would_clip_pcm16(self) -> None:
        from scripts.audio.crossfade_loop import crossfade_pcm16

        values = array.array("h", [30000] * 16)

        with self.assertRaisesRegex(ValueError, "clip PCM16"):
            crossfade_pcm16(values, channels=1, overlap_frames=4)

    def test_rejects_invalid_overlap(self) -> None:
        from scripts.audio.crossfade_loop import crossfade_pcm16

        with self.assertRaisesRegex(ValueError, "overlap_frames"):
            crossfade_pcm16(array.array("h", range(8)), channels=1, overlap_frames=1)

    def test_cli_writes_pcm16_under_project_qa_and_reports_duration(self) -> None:
        from scripts.audio.crossfade_loop import main

        with tempfile.TemporaryDirectory(dir=TEST_ROOT) as temp_dir:
            source = Path(temp_dir) / "source.wav"
            output = Path(temp_dir) / "loop.wav"
            self.write_pcm16(source, channels=1, sample_rate=1000, values=list(range(1000)))
            stdout = io.StringIO()

            with contextlib.redirect_stdout(stdout):
                result = main(
                    [str(source), "--output", str(output), "--overlap-ms", "100"]
                )

            self.assertEqual(result, 0)
            with wave.open(str(output), "rb") as generated:
                self.assertEqual(generated.getnchannels(), 1)
                self.assertEqual(generated.getsampwidth(), 2)
                self.assertEqual(generated.getframerate(), 1000)
                self.assertEqual(generated.getnframes(), 900)
            self.assertIn('"duration_seconds": 0.9', stdout.getvalue())

    def test_cli_refuses_to_overwrite_source(self) -> None:
        from scripts.audio.crossfade_loop import main

        with tempfile.TemporaryDirectory(dir=TEST_ROOT) as temp_dir:
            source = Path(temp_dir) / "source.wav"
            self.write_pcm16(source, channels=1, sample_rate=1000, values=list(range(1000)))

            with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(
                SystemExit
            ) as error:
                main([str(source), "--output", str(source), "--overlap-ms", "100"])

            self.assertEqual(error.exception.code, 2)

    def test_cli_refuses_output_outside_project_audio_qa(self) -> None:
        from scripts.audio.crossfade_loop import resolve_qa_output

        with self.assertRaisesRegex(ValueError, "must be under"):
            resolve_qa_output(str(PROJECT_ROOT / "outputs" / "outside.wav"))

    def test_script_starts_directly_from_project_root(self) -> None:
        script = PROJECT_ROOT / "scripts" / "audio" / "crossfade_loop.py"

        result = subprocess.run(
            [sys.executable, "-B", str(script), "--help"],
            cwd=PROJECT_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("--overlap-ms", result.stdout)


if __name__ == "__main__":
    unittest.main()
