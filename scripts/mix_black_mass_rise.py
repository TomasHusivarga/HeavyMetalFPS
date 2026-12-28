from functools import partial
import subprocess

import numpy as np

from mix_derailment import hit, motion, rate, read, root, write


first = 97
length = 96 * (rate // 24)
frames = first + np.arange(length) * 24 / rate
cue = partial(hit, length=length, first=first)
base = motion / 'derailment-rise'
job = root / 'outputs/disposable/rise'


def gain(*points):
    return np.interp(frames, *zip(*points))[:, None]


def soundtrack():
    music = read(motion / 'music/rise/rise.wav')
    assert len(music) == length
    music *= gain((97,0),(97.2,.82),(108,.8),(109,.56),(113,.79),(126,.81),
                  (127,.55),(132,.82),(150,.86),(158,.75))
    fx = cue('roar',99,70400,.7) * gain((97,0),(99,.45),(107,.47),(109,0))
    for frame,pan,speed in [(109,.42,1.21),(127,-.45,.94)]:
        fx += cue('crash',frame,1945,speed,pan)*.93
        fx += cue('iron',frame,117800,speed,pan)*gain((frame-.35,0),(frame,1.16))
        fx += cue('scrape',frame+1,957,speed*.73,pan)*gain((frame,.76),(frame+8,.64),(frame+15,0))
    fx += cue('iron',117,78600,.81,.19)*gain((108,0),(116,.91),(125,.7),(126,0))
    fx += cue('roar',114,65600,.62)*gain((109,0),(115,.56),(121,.33),(126,0))
    fx += cue('scrape',133,957,.75,-.24)*.74
    fx += cue('crash',138,1945,.72,.24)*.62
    fx += cue('crash',145,1945,1.13,-.31)*.52
    fx += cue('iron',153,78600,.91,-.15)*.85
    fx += cue('scrape',153,957,1.31,.24)*.96
    roar = cue('roar',158,11064,1.12,-.05) + cue('roar',159,11064,.76,.08)*.67
    fx += roar*gain((175,1),(182,.78),(188,.4),(192,.08))
    fx += cue('iron',181,78600,.87,.16)*.66
    fx += cue('crash',183,1945,.8)*.45
    rise = .91*np.tanh((music+fx)*1.16)*gain((97,0),(97.12,1),(190,1),(192.99,0))
    original = read(motion / 'derailment-full.wav')
    assert len(original) == 87 * (rate // 24)
    return np.vstack((original*32768/32767,rise))


def encode(*args):
    subprocess.run(['ffmpeg','-v','error','-n',*args],check=True)


def build():
    wav = base.with_suffix('.wav')
    if wav.exists() or not (job / 'up-0192.png').exists():
        raise RuntimeError('Check existing mix and rendered frames')
    write(wav,soundtrack())
    encode('-i',motion/'derailment-full.mp4','-an','-c:v','copy',job/'roll.mp4')
    encode('-framerate','24','-start_number','97','-i',job/'up-%04d.png','-frames:v','96',
           '-vf','setsar=1','-c:v','libx264','-preset','fast','-crf','15','-g','12',
           '-pix_fmt','yuv420p',job/'rise.mp4')
    playlist = job/'sequence.txt'
    playlist.write_text('file roll.mp4\nfile rise.mp4\n',encoding='ascii')
    encode('-f','concat','-i',playlist,'-i',wav,'-map','0:v','-map','1:a','-c:v','copy',
           '-c:a','aac','-b:a','320k','-movflags','+faststart',base.with_suffix('.mp4'))
    encode('-i',wav,'-b:a','320k',base.with_suffix('.mp3'))
    encode('-i',job/'rise.mp4','-filter_complex',
           'fps=24,scale=576:-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];'
           '[b][p]paletteuse=dither=bayer:bayer_scale=3','-loop','0',motion/'rise.gif')


if __name__ == '__main__':
    build()
