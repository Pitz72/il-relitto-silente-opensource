"""La voce provvisoria delle scene dei finali: una sintesi vocale di base, finché non arrivano le prese di Leonardo
Tomassetti (il capitolo FI del copione). Serve a dare i tempi alla regia e a far sentire dove cade ogni frase.

    python strumenti/finali/voce_provvisoria.py [--velocita -2] [--solo R1 V4 ...]

Che cosa fa:
  1. legge le battute da `app/src/finali/frasi.ts` (la sola fonte del testo);
  2. le fa dire, una per file, alla voce di sistema di Windows «Microsoft Cosimo» (italiano, maschile), in locale:
     nessun servizio in rete, nessun file scaricato. Di ogni parola segna il secondo in cui comincia;
  3. toglie il silenzio ai due capi e scrive `audio/musica-ia/FP/FP-<sigla>.mp3` (mono, 44,1 kHz);
  4. scrive `app/src/finali/voci.ts`: quanto dura ogni battuta e quando comincia ogni sua parola. La regia ci
     aggancia le immagini («si accende», «rimetto», «si allontana»).

La riga del registro di bordo non si sintetizza: non è di William, che il suo nome non lo dice mai. Nel gioco la dice
il computer di bordo, con la voce di servizio, e la presa c'è già (`audio/musica-ia/SV/`): la scena suona quella
(`REGISTRI_FP` in mondo/musica_file.rs), e qui se ne misurano i tempi (`PRESE_VERE`).

Quando arrivano le prese vere si mettono al posto di questi file e si rifà la tabella dei tempi dalla loro
trascrizione (`strumenti/intro/trascrivi.py` dà le parole con i tempi): la regia non cambia.
"""
import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

RADICE = Path(__file__).resolve().parents[2]
USCITA = RADICE / "audio" / "musica-ia" / "FP"
TABELLA = RADICE / "app" / "src" / "finali" / "voci.ts"
VOCE = "Microsoft Cosimo"

ARG = sys.argv[1:]
VELOCITA = int(ARG[ARG.index("--velocita") + 1]) if "--velocita" in ARG else -2
SOLO = ARG[ARG.index("--solo") + 1:] if "--solo" in ARG else None

SINTESI = r'''
param([string]$Elenco, [string]$Cartella, [string]$Voce, [int]$Velocita)
# PowerShell 7: la sua System.Speech vede anche le voci nuove di Windows («Microsoft Cosimo»); quella di Windows
# PowerShell 5 no. I tempi delle parole arrivano come eventi, che si raccolgono mentre la frase viene detta.
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice($Voce)
$s.Rate = $Velocita
# senza azione: gli eventi restano in coda, in ordine, e si leggono quando la frase è finita (con un'azione
# PowerShell li consegna quando può, e una parte si perdeva)
Register-ObjectEvent -InputObject $s -EventName SpeakProgress -SourceIdentifier parole
$formato = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$frasi = Get-Content -Raw -Encoding UTF8 $Elenco | ConvertFrom-Json
$fuori = @{}
foreach ($f in $frasi) {
  Get-Event -SourceIdentifier parole -ErrorAction SilentlyContinue | Remove-Event
  $s.SetOutputToWaveFile((Join-Path $Cartella ("$($f.id).wav")), $formato)
  $p = $s.SpeakAsync([string]$f.detto)
  while (-not $p.IsCompleted) { Start-Sleep -Milliseconds 25 }
  # gli ultimi eventi arrivano un momento dopo: si aspetta che la coda smetta di crescere
  $prima = -1; $fermi = 0
  while ($fermi -lt 8) {
    Start-Sleep -Milliseconds 50
    $ora = @(Get-Event -SourceIdentifier parole -ErrorAction SilentlyContinue).Count
    if ($ora -eq $prima) { $fermi++ } else { $fermi = 0; $prima = $ora }
  }
  $s.SetOutputToNull()
  $righe = foreach ($e in @(Get-Event -SourceIdentifier parole -ErrorAction SilentlyContinue)) {
    $a = $e.SourceEventArgs
    "{0}`t{1}`t{2}" -f $a.CharacterPosition, $a.AudioPosition.TotalSeconds.ToString("F3", [cultureinfo]::InvariantCulture), $a.Text
  }
  $fuori[$f.id] = ($righe -join "`n")
}
Unregister-Event parole
$fuori | ConvertTo-Json | Set-Content -Encoding UTF8 (Join-Path $Cartella "segni.json")
'''

# Come si dice quello che la sintesi leggerebbe male: la sigla della nave, le iniziali, il cognome. Parola per
# parola, così di ogni parola scritta si sa dove comincia in quello che viene detto.
DETTO = {
    "TSC-1972.": "T S C, diciannove settantadue.",
    "W.": "William",
    "T.": "T",
    "Eriksonn.": "Èriksonn.",
}


# Le battute che hanno già la loro presa vera, e non sono di William: il file (in audio/musica-ia/) e quante parole
# scritte cominciano in ogni tratto di parlato, fra una pausa e l'altra (zero: il tratto continua la parola di prima).
# Di queste si misurano i tempi dal file.
PRESE_VERE = {
    # «Registro di bordo, | TSC- | 1972. | Operatore W. | T. Eriksonn. | Rotta ripresa. | Carico: | nessuno.»
    "V16": {"file": "SV/SV-45-registro-carico-nessuno.mp3", "gruppi": [3, 1, 0, 2, 2, 2, 1, 1]},
}


def frasi():
    js = ("import { FRASI } from './app/src/finali/frasi.ts'; console.log(JSON.stringify(FRASI));")
    r = subprocess.run(["node", "--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", js],
                       cwd=RADICE, capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(r.stdout)


def detto(testo):
    """Quello che la sintesi dice, e a che carattere del detto comincia ogni parola scritta."""
    pezzi, dove, n = [], [], 0
    for p in testo.split():
        come = DETTO.get(p, p)
        dove.append(n)
        pezzi.append(come)
        n += len(come) + 1
    return " ".join(pezzi), dove


def leggi(file):
    with wave.open(str(file), "rb") as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    return sr, x


def misura(f, presa):
    """I tempi di una presa vera: quanto dura il file, e dove comincia ogni parola scritta. I tratti di parlato si
    trovano dal livello, fra una pausa e l'altra; dentro un tratto le parole si dividono il tempo secondo le loro
    lettere (quello che conta per la regia è dove comincia ogni tratto: la penna ci aggancia le righe)."""
    file = RADICE / "audio" / "musica-ia" / presa["file"]
    sr = 16000
    grezzo = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(file), "-ac", "1", "-ar", str(sr),
                             "-f", "s16le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(grezzo, dtype=np.int16).astype(np.float32) / 32768.0
    passo = sr // 100  # un centesimo di secondo
    n = len(x) // passo
    parla = np.sqrt(np.mean(x[: n * passo].reshape(n, passo) ** 2, axis=1) + 1e-12) > 10 ** (-34 / 20)
    # una pausa: almeno 18 centesimi di silenzio; un tratto: almeno 15 di parlato (meno è un rumore)
    tratti, inizio, zitto = [], None, 0
    for i, si in enumerate(parla):
        if si:
            inizio, zitto = (i if inizio is None else inizio), 0
        elif inizio is not None:
            zitto += 1
            if zitto >= 18:
                tratti.append((inizio, i - zitto + 1))
                inizio, zitto = None, 0
    if inizio is not None:
        tratti.append((inizio, n - zitto))
    tratti = [(a / 100, b / 100) for a, b in tratti if b - a >= 15]
    scritte = f["testo"].split()
    if len(tratti) != len(presa["gruppi"]) or sum(presa["gruppi"]) != len(scritte):
        sys.exit(f"{f['id']}: nella presa {presa['file']} i tratti di parlato sono {len(tratti)} ({tratti}), "
                 f"e i gruppi di parole {presa['gruppi']} per {len(scritte)} parole: non tornano")
    tempi, k = [], 0
    for (a, b), quante in zip(tratti, presa["gruppi"]):
        pesi = [max(1, sum(c.isalnum() for c in parola)) for parola in scritte[k:k + quante]]
        fatto = 0
        for peso in pesi:
            tempi.append(round(a + (b - a) * fatto / sum(pesi), 3))
            fatto += peso
        k += quante
    dura = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(file)],
                                capture_output=True, text=True, check=True).stdout)
    print(f"{f['id']:>4}  {dura:6.2f} s  {len(scritte):3d} parole  la presa vera {presa['file']}, {len(tratti)} tratti: "
          + " ".join(f"{a:.2f}" for a, _ in tratti))
    return {"dura": round(dura, 3), "parole": tempi}


def main():
    tutte = frasi()
    scelte = [f for f in tutte if not SOLO or f["id"] in SOLO]
    USCITA.mkdir(parents=True, exist_ok=True)
    # le prese vere si misurano, e la sintesi che ne teneva il posto se ne va
    vere = {f["id"]: misura(f, PRESE_VERE[f["id"]]) for f in scelte if f["id"] in PRESE_VERE}
    for sigla in vere:
        (USCITA / f"FP-{sigla}.mp3").unlink(missing_ok=True)
    scelte = [f for f in scelte if f["id"] not in PRESE_VERE]
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        elenco = tmp / "elenco.json"
        elenco.write_text(json.dumps([{"id": f["id"], "detto": detto(f["testo"])[0]} for f in scelte], ensure_ascii=False), encoding="utf-8")
        (tmp / "sintesi.ps1").write_text(SINTESI, encoding="utf-8-sig")
        subprocess.run(["pwsh", "-NoProfile", "-File", str(tmp / "sintesi.ps1"), "-Elenco", str(elenco), "-Cartella", str(tmp),
                        "-Voce", VOCE, "-Velocita", str(VELOCITA)], check=True)
        segni = json.loads((tmp / "segni.json").read_text(encoding="utf-8-sig"))
        if "--segni" in ARG:
            for f in scelte:
                print(f["id"], "|", " · ".join(" ".join(r.split()) for r in segni[f["id"]].splitlines()))
        tabella = {}
        for f in scelte:
            sr, x = leggi(tmp / f"{f['id']}.wav")
            # il silenzio ai due capi: sotto i −46 dB del picco, con cinque centesimi di margine
            forte = np.flatnonzero(np.abs(x) > 10 ** (-46 / 20) * max(1e-6, np.abs(x).max()))
            da, a = max(0, forte[0] - int(0.05 * sr)), min(len(x), forte[-1] + int(0.12 * sr))
            y = x[da:a]
            y = y / max(1e-6, np.abs(y).max()) * 0.89
            # le parole: quando comincia ognuna, nel file tagliato. La sintesi segna le parole di quello che dice,
            # con il carattere a cui cominciano; la tabella vuole quelle del testo scritto
            righe = [r.split("\t") for r in segni[f["id"]].strip().split("\n") if r.strip()]
            grezzi = sorted((int(r[0]), float(r[1])) for r in righe)
            # la sintesi conta i tempi con il suo orologio: se l'ultima parola cade oltre la fine del file, i
            # tempi si riportano alla durata vera (l'ultima parola comincia prima che il parlato finisca)
            scala = 1.0
            if grezzi and grezzi[-1][1] > forte[-1] / sr - 0.15:
                scala = (forte[-1] / sr - 0.35) / grezzi[-1][1]
            tempi_detto = [(c, max(0.0, t * scala - da / sr)) for c, t in grezzi]
            scritte = f["testo"].split()
            # ogni parola scritta prende il tempo del segno che comincia dove comincia lei nel detto (o del più vicino)
            tempi = []
            for pos in detto(f["testo"])[1]:
                vicino = min(tempi_detto, key=lambda ct: abs(ct[0] - pos)) if tempi_detto else (0, 0.0)
                tempi.append(round(vicino[1], 3))
            for i in range(1, len(tempi)):
                tempi[i] = max(tempi[i], tempi[i - 1])
            assert len(tempi) == len(scritte)
            pcm = tmp / f"{f['id']}-pulita.wav"
            with wave.open(str(pcm), "wb") as w:
                w.setnchannels(1)
                w.setsampwidth(2)
                w.setframerate(sr)
                w.writeframes((y * 32767).astype(np.int16).tobytes())
            mp3 = USCITA / f"FP-{f['id']}.mp3"
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(pcm), "-ar", "44100", "-ac", "1",
                            "-codec:a", "libmp3lame", "-b:a", "80k", str(mp3)], check=True)
            tabella[f["id"]] = {"dura": round(len(y) / sr, 3), "parole": tempi}
            print(f"{f['id']:>4}  {len(y) / sr:6.2f} s  {len(scritte):3d} parole  {len(scritte) / (len(y) / sr):.2f} al secondo")
    # la tabella intera: quello che c'era resta, se si è rifatta solo una parte
    vecchia = {}
    if SOLO and TABELLA.exists():
        testo = TABELLA.read_text(encoding="utf-8")
        vecchia = json.loads(testo[testo.index("= {") + 2: testo.rindex("}") + 1])
    vecchia.update(tabella)
    vecchia.update(vere)
    ordinata = {f["id"]: vecchia[f["id"]] for f in tutte if f["id"] in vecchia}
    corpo = json.dumps(ordinata, ensure_ascii=False, indent=2)
    TABELLA.write_text(
        "// La voce provvisoria delle scene dei finali (strumenti/finali/voce_provvisoria.py, generato: non si ritocca a\n"
        "// mano). Una sintesi di base, «Microsoft Cosimo», finché non arrivano le prese di Leonardo Tomassetti. Per ogni\n"
        "// battuta: quanto dura il suo file (audio/musica-ia/FP/FP-<sigla>.mp3) e quando comincia ogni sua parola, in secondi.\n"
        "// La riga del registro (V16) è la presa vera della voce di servizio, che nel gioco c'è già: i suoi tempi sono misurati.\n"
        f"export const VOCI: Record<string, {{ dura: number; parole: number[] }}> = {corpo};\n",
        encoding="utf-8", newline="\n")
    totale = sum(v["dura"] for v in ordinata.values())
    print(f"scritte {len(tabella)} battute in {USCITA}; tutte insieme durano {totale:.1f} s")


main()
