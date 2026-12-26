// Le prove dei gesti (src/gioco/gesti.ts; revisione 44, GIO-1, GIO-2, GIO-9, PAG-13): che cosa conta come un gesto di chi
// gioca. I clic veri, con il mouse, li prova collaudo/pagina.mjs nella pagina.
//   node --test prove/gesti.test.ts        (da app/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clicDiTroppo, gestoSulMomento, GUARDIA_DEI_MOMENTI } from "../src/gioco/gesti.ts";

/** Un pulsante finto: risponde a `closest` come nella pagina. */
class Finto {
  selettori: string[];
  constructor(...selettori: string[]) {
    this.selettori = selettori;
  }
  closest(s: string) {
    return s.split(",").some((x) => this.selettori.includes(x.trim())) ? this : null;
  }
}
(globalThis as Record<string, unknown>).Element = Finto;
const clic = (detail: number, ...selettori: string[]) => clicDiTroppo({ detail, target: new Finto(...selettori) as unknown as EventTarget });

test("il secondo clic di un doppio clic non fa niente, tranne dove due clic sono due gesti", () => {
  assert.equal(clic(1), false);
  assert.equal(clic(2), true);
  assert.equal(clic(3), true, "nemmeno il terzo");
  assert.equal(clicDiTroppo({ detail: 2, target: null }), true, "nemmeno nel vuoto: chiuderebbe il fiore");
  assert.equal(clic(0), false, "i clic della tastiera e delle prove hanno il conto a zero");
  for (const s of ["[data-comando='aspetta']", ".lamina-continua", ".continua-opzioni", ".opzioni .valori button", "input"]) assert.equal(clic(2, s), false, s);
});

test("un momento non si salta nel suo primo secondo, né con un tasto tenuto premuto; F11 e Maiusc non lo toccano", () => {
  const tasto = (key: string, repeat = false) => ({ type: "keydown", key, repeat });
  assert.equal(gestoSulMomento({ type: "pointerdown" }, 300), "ferma", "il secondo clic di chi l'ha fatto partire");
  assert.equal(gestoSulMomento({ type: "pointerdown" }, GUARDIA_DEI_MOMENTI), "salta");
  assert.equal(gestoSulMomento(tasto("Enter", true), 5000), "ferma");
  assert.equal(gestoSulMomento(tasto("1"), 5000), "salta");
  for (const k of ["F11", "Shift", "Tab"]) assert.equal(gestoSulMomento(tasto(k), 5000), "lascia", k);
});

test("le schermate usano la stessa regola", () => {
  const leggi = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  for (const f of ["gioco/Gioco.tsx", "Relitto.tsx"]) assert.match(leggi(f), /onClickCapture=\{\(e\) => \{[\s\S]{0,260}if \(clicDiTroppo\(e\)\)/, f);
  for (const f of ["gioco/momenti/MappaStellare.tsx", "gioco/momenti/Risveglio.tsx", "gioco/dialogo/Dialogo.tsx", "gioco/visore/Visore.tsx"]) assert.match(leggi(f), /gestoSulMomento\(e, /, f);
  assert.match(leggi("main.tsx"), /pressioneRipetuta\(e\) && e\.preventDefault\(\), true\)/);
});
