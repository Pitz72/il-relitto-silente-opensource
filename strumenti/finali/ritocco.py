"""Il ritocco delle anteprime dei finali: il bagliore sulle luci, la grana della pellicola, un poco di vignetta.

    python strumenti/finali/ritocco.py <grezza.png> <uscita.jpg>

Le stesse regole dell'intro (documento 09, §2.4): il bagliore solo sulle luci, una grana fine.
"""
import sys

import numpy as np
from PIL import Image, ImageFilter


def ritocca(da, a, seme=1972):
    img = Image.open(da).convert("RGB")
    x = np.asarray(img).astype(np.float32) / 255.0
    h, w, _ = x.shape
    # il bagliore: solo quello che supera la soglia, sfocato largo, aggiunto piano
    lum = x.max(axis=2, keepdims=True)
    luci = np.clip((lum - 0.55) / 0.45, 0, 1) * x
    alone = Image.fromarray((luci * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w / 90))
    x = x + np.asarray(alone).astype(np.float32) / 255.0 * 0.35
    # la vignetta: i bordi scendono di poco
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    x *= (1.0 - 0.22 * np.clip(r - 0.55, 0, 1) ** 1.5)[..., None]
    # la grana: fine, più visibile nei mezzitoni
    rng = np.random.default_rng(seme)
    grana = rng.normal(0, 1, (h, w, 1)).astype(np.float32)
    grana = np.asarray(Image.fromarray(((grana[..., 0] * 0.5 + 0.5).clip(0, 1) * 255).astype(np.uint8))
                       .filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32)[..., None] / 255.0 - 0.5
    mezzi = 4 * x.mean(axis=2, keepdims=True) * (1 - x.mean(axis=2, keepdims=True))
    x = x + grana * 0.05 * (0.35 + mezzi)
    Image.fromarray((x.clip(0, 1) * 255).astype(np.uint8)).save(a, quality=93)


if __name__ == "__main__":
    ritocca(sys.argv[1], sys.argv[2])
