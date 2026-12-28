import subprocess
from functools import partial

import numpy as np

from mix_derailment import hit, motion, rate, read, root, write


start, end = 10, 153
length = (end - start + 1) * (rate // 24)
frames = start + np.arange(length) * 24 / rate
cue = partial(hit, length=length, first=start)
job = root / 'outputs/disposable/recoil'
base = motion / 'recoil'


def gain(*points):
    return np.interp(frames, *zip(*points))[:, None]


def soundtrack():
    music = read(motion / 'music/recoil/music-6s-e187aa1a8d5e.wav')
    assert len(music) == length
    music *= gain((10,2.4),(29,2.15),(30,1.28),(37,1.56),(46,1.64),(78,1.6),
                  (95,1.38),(108,1.78),(123,1.59),(136,1.65),(153,2.1))
    fx = cue('roar',12,11064,.89,-.11) * gain((10,.69),(24,.88),(30,.19),(39,0))
    fx += 1.21 * cue('shot',30,3110) * gain((31,1),(36,.53),(44,0))
    fx += 1.05 * cue('crash',36,1945,.91,-.16)
    fx += .57 * cue('crash',36.4,1945,.58)
    fx += .75 * cue('scrape',38,957,.89,-.22)
    fx += .91 * cue('iron',44,78600,.85,.21)
    fx += .51 * cue('crash',45,1945,1.09,.19)
    fx += cue('roar',55,66800,.67,.06) * gain((46,0),(55,.57),(66,.45),(74,0))
    fx += .45 * cue('crash',62,1945,1.23,-.27)
    fx += .57 * cue('scrape',65,957,1.04,-.26)
    fx += .79 * cue('iron',76,78600,.76,-.07)
    fx += .76 * cue('scrape',85,957,.79,.07)
    fx += .86 * cue('crash',96,1945,.82,-.22)
    fx += .43 * cue('crash',100,1945,1.2,.3)
    fx += .54 * cue('crash',106,1945,.68)
    fx += .72 * cue('iron',105,78600,1.11,.22)
    roar = cue('roar',121,11064,1.02) + .58*cue('roar',121.7,11064,.69,.07)
    fx += roar * gain((137,1),(145,.66),(153,.24))
    fx += .46 * cue('scrape',143,957,1.13,-.24)
    return .9 * np.tanh((music+fx)*1.12) * gain((10,0),(10.2,1),(151,1),(153.99,0))


def encode(*args):
    subprocess.run(['ffmpeg','-v','error','-n',*args],check=True)


def build():
    wav = base.with_suffix('.wav')
    if wav.exists() or not all((job/f'fall-{f:04d}.png').exists() for f in range(start,end+1)):
        raise RuntimeError('Check existing mix and rendered frames')
    write(wav,soundtrack())
    encode('-framerate','24','-start_number',str(start),'-i',job/'fall-%04d.png',
           '-i',wav,'-t',str(length/rate),'-vf','setsar=1','-c:v','libx264',
           '-preset','fast','-crf','15','-g','12','-pix_fmt','yuv420p',
           '-c:a','aac','-b:a','320k','-movflags','+faststart',base.with_suffix('.mp4'))
    encode('-i',wav,'-b:a','320k',base.with_suffix('.mp3'))
    encode('-i',base.with_suffix('.mp4'),'-filter_complex',
           'fps=24,scale=512:-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];'
           '[b][p]paletteuse=dither=bayer:bayer_scale=3','-loop','0',base.with_suffix('.gif'))


if __name__ == '__main__':
    build()
