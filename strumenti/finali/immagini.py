"""Le immagini di «Vivi» per il gioco: dai fotogrammi resi in Blender (`pugno.py`, `ripiano.py`) ai file che la
scena carica (`app/public/finali/vivi/`).

    python strumenti/finali/immagini.py [--solo pugno|fermi]

Che cosa fa a ogni immagine: il bagliore sulle luci (le spie sfocate dietro la mano, il verde del seme), e
nient'altro. La grana e la vignetta le mette la scena, dal vivo, uguali per tutte le inquadrature.
  - `uscita/pugno/0000…0120.png`  →  `pugno/000…120.webp`  (il pugno che si apre: 121 fotogrammi, quattro secondi)
  - le immagini grandi della mano aperta e del ripiano, spente e accese  →  `mano-*.webp`, `ripiano-*.webp`
    (il battito verde lo fa la scena, posando l'accesa sulla spenta)
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

RADICE = Path(__file__).resolve().parents[2]
DA = RADICE / "strumenti" / "finali" / "uscita"
A = RADICE / "app" / "public" / "finali" / "vivi"
ARG = sys.argv[1:]
SOLO = ARG[ARG.index("--solo") + 1] if "--solo" in ARG else None


def col_bagliore(file):
    """L'immagine con il bagliore sulle sue luci: solo quello che supera la soglia, sfocato largo, aggiunto piano
    (la stessa regola del ritocco delle anteprime, `ritocco.py`)."""
    img = Image.open(file).convert("RGB")
    x = np.asarray(img).astype(np.float32) / 255.0
    w = x.shape[1]
    lum = x.max(axis=2, keepdims=True)
    luci = np.clip((lum - 0.55) / 0.45, 0, 1) * x
    alone = Image.fromarray((luci * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w / 90))
    x = x + np.asarray(alone).astype(np.float32) / 255.0 * 0.35
    return Image.fromarray((x.clip(0, 1) * 255).astype(np.uint8))


def main():
    (A / "pugno").mkdir(parents=True, exist_ok=True)
    peso = 0
    if SOLO in (None, "pugno"):
        fotogrammi = sorted((DA / "pugno").glob("[0-9][0-9][0-9][0-9].png"))
        for f in fotogrammi:
            a = A / "pugno" / f"{int(f.stem):03d}.webp"
            col_bagliore(f).save(a, "WEBP", quality=90, method=6)
            peso += a.stat().st_size
        print(f"pugno: {len(fotogrammi)} fotogrammi")
    if SOLO in (None, "fermi"):
        for da, a in (("fermo-aperto-spento.png", "mano-spenta.webp"), ("fermo-aperto-acceso.png", "mano-accesa.webp"),
                      ("ripiano-spento.png", "ripiano-spento.webp"), ("ripiano-acceso.png", "ripiano-acceso.webp")):
            col_bagliore(DA / da).save(A / a, "WEBP", quality=96, method=6)
            peso += (A / a).stat().st_size
            print(a, Image.open(A / a).size)
    print(f"in tutto {peso / 1e6:.1f} MB in {A}")


main()
