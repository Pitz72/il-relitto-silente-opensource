// ============================================================================
//  Il rapporto di `eseguibile.mjs` letto accanto alla regia (documento 43, §28).
//  La regia si ricostruisce dalle frasi viste a schermo, con le stesse funzioni
//  dell'app; per ogni finale dice: quali frasi non sono state riconosciute, di
//  quanto le frasi viste si scostano da quelle della regia, i fotogrammi al
//  secondo, il suono (errori del flusso, il buco più lungo, il livello con una
//  frase in basso e senza: se la voce si sente davvero la differenza è di una
//  decina di decibel), e inquadratura per inquadratura i fotogrammi lunghi che
//  ci cadono, con la salita dal nero di quell'inquadratura (un fotogramma lungo
//  nel nero non si vede).
//    node strumenti/finali/tratti.mjs <rapporto.json> [--voce]
//  --voce: il giro era con la voce di William (`--musica` in eseguibile.mjs): i
//  tempi della regia sono quelli della voce e non quelli della lettura.
// ============================================================================
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RADICE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const [FILE, ...altro] = process.argv.slice(2);
if (!FILE) {
  console.error("node strumenti/finali/tratti.mjs <rapporto.json> [--voce]");
  process.exit(2);
}
const imp = (p) => import(pathToFileURL(join(RADICE, p)).href);
const { FRASI } = await imp("app/src/finali/frasi.ts");
const { regia } = await imp("app/src/finali/regia.ts");
const conVoce = altro.includes("--voce");
const liscia = (x) => x.replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const perTesto = new Map(FRASI.map((f) => [liscia(f.testo), f.id]));
const mediana = (v) => (v.length ? [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] : NaN);

const rapporto = JSON.parse(readFileSync(FILE, "utf8"));
console.log(`${rapporto.versione ?? ""} · finestra ${rapporto.finestra ?? "?"} · volume ${rapporto.volume} · errori della pagina ${rapporto.errori?.length ?? 0} · avvisi ${rapporto.avvisi?.length ?? 0}`);
let lunghi = 0, nelNero = 0;
for (const F of rapporto.finali) {
  if (!F.frasi || !F.fotogrammi) {
    console.log(`\nposto ${F.posto}: ${F.esito}${F.errore ? " · " + F.errore : ""}`);
    continue;
  }
  const battute = F.frasi.map((x) => ({ id: perTesto.get(liscia(x.testo)) ?? null, testo: x.testo }));
  const ignote = battute.filter((b) => b.id === null).map((b) => b.testo);
  const R = regia(battute, { voce: conVoce, apertura: "stiva", chiusa: "carta-stelle" });
  const scarti = F.frasi.map((x, i) => (R.dette[i] ? x.t - R.dette[i].pieno : null)).filter((x) => x !== null);
  const medio = scarti.reduce((a, b) => a + b, 0) / Math.max(1, scarti.length);
  console.log(
    `\nposto ${F.posto} · ${F.finale ?? "?"} · ${F.esito} · scena ${F.scena_s} s (la regia ricostruita ${R.durata.toFixed(1)} s) · pronta in ${((F.pronta_ms ?? 0) / 1000).toFixed(1)} s · ` +
      `${F.frasi.length} frasi (scarto medio ${medio >= 0 ? "+" : ""}${medio.toFixed(2)} s)${ignote.length ? " · NON riconosciute: " + JSON.stringify(ignote) : ""} · dopo: ${F.dopo ?? "?"}`,
  );
  const f = F.fotogrammi;
  console.log(`  fotogrammi: ${f.al_secondo} al secondo; il più lungo ${f.massimo_ms} ms; oltre 34, 50 e 100 ms: ${f.oltre34}, ${f.oltre50}, ${f.oltre100}`);
  if (F.audio) console.log(`  suono: errori del flusso ${F.audio.errori_flusso}, il buco più lungo ${F.audio.buco_massimo_ms} ms, lavoro medio ${(F.audio.cpu_media * 100).toFixed(1)} % e massimo ${(F.audio.cpu_massima * 100).toFixed(1)} %`);
  if (F.livelli?.length) {
    const con = F.livelli.filter((x) => x[2]).map((x) => x[1]), senza = F.livelli.filter((x) => !x[2]).map((x) => x[1]);
    console.log(`  voce di William: ${F.voce_di_william ? "i file ci sono" : "i file non ci sono (le frasi si leggono)"} · livello con una frase in basso ${mediana(con).toFixed(1)} dB, senza ${mediana(senza).toFixed(1)} dB`);
  }
  for (const t of R.tratti) {
    const qui = f.lunghi.filter(([s]) => s >= t.inizio && s < t.fine);
    for (const [s] of qui) {
      lunghi += 1;
      if (t.entra > 0 && s - t.inizio < t.entra * 0.5) nelNero += 1;
    }
    console.log(
      `  ${t.ripresa.padEnd(10)} ${t.inizio.toFixed(2).padStart(7)} → ${t.fine.toFixed(2).padStart(7)}` +
        (t.entra > 0 ? `  sale dal nero in ${t.entra.toFixed(1)} s` : "") +
        (qui.length ? `   LUNGHI: ${qui.map(([s, ms]) => `${ms} ms a +${(s - t.inizio).toFixed(2)} s`).join(", ")}` : ""),
    );
  }
}
console.log(`\nfotogrammi oltre i 50 ms: ${lunghi}; nella prima metà di una salita dal nero: ${nelNero}`);
