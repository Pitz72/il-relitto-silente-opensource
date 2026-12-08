// ============================================================================
//  I momenti della scena di un finale per il motore audio (documento 43): gli
//  stessi che la pagina manda quando la scena comincia (`datiPerIlSuono` in
//  app/src/finali/regia.ts). Servono a rendere il suono della scena su file,
//  per il filmato e per le misure:
//    node strumenti/finali/momenti.mjs [V5,V6,V13] [--senza-voce | --installato] [--da 189.4]
//         [--apertura stiva] [--chiusa stelle] > momenti.json
//    cargo run --release --example rendi_finale -- momenti.json <cartella> [--strati]
//  Il primo argomento: le frasi che ci sono solo in certe partite (di suo le
//  tre del filmato di prova: le tracce, la placca, la promessa a Yusuf).
//  `--senza-voce`: non parla nessuno, le frasi si leggono. `--installato`: come nel
//  gioco installato finché le prese dei finali non ci sono: le frasi di William si
//  leggono, e la riga del registro la dice il computer di bordo.
//  `--apertura stiva` e `--chiusa stelle`: le due proposte del 5 dicembre 2026 (la stiva
//  fuori fuoco al posto del nero; la camera che si volta verso le stelle). Di base
//  il nero e la pagina di carta.
//  `--finale prima-nota`, `mani-vuote`, `stiva-piena`, `doppio-fondo`: gli altri finali che hanno la loro scena (di base «Vivi»).
//  `--tempi` stampa invece la scaletta, da leggere: le inquadrature e le frasi.
// ============================================================================
import { battuteDi } from "../../app/src/finali/frasi.ts";
import { datiPerIlSuono, regia } from "../../app/src/finali/regia.ts";

const arg = process.argv.slice(2);
const opzione = (nome, senza) => (arg.includes(`--${nome}`) ? arg[arg.indexOf(`--${nome}`) + 1] : senza);
const apertura = opzione("apertura", "nero"), chiusa = opzione("chiusa", "carta");
const finale = opzione("finale", "vivi");
const varianti = (arg.find((a, i) => !a.startsWith("--") && !/^[\d.]+$/.test(a) && !["--apertura", "--chiusa", "--finale"].includes(arg[i - 1])) ?? (finale === "vivi" ? "V5,V6,V13" : "")).split(",").filter(Boolean);
const installato = arg.includes("--installato");
const voce = !arg.includes("--senza-voce") && !installato;
const da = arg.includes("--da") ? Number(arg[arg.indexOf("--da") + 1]) : 0;
const r = regia(battuteDi(varianti, finale), { voce, computer: voce || installato, apertura, chiusa });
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
  console.log(JSON.stringify({ ...datiPerIlSuono(r), da }, null, 1));
}
