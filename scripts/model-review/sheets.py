from pathlib import Path
import subprocess

import sys
boss = '--boss' in sys.argv
stem = 'Black-Mass' if boss else 'Pit-Razor'
folder = 'black-mass-runtime' if boss else 'pit-razor-runtime'

root = Path(__file__).resolve().parents[2]
out = root/'outputs'/folder
work = root/'outputs/disposable'/('black-mass-bake-v1' if boss else 'razor-bake-v1')
reference = out/'source' if boss else root/'outputs/pit-razor-forged'
w,h = (1200,900) if boss else (1080,1080)
assert Path.cwd() == root and out.resolve().is_relative_to(root)
assert work.resolve().is_relative_to(root) and (work/'.keep').is_file()
names = ['front','back','left','right','front-left','front-right','rear-left','rear-right']


def render(inputs,graph,target):
    files = [arg for path in inputs for arg in ('-i',str(path))]
    subprocess.run(['ffmpeg','-loglevel','error','-y',*files,'-filter_complex',graph,
                    '-frames:v','1','-pix_fmt','yuvj444p','-q:v','1',str(target)],check=True)


def label(text,x,color):
    return (f"drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='{text}':"
            f"fontsize=32:fontcolor={color}:x={x}:y=25")


for i,name in enumerate(names):
    title = f"{i+1:02d}    {name.upper().replace('-',' ')}"
    filters = [f'hstack,pad={w*2}:{h+80}:0:80:color=0x1d1b1a',
               label(title,36,'0xeee1d0'),label('BLENDER',w-208,'0xbab4ac'),
               label('REAL-TIME   /   GLB',w+40,'0xff895d'),
               f'drawbox=x={w-2}:y=0:w=4:h=ih:color=0x393430:t=fill']
    render([reference/f'{name}.png',out/f'{name}.png'],
           ','.join(filters),work/f'{name}-pair.jpg')
for i,page in enumerate(('Primary','Diagonal')):
    inputs = [work/f'{name}-pair.jpg' for name in names[i*4:i*4+4]]
    render(inputs,'xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0',out/f'{page}.jpg')
    render(inputs,'vstack=inputs=4,scale=970:-2',out/f'{page}-preview.jpg')
render([work/'front-right-pair.jpg'],'scale=1500:-2',out/f'{stem}-comparison.jpg')
