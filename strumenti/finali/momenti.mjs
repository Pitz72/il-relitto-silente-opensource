// ============================================================================
//  I momenti della scena di un finale per il motore audio (documento 43): gli
//  stessi che la pagina manda quando la scena comincia (`datiPerIlSuono` in
//  app/src/finali/regia.ts). Servono a rendere il suono della scena su file,
//  per il filmato e per le misure:
//    node strumenti/finali/momenti.mjs [V5,V6,V13] [--senza-voce] [--da 189.4] > momenti.json
//    cargo run --release --example rendi_finale -- momenti.json <cartella> [--strati]
//  Il primo argomento: le frasi che ci sono solo in certe partite (di suo le
//  tre del filmato di prova: le tracce, la placca, la promessa a Yusuf).
//  `--tempi` stampa invece la scaletta, da leggere: le inquadrature e le frasi.
// ============================================================================
import { battuteDi } from "../../app/src/finali/frasi.ts";
import { datiPerIlSuono, regia } from "../../app/src/finali/regia.ts";

const arg = process.argv.slice(2);
const varianti = (arg.find((a) => !a.startsWith("--") && !/^[\d.]+$/.test(a)) ?? "V5,V6,V13").split(",").filter(Boolean);
const voce = !arg.includes("--senza-voce");
const da = arg.includes("--da") ? Number(arg[arg.indexOf("--da") + 1]) : 0;
const r = regia(battuteDi(varianti), { voce });
if (arg.includes("--tempi")) {
  const s = (t) => t.toFixed(1).padStart(6);
  console.log(`durata ${s(r.durata)} s (${Math.floor(r.durata / 60)}:${(r.durata % 60).toFixed(1).padStart(4, "0")})`);
  for (const t of r.tratti) {
    console.log(`${s(t.inizio)} –${s(t.fine)}  ${t.ripresa}`);
    for (const d of r.dette.filter((x) => x.ripresa === t.ripresa && x.inizio >= t.inizio && x.inizio < t.fine))
      console.log(`        ${s(d.inizio)} –${s(d.fine)}  ${d.id ?? "—"}  ${d.testo.slice(0, 70)}`);
  }
  console.log(JSON.stringify(r.momenti));
} else {
  console.log(JSON.stringify({ ...datiPerIlSuono(r, { voce }), da }, null, 1));
}
