"""La penna della riga del registro (43, §6): i glifi di un carattere a tratto unico, di quelli fatti per i plotter,
portati in `app/src/finali/penna.ts`. La scena li traccia tratto dopo tratto, e si vede la penna che scrive.

    python strumenti/finali/penna.py [percorso di HersheyScript1.svg]

Il carattere è «Hershey Script 1-stroke», nella conversione in SVG di Windell H. Oskay che Inkscape installa fra
le sue estensioni (`share/inkscape/extensions/svg_fonts/HersheyScript1.svg`). I caratteri Hershey si possono usare
per qualunque scopo, a patto di distribuire con i dati i riconoscimenti (scritti in testa al file generato e in
`grafica/LICENZE.md`) e di non convertirli nel formato dell'NTIS statunitense.
Di ogni glifo si tengono l'avanzamento e i tratti (le spezzate), nelle unità del carattere (1000 per corpo, la y in
su). Solo i segni che servono alle righe del registro e poco più: le lettere, le cifre, la punteggiatura.
"""
import re
import sys
from pathlib import Path
from xml.etree import ElementTree

RADICE = Path(__file__).resolve().parents[2]
FONTE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("C:/Program Files/Inkscape/share/inkscape/extensions/svg_fonts/HersheyScript1.svg")
USCITA = RADICE / "app" / "src" / "finali" / "penna.ts"
SEGNI = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;-'!?()"


def tratti(d):
    """Le spezzate di un percorso fatto solo di M e L."""
    fuori, ora = [], None
    for comando, x, y in re.findall(r"([ML])\s*(-?[\d.]+)\s+(-?[\d.]+)", d or ""):
        if comando == "M":
            ora = []
            fuori.append(ora)
        ora.extend([round(float(x)), round(float(y))])
    return [t for t in fuori if len(t) >= 4]


def main():
    ns = {"s": "http://www.w3.org/2000/svg"}
    radice = ElementTree.parse(FONTE).getroot()
    glifi = {}
    for g in radice.iterfind(".//s:glyph", ns):
        u = g.get("unicode")
        if u and len(u) == 1 and u in SEGNI:
            glifi[u] = (round(float(g.get("horiz-adv-x", "378"))), tratti(g.get("d")))
    mancano = [c for c in SEGNI if c not in glifi]
    assert not mancano, f"nel carattere mancano: {mancano}"
    righe = []
    for c in SEGNI:
        avanza, tt = glifi[c]
        chiave = '"\\""' if c == '"' else f'"{c}"'
        righe.append(f"  {chiave}: {{ a: {avanza}, t: [{', '.join('[' + ','.join(map(str, t)) + ']' for t in tt)}] }},")
    USCITA.write_text(
        "// I glifi della penna del registro di bordo (strumenti/finali/penna.py, generato: non si ritocca a mano).\n"
        "// Il carattere è «Hershey Script 1-stroke». Riconoscimenti, da distribuire con questi dati:\n"
        "//   - The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U. S. National\n"
        "//     Bureau of Standards.\n"
        "//   - The format of the Font data in this distribution was originally created by James Hurt, Cognition, Inc.,\n"
        "//     900 Technology Park Drive, Billerica, MA 01821 (mit-eddie!ci-dandelion!hurt).\n"
        "//   - Converted to SVG fonts in 2019 by Windell H. Oskay, www.evilmadscientist.com.\n"
        "// `a`: di quanto avanza la penna dopo il glifo; `t`: i tratti, ognuno una spezzata x0,y0,x1,y1… nelle unità\n"
        "// del carattere (1000 per corpo, la y in su; l'occhio delle minuscole è alto 300, le maiuscole 660).\n"
        "export const CORPO = 1000;\n"
        "export const PENNA: Record<string, { a: number; t: number[][] }> = {\n" + "\n".join(righe) + "\n};\n",
        encoding="utf-8", newline="\n")
    print(f"{len(SEGNI)} glifi in {USCITA} ({USCITA.stat().st_size / 1000:.0f} kB)")


main()
