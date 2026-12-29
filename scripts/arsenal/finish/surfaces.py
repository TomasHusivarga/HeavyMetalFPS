from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[3]
FOLDER = ROOT / ".runtime/disposable/roadie/cast"


def surface(name, size, seed):
    rng = np.random.default_rng(seed)
    y, x = np.indices((size, size), dtype=np.float32) / size

    def noise(u, v=None):
        v = v or u
        cells = rng.normal(0, 1, (v, u)).astype("f")
        return cv2.remap(cells, x * u, y * v, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)

    def smooth(value, a, b):
        t = np.clip((value - a) / (b - a), 0, 1)
        return t * t * (3 - 2 * t)

    micro = noise(size)
    grain = noise(167)
    pits = smooth(micro * 0.26 + grain + 0.42 * noise(30), 1.48, 2.45)
    broad = 0.56 * noise(7) + 0.37 * noise(15) + 0.28 * noise(41)
    clouds = broad + 0.16 * noise(117)
    grit = np.zeros_like(y)
    if name == "plate":
        for _ in range(580):
            a, b = rng.integers(0, size, 2).tolist()
            dx = rng.integers(-37, 45).item()
            dy = rng.integers(4, 76).item()
            cv2.line(grit, (a, b), (a + dx, b + dy), rng.uniform(0.14, 1.05), 1)
        oxide = smooth(clouds + grain * 0.14, 0.4, 1.5)
        score = 0.067 * noise(29, 151) + 0.074 * noise(178, 8)
        height = broad * 0.94 + score - pits * 0.99 - grit * 0.91 + 0.026 * micro
        height += oxide * (0.24 * grain + 0.47 * noise(83))
        brightness = 0.90 + score * 0.33 + 0.027 * micro - 0.38 * pits + 0.17 * grit
        rough = 0.39 + 0.08 * clouds + 0.29 * oxide - 0.21 * grit + score * 0.62
        metal = 0.9 - oxide * 0.57
        stain = oxide
        dye = (0.19, 0.51, 0.65)
    elif name == "thread":
        u = np.sin(np.pi * 186 * x)
        v = np.cos(np.pi * 192 * y)
        weave = np.maximum(0, u * v)
        height = weave * 0.38 + micro * 0.084 + 0.83 * broad
        brightness = 0.74 + 0.25 * weave + micro * 0.035 - pits * 0.1
        rough = 0.74 + 0.11 * clouds
        metal = y * 0
        stain = smooth(clouds, 0.07, 1.62)
        dye = (0.38, 0.6, 0.61)
    elif name == "hide":
        veins = smooth(np.abs(noise(6) * 0.8 + noise(19) * 0.23 + noise(43) * 0.048), 0.10, 0.007)
        wrinkles = smooth(np.abs(noise(35, 18) + noise(83) * 0.06), 0.22, 0.015)
        height = 0.73 * clouds + grain * 0.087 - 0.24 * wrinkles + veins * 0.32 - pits * 0.45
        brightness = 0.88 + micro * 0.024 + 0.083 * clouds - 0.29 * pits - 0.15 * wrinkles
        rough = 0.48 - clouds * 0.09 + 0.07 * grain - 0.11 * veins
        metal = y * 0
        stain = smooth(clouds + 0.34 * veins, 0.12, 1.42)
        dye = (0.19, 0.51, 0.46)
    else:
        phase = np.pi * 2 * (51 * x + 0.26 * np.sin(y * np.pi * 4) + 0.39 * noise(8, 3))
        fibers = (1 - np.abs(np.sin(phase))) ** 2.4
        grain = noise(89, 11)
        vein = smooth(np.abs(noise(6) + noise(14) * 0.28), 0.15, 0)
        height = clouds * 0.87 + 0.36 * grain - 0.38 * fibers + 0.045 * micro + 0.44 * vein
        brightness = 0.9 + 0.089 * grain - 0.28 * fibers - 0.12 * pits + 0.043 * micro
        rough = 0.32 + grain * 0.054 + 0.06 * clouds + 0.15 * fibers - 0.15 * vein
        metal = y * 0
        stain = smooth(clouds + 0.39 * vein, -0.37, 1.5)
        dye = (0.27, 0.62, 0.66)
    height = cv2.GaussianBlur(height, (3, 3), 0.54)
    a, b = (np.roll(height, -1, axis) - np.roll(height, 1, axis) for axis in (1, 0))
    scale = np.sqrt(a * a + b * b + 1)
    normal = np.stack([-a / scale, b / scale, 1 / scale], axis=-1) * 0.5 + 0.5
    albedo = np.stack([brightness * (1 - c * stain) for c in dye], axis=-1)
    finish = np.stack([np.ones_like(rough), np.clip(rough, 0.14, 0.95), metal], axis=-1)
    for channel, value in (("normal", normal), ("finish", finish), ("albedo", albedo)):
        rgb = (np.clip(value, 0, 1) * 255 + 0.5).astype("uint8")
        ok = cv2.imwrite(
            str(FOLDER / f"{name}-{channel}.jpg"), rgb[:, :, ::-1],
            [cv2.IMWRITE_JPEG_QUALITY, 93, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444],
        )
        if not ok:
            raise OSError(channel)


if __name__ == "__main__":
    assert Path.cwd() == ROOT and (FOLDER.parent / ".keep").exists()
    cv2.setNumThreads(2)
    for index, key in enumerate(["plate", "hide", "thread", "sinew"]):
        surface(key, 768 if key in {"plate", "hide"} else 512, 579 + index)
