"""La voce provvisoria in tutto il gioco, per le prove dell'autore: le battute di William che Leonardo Tomassetti non ha
ancora registrato, dette dalla sintesi di Windows («Microsoft Cosimo», in locale). L'autore, 8 dicembre 2026: «A me
aiuterebbe tanto».

    python strumenti/audio/voce_provvisoria_gioco.py <cartella della musica da fare>

Fa una cartella da dare all'eseguibile con RELITTO_MUSICA: i file di `audio/musica-ia/` (collegamenti fisici, non
occupano altro spazio; se l'altro disco non li permette, copie), la voce provvisoria delle scene dei finali compresa, e
in `WI/` una sintesi per ogni sigla di `prese_william.rs` che non ha la sua presa. In `audio/musica-ia/WI/` non scrive
niente: lì stanno solo le prese vere, e le sintesi non si distribuiscono. Rifatta, la cartella tiene le sintesi dello
stesso testo e sostituisce quelle di cui è arrivata la presa.

Il gioco chiede la voce soltanto ai pezzi scritti in `app/src/motore/racconto.json`, e lì ci sono le prese vere. Per
sentire le altre serve un eseguibile fatto con la tabella intera, che lo strumento scrive nella cartella:

    RELITTO_RACCONTO=<cartella>/racconto.json npm --prefix app run tauri build -- --no-bundle

(solo per le copie di prova: l'eseguibile da pubblicare si fa senza RELITTO_RACCONTO). Una battuta con un'altra voce in
mezzo suona intera, in una volta sola.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from voce_william import DI_WILLIAM, parole

RADICE = Path(__file__).resolve().parents[2]
MUSICA = RADICE / "audio" / "musica-ia"
VOCE, VELOCITA = "Microsoft Cosimo", -1
# quello che la sintesi leggerebbe male
DETTO = [("TSC-1972", "T S C diciannove settantadue"), ("W. T. Eriksonn", "William T Èriksonn"), ("L.V.", "elle vi"), ("…", "... ")]
SINTESI = r'''
param([string]$Elenco, [string]$Cartella, [string]$Voce, [int]$Velocita)
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice($Voce)
$s.Rate = $Velocita
$formato = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
foreach ($f in (Get-Content -Raw -Encoding UTF8 $Elenco | ConvertFrom-Json)) {
  $s.SetOutputToWaveFile((Join-Path $Cartella "$($f.id).wav"), $formato)
  $s.Speak([string]$f.detto)
  $s.SetOutputToNull()
}
'''


def detto(testo):
    for a, b in DETTO:
        testo = testo.replace(a, b)
    return re.sub(r"\s+", " ", testo).strip()


def collega(da, a):
    a.parent.mkdir(parents=True, exist_ok=True)
    a.unlink(missing_ok=True)
    try:
        os.link(da, a)
    except OSError:
        shutil.copy2(da, a)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    uscita = Path(sys.argv[1]).resolve()
    if uscita == MUSICA or MUSICA in uscita.parents:
        sys.exit("La cartella non può stare in audio/musica-ia/")
    tabella = json.loads((RADICE / "app/src/motore/racconto.json").read_text(encoding="utf-8"))
    con_presa = {z["id"]: z for z in tabella["pezzi"]}
    testi, pezzi = {}, []
    for c in json.loads((RADICE / "doppiaggio/william/copione.json").read_text(encoding="utf-8"))["capitoli"]:
        for b in c["blocchi"]:
            for p in b["prese"]:
                for z in p["pezzi"]:
                    testi[z.get("id", p["id"])] = z["william"]
                    dette = [parole(s[1]) for s in z["segmenti"] if s[0] in DI_WILLIAM and parole(s[1])]
                    if "id" in z and dette:
                        pezzi.append(con_presa.get(z["id"]) or {"id": z["id"], "file": z.get("uguale", z["id"]), "tipo": p["tipo"], "parti": dette})
    sigle = re.findall(r'\("([^"]+)", "([^"]+)"\)', (RADICE / "app/src-tauri/src/mondo/prese_william.rs").read_text(encoding="utf-8"))

    veri = 0
    for f in MUSICA.glob("*/*.mp3"):
        collega(f, uscita / f.parent.name / f.name)
        veri += 1
    fatte_file = uscita / "sintesi.json"
    fatte = json.loads(fatte_file.read_text(encoding="utf-8")) if fatte_file.exists() else {}
    impronta = lambda s: hashlib.sha256(f"{VOCE}{VELOCITA}{detto(testi[s])}".encode()).hexdigest()[:16]
    # (una parte di una presa divisa, `-p1`, non ha un testo suo: se manca, resta muta)
    mancano = [(s, n) for s, n in sigle if not (MUSICA / "WI" / n).exists() and re.search(r"\w", detto(testi.get(s, "")))]
    da_fare = [(s, n) for s, n in mancano if fatte.get(s) != impronta(s) or not (uscita / "WI" / n).exists()]
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        if da_fare:
            (tmp / "elenco.json").write_text(json.dumps([{"id": s, "detto": detto(testi[s])} for s, _ in da_fare], ensure_ascii=False), encoding="utf-8")
            (tmp / "sintesi.ps1").write_text(SINTESI, encoding="utf-8-sig")
            subprocess.run(["pwsh", "-NoProfile", "-File", str(tmp / "sintesi.ps1"), "-Elenco", str(tmp / "elenco.json"),
                            "-Cartella", str(tmp), "-Voce", VOCE, "-Velocita", str(VELOCITA)], check=True)

        def comprimi(x):
            s, n = x
            # senza il silenzio ai due capi, al livello delle prese vere (−20/−21 LUFS)
            via = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05"
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(tmp / f"{s}.wav"), "-af",
                            f"{via},areverse,{via},areverse,loudnorm=I=-21:TP=-3:LRA=11", "-ar", "44100", "-ac", "1",
                            "-c:a", "libmp3lame", "-b:a", "80k", str(uscita / "WI" / n)], check=True)

        with ThreadPoolExecutor(8) as ex:
            list(ex.map(comprimi, da_fare))
    fatte_file.write_text(json.dumps({s: impronta(s) for s, _ in mancano}, indent=1), encoding="utf-8", newline="\n")
    tabella = {"nota": "La voce provvisoria: solo per le copie di prova.", "impronta_fav": tabella["impronta_fav"], "pezzi": pezzi, "muti": []}
    (uscita / "racconto.json").write_text(json.dumps(tabella, ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
    print(f"{veri} file veri; {len(mancano)} battute con la voce provvisoria ({len(da_fare)} rifatte adesso)")


if __name__ == "__main__":
    main()
