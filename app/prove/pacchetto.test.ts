// Le prove di quello che entra nel programma installato (revisione 44, PRO-1): se una voce o un brano resta fuori dal
// pacchetto il gioco parte lo stesso, e tace dove doveva parlare. Che la pagina abbia tutte le sue immagini lo prova
// collaudo/pagina.mjs, che la apre.
//   node --test prove/pacchetto.test.ts        (da app/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const leggi = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const conf = JSON.parse(leggi("src-tauri/tauri.conf.json")) as { bundle: { resources: Record<string, string> } };
const risorse = Object.entries(conf.bundle.resources);

test("ogni risorsa del pacchetto è un file che c'è", () => {
  const assenti = risorse.filter(([da]) => !existsSync(new URL(`../src-tauri/${da}`, import.meta.url))).map(([da]) => da);
  assert.deepEqual(assenti, []);
});

test("ogni brano e ogni voce che il motore audio nomina è nel pacchetto", () => {
  const dentro = new Set(risorse.map(([, a]) => a));
  const nominati = [...new Set([...leggi("src-tauri/src/mondo/musica_file.rs").matchAll(/"([A-Z0-9][\w-]*\.mp3)"/g)].map((m) => m[1]))]
    // la voce provvisoria dei finali è una sintesi di prova: nell'installatore non entra per scelta (documento 43, §13)
    .filter((n) => !n.startsWith("FP-"));
  assert.ok(nominati.length > 200, `il motore nomina solo ${nominati.length} file: la prova non li sa più leggere`);
  assert.deepEqual(nominati.filter((n) => !dentro.has(`musica/${n}`)), []);
});
