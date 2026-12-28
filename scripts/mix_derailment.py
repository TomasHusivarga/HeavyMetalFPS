import subprocess
import wave
from pathlib import Path

import numpy as np


root = Path(__file__).resolve().parents[1]
motion = root / 'outputs/black-mass/motion'
source = motion / 'foley/source'
rate = 48000
samples = rate // 24 * 87
time = np.arange(samples) / rate


def read(path):
    with wave.open(str(path), 'rb') as wav:
        assert (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) == (rate, 2, 2)
        return np.frombuffer(wav.readframes(wav.getnframes()), '<i2').reshape(-1, 2) / 32768


def write(path, data):
    with wave.open(str(path), 'wb') as wav:
        wav.setparams((2, 2, rate, 0, 'NONE', 'NONE'))
        wav.writeframes(np.rint(data * 32767).astype('<i2').tobytes())


def envelope(*points):
    return np.interp(time, *zip(*points))[:, None]


def hit(name, frame, onset, speed=1, pan=0, *, length=samples, first=10):
    data = read(source / (name + '.wav'))
    positions = (np.arange(length) - (frame - first) * (rate // 24)) * speed + onset
    axis = np.arange(len(data))
    stereo = np.column_stack([np.interp(positions, axis, channel, left=0, right=0)
                              for channel in data.T])
    fade = np.clip(np.minimum(positions / 120, (len(data)-1-positions) / 720), 0, 1)
    return stereo * fade[:, None] * np.sqrt([1-pan, 1+pan])


def build():
    music = read(motion / 'music/derailment-metal.wav')
    assert len(music) == samples
    roar = hit('roar', 11.6, 11064, .81, -.09) + .42 * hit('roar', 12.2, 11064, .56)
    effects = roar * envelope((0, .67), (.55, 1.03), (.78, .85), (.83, .24),
                              (1.22, .24), (1.58, .46), (2.12, .59), (2.55, .24), (3.6, .35))
    effects += hit('roar', 74, 70800, .68, .14) * envelope((2.44, 0), (2.7, .41), (3.18, .55), (3.51, 0))
    effects += hit('shot', 30, 3110) * envelope((.83, 1.24), (1.02, .92), (1.09, .31))
    effects += 1.07 * hit('crash', 36, 1945, .88, .07)
    effects += .66 * hit('crash', 36.3, 1945, .57)
    effects += .44 * hit('crash', 44, 1945, 1.14, .2)
    effects += .85 * hit('scrape', 40, 957, .86, .14)
    effects += hit('iron', 40, 19772, .91, .21) * envelope((1.25, 1.26), (2.8, .91), (3.52, .66))
    effects += .64 * hit('iron', 48, 78600, .68, -.23)
    music *= envelope((0, .77), (.34, .66), (.81, .78), (1.08, .68),
                      (1.1, .52), (1.32, .62), (1.75, .59), (2.4, .72), (3.3, .64))
    master = np.tanh((music + effects) * 1.16) * .91 * envelope((3.57, 1), (3.623, 0))
    base = motion / 'derailment-full'
    if any(base.with_suffix(ext).exists() for ext in ('.wav', '.mp4', '.mp3')):
        raise FileExistsError(base)
    write(base.with_suffix('.wav'), master)
    subprocess.run(['ffmpeg', '-v', 'error', '-n', '-i', str(motion / 'derailment-metal.mp4'),
                    '-i', str(base.with_suffix('.wav')), '-map', '0:v:0', '-map', '1:a:0',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart',
                    str(base.with_suffix('.mp4'))], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-n', '-i', str(base.with_suffix('.wav')),
                    '-b:a', '320k', str(base.with_suffix('.mp3'))], check=True)


if __name__ == '__main__':
    build()
