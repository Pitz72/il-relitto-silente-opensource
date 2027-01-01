// Lo schermo acceso nelle scene che si guardano senza toccare niente (src/lib/schermo.ts; revisione 44, DAT-4).
//   node --test prove/schermo.test.ts        (da app/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tieniAcceso } from "../src/lib/schermo.ts";

/** Un browser finto: conta le prese chieste e lasciate, e sa nascondere la finestra. */
function browser() {
  const ascolti = new Set<() => void>();
  const b = {
    chieste: 0,
    tenute: 0,
    doc: { visibilityState: "visible", addEventListener: (_: string, f: () => void) => ascolti.add(f), removeEventListener: (_: string, f: () => void) => ascolti.delete(f) },
    chi: {
      wakeLock: {
        request: async () => {
          b.chieste += 1;
          b.tenute += 1;
          let sua = true;
          return { release: async () => void (sua && ((sua = false), (b.tenute -= 1))) };
        },
      },
    },
    vista(si: boolean) {
      b.doc.visibilityState = si ? "visible" : "hidden";
      ascolti.forEach((f) => f());
    },
  };
  return b;
}
const attimo = () => new Promise((r) => setTimeout(r, 0));
const tieni = (b: ReturnType<typeof browser>) => tieniAcceso(b.chi as never, b.doc as never);

test("lo schermo resta acceso finché la scena dura, e poi si lascia", async () => {
  const b = browser();
  const lascia = tieni(b);
  await attimo();
  assert.equal(b.tenute, 1);
  lascia();
  await attimo();
  assert.equal(b.tenute, 0);
  // finita prima che il browser risponda: la presa arrivata tardi non resta
  const c = browser();
  tieni(c)();
  await attimo();
  assert.equal(c.tenute, 0);
});

test("quando la finestra torna in vista lo si richiede; a scena finita no", async () => {
  const b = browser();
  const lascia = tieni(b);
  await attimo();
  b.vista(false);
  b.vista(true);
  await attimo();
  assert.equal(b.chieste, 2);
  lascia();
  b.vista(true);
  await attimo();
  assert.equal(b.chieste, 2);
});

test("dove il browser non lo sa fare, o rifiuta, non succede niente", async () => {
  tieniAcceso({} as never, browser().doc as never)();
  tieniAcceso({ wakeLock: { request: () => Promise.reject(new Error("no")) } } as never, browser().doc as never)();
  await attimo();
});

test("i loghi, l'apertura, i finali e i titoli lo tengono acceso; il gioco no", () => {
  const leggi = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  for (const f of ["loghi/Loghi.tsx", "intro/Intro.tsx", "finali/Finale.tsx", "riconoscimenti/Titoli.tsx"]) assert.match(leggi(f), /useSchermoAcceso\(\);/, f);
  assert.doesNotMatch(leggi("gioco/Gioco.tsx"), /useSchermoAcceso/, "un portatile dimenticato aperto deve poter spegnere lo schermo");
});
