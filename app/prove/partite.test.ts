// Le prove delle partite salvate, nella pagina (revisione 44, PAG-2, PAG-4, SIC-3): che cosa resta da parte quando si scrive il
// posto automatico (le stesse regole, e gli stessi casi, di src-tauri/src/salvataggi.rs), i riassunti ripuliti, i nomi dei
// posti. Il giro intero, con il mouse, è in collaudo/pagina.mjs.
//   node --test prove/partite.test.ts        (da app/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { daParte } from "../src/gioco/daParte.ts";
import { DA_PARTE, nomeDelPosto, POSTI, ripulisciRiassunto, sorteDellaPartita, type IdPosto } from "../src/gioco/salvataggi.ts";
import { dettaglioDi } from "../src/menu/continua.ts";

const lunga = (n: number) => Array.from({ length: n }, (_, k) => `mossa ${k}`);
const di = (seme: number, comandi: string[]) => JSON.stringify({ seme, partita: { comandi } });

test("il posto automatico non butta una partita più avanti: le ultime due restano da parte", () => {
  let automatico: string | null = null;
  let prima: string[] = [];
  const scrivi = (testo: string) => {
    prima = daParte(automatico, prima, testo);
    automatico = testo;
  };
  const avanti = lunga(59);
  for (const n of [12, 30, 59, 57, 59]) scrivi(di(7, avanti.slice(0, n)));
  assert.deepEqual(prima, [], "la stessa partita che cresce, o che torna indietro di qualche mossa");
  const vecchia = [...avanti.slice(0, 5), "un'altra strada"];
  scrivi(di(7, vecchia));
  assert.deepEqual(prima, [di(7, avanti)], "aperto un salvataggio vecchio: quella al turno 59 resta");
  scrivi(di(8, lunga(3)));
  scrivi(di(9, lunga(2)));
  assert.deepEqual(prima, [di(7, vecchia), di(7, avanti)], "una partita di tre mosse non si tiene");
  scrivi(di(9, lunga(40)));
  scrivi(di(10, lunga(1)));
  assert.deepEqual(prima, [di(9, lunga(40)), di(7, vecchia)], "le ultime due");
  scrivi(di(9, lunga(41)));
  assert.deepEqual(prima, [di(7, vecchia)], "ripresa e portata avanti, da parte non serve più");
  scrivi("{ rotto");
  assert.deepEqual(prima, [di(7, vecchia)], "un testo che non è un salvataggio non tocca niente");
  assert.deepEqual(daParte("{ rotto", [], di(1, lunga(9))), []);
});

test("il riassunto di un salvataggio ha solo testi e numeri buoni, o non c'è (SIC-3: un numero al posto della stanza, schermo nero)", () => {
  const buono = { stanza: "stiva", nome_stanza: "la stiva", atto: 1, titolo_atto: "Il margine", turno: 9, aria: 100, esito: "in_corso" };
  assert.deepEqual(ripulisciRiassunto(buono), buono);
  assert.deepEqual(ripulisciRiassunto({ ...buono, nome_stanza: 5 }), { ...buono, nome_stanza: null }, "la stanza c'è: vale quella");
  for (const guasto of [null, 7, "x", [], { ...buono, stanza: 5, nome_stanza: {} }, { ...buono, atto: { toString: null } }, { ...buono, turno: "nove" }, { ...buono, turno: Number.NaN }]) assert.equal(ripulisciRiassunto(guasto), null, JSON.stringify(guasto));
  assert.equal(ripulisciRiassunto({ ...buono, nome_stanza: "x".repeat(2_000_000) })!.nome_stanza!.length, 80, "un nome lunghissimo non spinge «Esci» fuori dallo schermo");
  assert.equal(ripulisciRiassunto({ ...buono, atto: 77 })!.atto, 5);
  // e il menu, con quello che resta, sa sempre che cosa scrivere
  const posto = (p: IdPosto, riassunto: ReturnType<typeof ripulisciRiassunto>) => ({ posto: p, presente: true, leggibile: true, creato: null, gioco: null, riassunto });
  assert.equal(dettaglioDi(posto("1", null)), "posto 1");
  assert.equal(dettaglioDi(posto("prima", ripulisciRiassunto(buono))), "La stiva · atto I · turno 9");
});

test("i nomi dei posti, e la sorte della partita di adesso", () => {
  assert.deepEqual([...POSTI, "automatico" as const, ...DA_PARTE].map(nomeDelPosto), ["posto 1", "posto 2", "posto 3", "posto 4", "posto 5", "posto 6", "automatico", "automatico, quello di prima", "automatico, ancora prima"]);
  assert.match(sorteDellaPartita(5), /non si perde/);
  assert.match(sorteDellaPartita(4), /non si tiene da parte/);
});
