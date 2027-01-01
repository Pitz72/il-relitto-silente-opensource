// Una richiesta che non è andata si rifà (src/lib/riprova.ts): le immagini dell'apertura e dei finali.
//   node --test prove/riprova.test.ts        (da app/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { riprova } from "../src/lib/riprova.ts";

/** Una richiesta che cade le prime `cadute` volte, e si ricorda quante volte l'hanno fatta. */
function richiesta(cadute: number) {
  const r = { volte: 0, chiedi: async () => { if (++r.volte <= cadute) throw new Error(`caduta ${r.volte}`); return "arrivata"; } };
  return r;
}

test("quella che va si chiede una volta sola", async () => {
  const r = richiesta(0);
  assert.equal(await riprova(r.chiedi, 3, 1), "arrivata");
  assert.equal(r.volte, 1);
});

test("quella che la prima volta non arriva si richiede, e arriva", async () => {
  for (const cadute of [1, 2]) {
    const r = richiesta(cadute);
    assert.equal(await riprova(r.chiedi, 3, 1), "arrivata");
    assert.equal(r.volte, cadute + 1);
  }
});

test("quella che non arriva mai si lascia, con il suo ultimo errore", async () => {
  const r = richiesta(9);
  await assert.rejects(riprova(r.chiedi, 3, 1), /caduta 3/);
  assert.equal(r.volte, 3);
});
