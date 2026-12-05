"""Mette in un foglio solo le pose di prova di `pugno.py --foglio` (o altre immagini), schiarite per guardarle.

    python strumenti/finali/foglio.py <uscita.jpg> <immagine> [<immagine> ...] [--colonne 3] [--chiaro 1.8]
"""
import sys

from PIL import Image, ImageEnhance

arg = sys.argv[1:]
col = int(arg[arg.index("--colonne") + 1]) if "--colonne" in arg else 3
chiaro = float(arg[arg.index("--chiaro") + 1]) if "--chiaro" in arg else 1.8
file = [a for i, a in enumerate(arg) if not a.startswith("--") and (i == 0 or arg[i - 1] not in ("--colonne", "--chiaro"))]
uscita, immagini = file[0], [Image.open(f).convert("RGB") for f in file[1:]]
w, h = immagini[0].size
righe = (len(immagini) + col - 1) // col
foglio = Image.new("RGB", (w * col, h * righe))
for i, im in enumerate(immagini):
    foglio.paste(ImageEnhance.Brightness(im.resize((w, h))).enhance(chiaro), ((i % col) * w, (i // col) * h))
foglio.save(uscita, quality=88)
print(uscita, foglio.size)
