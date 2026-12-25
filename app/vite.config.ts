import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { confronta, corpoRelease, novita, perChiGioca, sezione, titoloNonRilasciato } from "../strumenti/changelog.mjs";

// ============================================================================
//  «Il Relitto Silente» — l'app.
//  Il motore (../motore) e il gioco (../relitto-silente) restano dove sono:
//  entrano nel pacchetto come testo (import.meta.glob con ?raw), e Pyodide li
//  scrive nel suo filesystem all'avvio. Pyodide e lark stanno in public/pyodide
//  (li copia scripts/sincronizza.mjs): niente rete, mai.
// ============================================================================

// Il percorso canonico: la cartella del progetto ha spazi e su Windows può
// arrivare col nome breve; Vite confronterebbe le due forme e rifiuterebbe i file.
const radice = fs.realpathSync.native(fileURLToPath(new URL(".", import.meta.url)));
const progetto = path.resolve(radice, "..");

// L'identità della build (vedi sviluppo/VERSIONI.md): la versione del gioco da
// ../versione.json, quella del motore da ../motore/strutture.py, commit e data.
const versioni = JSON.parse(fs.readFileSync(path.join(progetto, "versione.json"), "utf8"));
const motore =
  /VERSIONE_MOTORE\s*=\s*"([^"]+)"/.exec(fs.readFileSync(path.join(progetto, "motore", "strutture.py"), "utf8"))?.[1] ??
  "?";
const commit = (() => {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD", { cwd: progetto, stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "locale";
  }
})();
const VERSIONE = {
  gioco: versioni.gioco as string,
  motore,
  formatoSalvataggi: versioni.formatoSalvataggi as number,
  commit,
  data: new Date().toISOString().slice(0, 10),
};

// Le novità per chi gioca (nota dell'autore del 19 ottobre 2026; src/menu/novita.ts): le righe
// «Per chi gioca» del CHANGELOG, delle versioni fino a questa. Nello sviluppo anche quelle della
// prossima, «Non rilasciato», per vedere la finestra con ?novita e la domanda con ?aggiornamento-finto
// (che le legge dal corpo della release, come farà il gioco installato).
const changelog = fs.readFileSync(path.join(progetto, "CHANGELOG.md"), "utf8");
const prossima = perChiGioca(sezione(changelog, titoloNonRilasciato())?.corpo ?? "");
const NOVITA = {
  elenco: novita(changelog).filter((n) => n.righe.length > 0 && confronta(n.versione, VERSIONE.gioco) <= 0),
  prossima,
  corpo: corpoRelease("9.9.9-finta", prossima),
};

// La console di regia (src/console, Ctrl+Maiusc+M) è uno strumento di chi fa il gioco, non di chi
// gioca: c'è nello sviluppo e nelle consegne di ascolto (RELITTO_REGIA=1), e non entra nelle
// versioni da pubblicare. I livelli definitivi stanno in src/gioco/livelli.json.

// La voce provvisoria (strumenti/audio/voce_provvisoria_gioco.py): nelle copie di prova dell'autore la tabella del
// racconto è quella intera, con le battute che Leonardo non ha ancora registrato. Senza RELITTO_RACCONTO (le versioni
// da pubblicare, lo sviluppo) resta src/motore/racconto.json, che ha soltanto le prese vere.
const raccontoDiProva = process.env.RELITTO_RACCONTO;
const raccontoProvvisorio = {
  name: "racconto-provvisorio",
  enforce: "pre" as const,
  load(id: string) {
    if (!raccontoDiProva || !id.replaceAll("\\", "/").endsWith("/src/motore/racconto.json?raw")) return null;
    return `export default ${JSON.stringify(fs.readFileSync(raccontoDiProva, "utf8"))}`;
  },
};

export default defineConfig(({ command }) => ({
  root: radice,
  base: "./",
  define: {
    __VERSIONE__: JSON.stringify(VERSIONE),
    __NOVITA__: JSON.stringify(command === "serve" ? NOVITA : { ...NOVITA, prossima: [], corpo: "" }),
    __REGIA__: JSON.stringify(command === "serve" || process.env.RELITTO_REGIA === "1"),
  },
  plugins: [react(), raccontoProvvisorio],
  clearScreen: false,
  envPrefix: ["VITE_", "TAURI_ENV_"],
  server: {
    port: 5274,
    strictPort: true,
    fs: { allow: [progetto] },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    // il motore e il gioco viaggiano come testo: il blocco è grande per natura
    chunkSizeWarningLimit: 2500,
  },
}));
