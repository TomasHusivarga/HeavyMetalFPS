from functools import partial

import numpy as np

from mix_derailment import hit, motion, rate, read, root, write
from mix_black_mass_recoil import encode


step = rate // 24
length = 183 * step
frames = 1 + np.arange(length) / step
cue = partial(hit, length=length, first=1)
base = motion / 'full-run'
job = root / 'outputs/disposable'


def gain(*points):
    return np.interp(frames, *zip(*points))[:,None]


def score():
    music = read(motion/'music/recoil/music-6s-e187aa1a8d5e.wav')
    # Repeat four beats, crossing just before the matching guitar attacks.
    cut = int(3.47*rate)
    repeat = 2*rate
    fade = int(.03*rate)
    mix = np.linspace(0,1,fade)[:,None]
    cross = music[cut-fade:cut]*(1-mix) + music[cut-repeat-fade:cut-repeat]*mix
    intro = music[:11*step][::-1]
    track = np.vstack((intro,music[:cut-fade],cross,music[cut-repeat:]))[:length]
    return track*gain((1,.9),(11,2.4),(29,2.18),(30,1.3),(38,1.6),(60,1.73),
                      (94,1.45),(105,1.78),(119,1.49),(135,1.83),(157,1.57),(179,1.94))


def soundtrack():
    fx = np.zeros((length,2))
    for frame,pan,speed in [(1,.18,1.39),(8,-.25,1.26),(14,.22,1.44),(20,-.13,1.25),(25,.1,1.03)]:
        fx += .36*cue('crash',frame,1945,speed,pan)*gain((frame,1),(frame+5,0))
    fx += cue('roar',10,11064,.82,-.1)*gain((8,.6),(22,.9),(30,.2),(39,0))
    fx += 1.21*cue('shot',30,3110)*gain((31,1),(36,.53),(44,0))
    fx += 1.05*cue('crash',36,1945,.91,-.16) + .57*cue('crash',36.4,1945,.58)
    fx += .75*cue('scrape',38,957,.89,-.22) + .91*cue('iron',44,78600,.85,.21)
    fx += .51*cue('crash',45,1945,1.09,.19)
    fx += cue('roar',55,66800,.67,.06)*gain((46,0),(55,.57),(66,.45),(74,0))
    fx += .45*cue('crash',62,1945,1.23,-.27) + .57*cue('scrape',65,957,1.04,-.26)
    fx += .79*cue('iron',76,78600,.76,-.07)
    for frame,pan,speed in [(94,-.32,1.12),(119,.41,.92)]:
        fx += .78*cue('crash',frame,1945,speed,pan)
        fx += cue('iron',frame,117800,speed,pan)*gain((frame-.35,0),(frame,1.12))
    fx += .69*cue('scrape',101,957,.82,-.17)
    fx += .47*cue('crash',126,1945,.68)
    fx += cue('roar',130,68200,.75)*gain((122,0),(130,.57),(140,.37),(147,0))
    fx += .77*cue('iron',143,78600,.83,.16)
    fx += .7*cue('scrape',152,957,1.13,.24)
    fx += .47*cue('iron',157,117800,.87,-.33)*gain((156,0),(157,1))
    fx += cue('roar',155,11064,.86)*gain((152,0),(160,.93),(172,.78),(183,.22))
    fx += .52*cue('crash',174,1945,.87)
    return .9*np.tanh((score()+fx)*1.12)*gain((1,0),(1.2,1),(180,1),(183.99,0))


def build():
    wav = base.with_suffix('.wav')
    if wav.exists():
        raise FileExistsError(wav)
    sections = [(1,9,'full-run/run'),(10,52,'recoil/fall'),(53,75,'full-run/run'),(76,183,'brace/push')]
    inputs = []
    for first,last,prefix in sections:
        for f in range(first,last+1):
            path = job/f'{prefix}-{f:04d}.png'
            if not path.is_file():
                raise FileNotFoundError(path)
        inputs.extend(['-framerate','24','-start_number',str(first),'-t',str((last-first+1)/24),
                       '-i',job/f'{prefix}-%04d.png'])
    write(wav,soundtrack())
    encode(*inputs,'-i',wav,'-filter_complex','[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0,setsar=1[v]',
           '-map','[v]','-map','4:a','-r','24','-c:v','libx264','-preset','fast','-crf','15',
           '-g','12','-pix_fmt','yuv420p','-c:a','aac','-b:a','320k','-movflags','+faststart',
           base.with_suffix('.mp4'))


if __name__ == '__main__':
    build()
