// tutte.mjs — tutte le prove del gioco, insieme.
//
//   node collaudo/tutte.mjs                 tutte, tante alla volta quanti sono i processori (meno uno)
//   node collaudo/tutte.mjs salvataggi menu solo quelle con queste parole nel nome
//   node collaudo/tutte.mjs --insieme 4     quante alla volta
//   node collaudo/tutte.mjs --senza riconoscimenti    tutte tranne quelle con queste parole nel nome
//
// Sono le prove che non hanno bisogno del programma costruito, le stesse che partono su GitHub (.github/workflows/prove.yml):
// in fila durano mezz'ora, insieme quanto la più lunga. Di quelle che passano si legge una riga; di quelle che cadono, tutto
// quello che hanno detto. Fuori restano la pagina vera (node collaudo/pagina.mjs, che vuole la pagina costruita) e il motore
// audio (cargo test).
import { spawn } from "node:child_process";
import os from "node:os";
import { RADICE } from "./ponte.mjs";

const PYTHON = process.env.PYTHON ?? "python";
const py = (...a) => [PYTHON, ["-X", "utf8", ...a]];
const js = (...a) => [process.execPath, a];
const parti = (nome, quante, f) => Array.from({ length: quante }, (_, i) => [`${nome} (${i + 1} di ${quante})`, ...f(`${i + 1}/${quante}`)]);

/** Le più lunghe per prime: così le ultime a finire sono le corte. */
const PROVE = [
  ["i menu del modello d'azione", ...js("collaudo/menu.mjs")],
  ...parti("i salvataggi", 6, (p) => py("collaudo/salvataggi.py", "--parte", p)),
  ...parti("i pulsanti", 3, (p) => py("collaudo/pulsanti.py", "--parte", p)),
  ["i comandi scritti", ...py("collaudo/scritti.py")],
  ...parti("le regressioni, con le riprese", 2, (p) => py("collaudo/regressioni.py", "--riprese", "--parte", p)),
  ["gli eventi del suono, e la voce di William", ...py("collaudo/eventi.py")],
  ["la storia segue quello che è successo", ...py("collaudo/stato.py")],
  ["l'esploratore: tutti i pulsanti, da ogni punto dei percorsi", ...py("collaudo/esplora.py")],
  ["il diario", ...py("collaudo/diario.py")],
  ["la tipografia", ...js("collaudo/tipografia.mjs")],
  ["la tipografia, a solo testo", ...js("collaudo/tipografia.mjs", "--solo-testo")],
  ["le prove della pagina, in node", ...js("--test", "app/prove/*.test.ts")],
  ["i riconoscimenti e le licenze", ...py("strumenti/riconoscimenti.py", "--verifica")],
  ["le versioni", ...js("strumenti/versione.mjs", "verifica")],
];

const argomenti = process.argv.slice(2);
const i = argomenti.indexOf("--insieme");
const insieme = i >= 0 ? Number(argomenti.splice(i, 2)[1]) : Math.max(2, os.availableParallelism() - 1);
const s = argomenti.indexOf("--senza");
const senza = s >= 0 ? argomenti.splice(s, 2)[1] : null;
const scelte = (argomenti.length ? PROVE.filter(([nome]) => argomenti.some((a) => nome.includes(a))) : PROVE).filter(([nome]) => !senza || !nome.includes(senza));
if (!scelte.length) {
  console.log(`nessuna prova con questo nome. Ci sono:\n  ${PROVE.map(([n]) => n).join("\n  ")}`);
  process.exit(2);
}

const lancia = ([nome, comando, a]) =>
  new Promise((fatto) => {
    const t0 = Date.now();
    let detto = "";
    const p = spawn(comando, a, { cwd: RADICE, env: { ...process.env, PYTHONIOENCODING: "utf-8" }, stdio: ["ignore", "pipe", "pipe"] });
    for (const flusso of [p.stdout, p.stderr]) flusso.setEncoding("utf8").on("data", (d) => (detto += d));
    p.on("error", (e) => fatto({ nome, esito: 1, detto: String(e), s: 0 }));
    p.on("close", (esito) => fatto({ nome, esito: esito ?? 1, detto, s: Math.round((Date.now() - t0) / 1000) }));
  });

const t0 = Date.now();
const fila = [...scelte], caduti = [];
await Promise.all(
  Array.from({ length: Math.min(insieme, fila.length) }, async () => {
    while (fila.length) {
      const r = await lancia(fila.shift());
      console.log(`[${r.esito ? "NO" : "OK"}] ${r.nome} (${r.s} s)`);
      if (r.esito) caduti.push(r);
    }
  }),
);
for (const r of caduti) console.log(`\n──── ${r.nome} ────\n${r.detto.split("\n").filter((x) => !/^\s*(\[OK\]|~|∅|ok \d)/.test(x)).join("\n").slice(-12000)}`);
console.log(`\nProve: ${scelte.length}; cadute: ${caduti.length}. ${Math.round((Date.now() - t0) / 1000)} s.`);
process.exit(caduti.length ? 1 : 0);
