from functools import partial
import subprocess
import sys

import numpy as np

from mix_derailment import hit, rate, root, write

job = root/'outputs/disposable/razor-rush'
out = root/'outputs/pit-razor-rush'
length = 156*rate//24
frames = 1+np.arange(length)*24/rate
cue = partial(hit, length=length, first=1)


def gain(*keys):
    return np.interp(frames,*zip(*keys))[:,None]


def mix():
    fx = np.zeros((length,2))
    fx += cue('roar',4,45100,.55,-.16)*gain((1,0),(6,.23),(18,.16),(28,0))
    fx += cue('iron',26,78600,.88,-.25)*gain((16,0),(24,.32),(32,.41),(38,0))
    fx += cue('roar',33,13750,1.21,.06)*gain((30,0),(36,.26),(47,.55),(54,.15),(63,0))
    fx += cue('scrape',40,957,1.24,-.26)*gain((40,.39),(47,.24),(53,0))
    for i,f in enumerate((46,53,60,67,74,81,88,95)):
        side = (-1)**i
        env = gain((f-.25,0),(f,.24+i*.054),(f+2,.16+i*.023),(f+6,0))
        fx += cue('crash',f,1945,1.39+side*.12-i*.031,side*.18)*env
        fx += cue('iron',f+.35,78600,1.3+side*.18,-side*.22)*env*.52
    fx += cue('roar',82,40500,1.22)*gain((66,0),(75,.28),(89,.44),(98,.95),(100,0))
    fx += cue('shot',100,3110)*gain((99,0),(99.96,1.55),(103,1.29),(112,.62),(118,0))
    fx += cue('crash',100.6,1945,.72,-.08)*gain((100,0),(100.6,.88),(107,.47),(118,0))
    fx += cue('roar',105,78600,.63,.24)*gain((101,0),(104,.52),(110,.34),(118,0))
    fx += cue('iron',119,78600,.95,-.35)*gain((117,0),(119,1.08),(135,.47),(146,0))
    fx += cue('scrape',119,957,.89,-.21)*gain((118,0),(119,.88),(139,.39),(150,0))
    fx += .94*cue('crash',122,1945,.81,.21)+.52*cue('crash',122.6,1945,.52,-.12)
    fx += .49*cue('crash',129,1945,1.21,.08)
    fx += cue('iron',135,117800,.78,.28)*gain((130,0),(134,.62),(139,.2))
    for delay,amount in ((.058,.12),(.119,.09),(.221,.045)):
        n = round(delay*rate)
        fx[n:] += fx[:-n,::-1]*amount
    master = .91*np.tanh(fx*1.52)*gain((1,0),(3,1),(150,1),(156.99,0))
    write(job/'foley.wav',master)


if __name__=='__main__':
    assert (job/'.keep').exists()
    mix()
    if '--encode' in sys.argv:
        assert all((job/f'rush-{f:04d}.png').is_file() for f in range(1,157))
        subprocess.run(['ffmpeg','-v','error','-n','-framerate','24','-start_number','1',
                        '-i',str(job/'rush-%04d.png'),'-i',str(job/'foley.wav'),
                        '-c:v','libx264','-preset','medium','-crf','15',
                        '-pix_fmt','yuv420p','-c:a','aac','-b:a','256k','-movflags','+faststart',
                        str(out/'pit-razor-rush.mp4')],check=True)
