from __future__ import annotations

import argparse
import html
from pathlib import Path

ANGLES = range(0, 360, 45)


def views(pattern: str) -> list[Path]:
    if pattern.count("{angle}") != 1:
        raise ValueError("Provide one {angle} in each filename pattern")
    paths = []
    for angle in ANGLES:
        path = Path(pattern.replace("{angle}", str(angle))).resolve(strict=True)
        if not path.is_file() or path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            raise ValueError(f"Expected a local raster view at {path}")
        if path in paths:
            raise ValueError(f"Repeated view at {angle} degrees")
        paths.append(path)
    return paths


def report(source: str, candidate: str) -> str:
    originals, drafts = views(source), views(candidate)
    if set(originals) & set(drafts):
        raise ValueError("Provide two separate sets of the same subject")
    panels = []
    for angle, before, after in zip(ANGLES, originals, drafts):
        a, b = (html.escape(p.as_uri(), quote=True) for p in (before, after))
        panels.append(
            f'<section><h2>{angle}°</h2><div class="pair">'
            f'<div><img src="{a}" alt="Source {angle} degrees"></div>'
            f'<div><img src="{b}" alt="Candidate {angle} degrees"></div>'
            f'</div><p role="status"></p></section>'
        )
    return PAGE.replace("<!--panels-->", "\n".join(panels))


PAGE = """<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Turntable review</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#131518;color:#fafafa;font:1rem system-ui;--spacing:10%}
header,.pair{display:flex;gap:12px}
header{flex-wrap:wrap;align-items:center;justify-content:center;position:sticky;top:0;background:#171b20f5;z-index:2;padding:1rem;border-bottom:1px solid #474e58}
section{margin:0 auto;width:min(1440px,96%)}
h2{font-size:1.15rem;font-variant-numeric:tabular-nums}
.pair{position:relative;align-items:start}
.pair div{position:relative;flex:1;min-width:0;background:#33363a}
img{display:block;width:100%;height:auto}
div div:after{content:'';position:absolute;inset:0;pointer-events:none;
background:linear-gradient(90deg,#6bdcd488 1px,transparent 1px),linear-gradient(#6bdcd488 1px,transparent 1px);
background-size:var(--spacing) var(--spacing);box-shadow:inset 0 0 0 1px #6bdcd488}
body.clean div div:after{display:none}
body.stack .valid .pair{display:block;margin:auto;max-width:min(100%,85vh)}
body.stack .valid div div+div{position:absolute;inset:0;opacity:var(--blend,.5)}
p{color:#ffb49a;font-weight:600}
input{accent-color:#6bdcd4;vertical-align:middle}
</style>
<header><strong>Source → Candidate</strong>
<label><input id="grid" type="checkbox" checked> Grid</label>
<label>Cells <select id="cells"><option>5</option><option selected>10</option><option>20</option></select></label>
<label><input id="stack" type="checkbox"> Overlay</label>
<label>Candidate <input id="mix" type="range" min="0" max="100" value="50" disabled></label>
</header>
<main><!--panels--></main>
<script>
const body = document.body
const control = id => document.getElementById(id)
function update(){
  body.classList.toggle('clean', !control('grid').checked)
  body.classList.toggle('stack', control('stack').checked)
  body.style.setProperty('--spacing', 100 / control('cells').value + '%')
  body.style.setProperty('--blend', control('mix').value / 100)
  control('mix').disabled = !control('stack').checked
}
document.querySelector('header').addEventListener('input', update)
update()
for (const section of document.querySelectorAll('section')){
  const [a,b] = section.querySelectorAll('img')
  Promise.all([a.decode(),b.decode()]).then(() => {
    if (a.naturalWidth !== b.naturalWidth || a.naturalHeight !== b.naturalHeight){
      section.querySelector('p').textContent = 'Dimensions differ. Match both camera frames before overlay.'
    } else section.classList.add('valid')
  }).catch(() => {section.querySelector('p').textContent = 'Missing or unreadable view.'})
}
</script></html>
"""


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True)
    parser.add_argument("--candidate", required=True)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    if args.output.suffix.lower() != ".html":
        parser.error("Choose a new .html file for private review")
    try:
        page = report(args.source, args.candidate)
        with args.output.open("x", encoding="utf-8") as file:
            file.write(page)
    except (ValueError, OSError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
