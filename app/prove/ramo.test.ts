// Le prove della geometria del ramo e del fiore (src/gioco/ramo/geometria.ts).
//   node --test prove/ramo.test.ts        (da app/)
import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { disponiFilo, disponiFiore, INGRANDITO, MISURE, origineIngrandimento, quotaDelFilo, scalaMinimaPer, type Gruppo } from "../src/gioco/ramo/geometria.ts";

const W = 1280;
const u = W / 100;
const gruppo = (nome: string, n: number, w = 96, riducibile = true): Gruppo => ({ nome, larghezze: Array(n).fill(w), riducibile });

function controllaFilo(d: ReturnType<typeof disponiFilo>, gruppi: Gruppo[]) {
  const pezzi = d.posti.flatMap((p, i) =>
    p.map((x, k) => {
      const w = (k < d.mostrati[i] ? gruppi[i].larghezze[k] : 60) * d.scala;
      return { a: x.x - w / 2, b: x.x + w / 2 };
    }),
  );
  for (const p of pezzi) {
    assert.ok(p.a >= MISURE.margine * u - 0.5, `fuori a sinistra: ${p.a}`);
    assert.ok(p.b <= W - MISURE.margine * u + 0.5, `fuori a destra: ${p.b}`);
  }
  for (let i = 1; i < pezzi.length; i++) assert.ok(pezzi[i].a >= pezzi[i - 1].b + MISURE.spazio * u - 0.5, "due pezzi si toccano");
}

test("un filo che ci sta: scala piena, tutti i pezzi, in ordine", () => {
  const gruppi = [gruppo("uscite", 3, 80, false), gruppo("qui", 4), gruppo("azioni", 2, 90)];
  const d = disponiFilo(gruppi, W, "alto", "membrana", 60);
  assert.equal(d.scala, 1);
  assert.deepEqual(d.mostrati, [3, 4, 2]);
  controllaFilo(d, gruppi);
  assert.ok(d.etichette.every((e) => e !== null));
});

test("il caso peggiore dei percorsi: 6 uscite, 9 cose, 3 azioni", () => {
  const gruppi = [gruppo("uscite", 6, 86, false), gruppo("qui", 9, 150), gruppo("azioni", 3, 96)];
  const d = disponiFilo(gruppi, W, "alto", "acciaio", 60);
  assert.ok(d.scala >= MISURE.scalaMinima);
  assert.equal(d.mostrati[0], 6, "le uscite non si nascondono mai");
  assert.ok(d.mostrati[1] < 9, "le cose in più vanno nel «+N»");
  assert.equal(d.posti[1].length, d.mostrati[1] + 1, "il «+N» è l'ultimo posto del gruppo");
  controllaFilo(d, gruppi);
});

test("le 14 cose che porti, con gli attrezzi in testa", () => {
  const gruppi = [gruppo("attrezzi", 4, 120, false), gruppo("con te", 14, 130)];
  const d = disponiFilo(gruppi, W, "basso", "membrana", 60);
  controllaFilo(d, gruppi);
  assert.equal(d.mostrati[0], 4);
});

test("il filo: dritto nell'acciaio, curvo nella membrana", () => {
  assert.equal(quotaDelFilo("alto", 0.1, "acciaio"), quotaDelFilo("alto", 0.7, "acciaio"));
  assert.notEqual(quotaDelFilo("alto", 0.1, "membrana"), quotaDelFilo("alto", 0.5, "membrana"));
  assert.ok(quotaDelFilo("basso", 0.5, "membrana") > quotaDelFilo("alto", 0.5, "membrana") + 3);
});

test("il fiore: due anelli, dentro lo schermo, mai sopra il testo", () => {
  for (const x of [0.04, 0.3, 0.6, 0.97])
    for (const forma of ["acciaio", "membrana"] as const) {
      const petali = [
        ...Array(5).fill({ larghezza: 110, altezza: 34, anello: 1 as const }),
        ...Array(5).fill({ larghezza: 126, altezza: 34, anello: 2 as const }),
      ];
      const ancora = { x: x * W, y: quotaDelFilo("basso", x, forma) * u };
      const posti = disponiFiore(ancora, petali, W, forma);
      posti.forEach((p, i) => {
        assert.ok(p.x - petali[i].larghezza / 2 >= MISURE.margine * u - 0.5);
        assert.ok(p.x + petali[i].larghezza / 2 <= W - MISURE.margine * u + 0.5);
        assert.ok(p.y - 17 >= MISURE.fondoLamina * u - 0.5, `petalo sopra il testo: ${p.y}`);
        assert.ok(p.y + 17 <= quotaDelFilo("alto", p.x / W, forma) * u, "petalo sopra il filo alto");
      });
      const y1 = Math.max(...posti.filter((p) => p.anello === 1).map((p) => p.y));
      const y2 = Math.max(...posti.filter((p) => p.anello === 2).map((p) => p.y));
      assert.ok(y2 < y1, "gli attrezzi stanno fuori, sopra la base");
      for (const anello of [1, 2]) {
        const r = posti.map((p, i) => ({ ...p, w: petali[i].larghezza })).filter((p) => p.anello === anello).sort((a, b) => a.x - b.x);
        for (let i = 1; i < r.length; i++) assert.ok(r[i].x - r[i].w / 2 >= r[i - 1].x + r[i - 1].w / 2 - 0.5, "due petali si toccano");
      }
    }
});

test("un fiore troppo largo si spezza in più file, dentro lo schermo, con le prime voci in alto", () => {
  // undici cose dietro «+N», larghe: su una fila sola uscivano a destra dello schermo
  const petali = Array.from({ length: 11 }, (_, i) => ({ larghezza: 150 + (i % 3) * 20, altezza: 34, anello: 1 as const }));
  for (const forma of ["acciaio", "membrana"] as const) {
    const posti = disponiFiore({ x: 0.9 * W, y: quotaDelFilo("basso", 0.9, forma) * u }, petali, W, forma, 17);
    posti.forEach((p, i) => {
      assert.ok(p.x - petali[i].larghezza / 2 >= MISURE.margine * u - 0.5, `fuori a sinistra: ${p.x}`);
      assert.ok(p.x + petali[i].larghezza / 2 <= W - MISURE.margine * u + 0.5, `fuori a destra: ${p.x}`);
      assert.ok(p.y - 17 >= MISURE.fondoLamina * u - 0.5, `petalo sopra il testo: ${p.y}`);
    });
    const quote = [...new Set(posti.map((p) => Math.round(p.y / 30)))];
    assert.ok(quote.length >= 2, "più di una fila");
    // nessun petalo ne tocca un altro
    for (let i = 0; i < posti.length; i++)
      for (let j = i + 1; j < posti.length; j++) {
        const dx = Math.abs(posti[i].x - posti[j].x) - (petali[i].larghezza + petali[j].larghezza) / 2;
        const dy = Math.abs(posti[i].y - posti[j].y) - 34;
        assert.ok(dx >= -0.5 || dy >= -0.5, `i petali ${i} e ${j} si toccano`);
      }
    // come si legge: il primo sta in alto a sinistra, l'ultimo nella fila più bassa
    assert.ok(posti[0].y < posti[posti.length - 1].y, "le prime voci in alto");
    assert.ok(posti.every((p) => p.anello === 1), "è un anello solo, spezzato: lo stesso corpo");
  }
});

test("i petali non scendono sui baccelli, nemmeno dove il filo sale", () => {
  // il fiore di «Usa con…» parte dal centro, dove il filo è più basso: ai lati i baccelli stanno più in alto
  const petali = Array.from({ length: 6 }, () => ({ larghezza: 170, altezza: 34, anello: 1 as const }));
  const mezzo = 17;
  const posti = disponiFiore({ x: W / 2, y: quotaDelFilo("alto", 0.5, "membrana") * u }, petali, W, "membrana", mezzo);
  posti.forEach((p, i) => {
    for (const x of [p.x - petali[i].larghezza / 2, p.x, p.x + petali[i].larghezza / 2])
      assert.ok(p.y + 17 <= quotaDelFilo("alto", x / W, "membrana") * u - mezzo, `il petalo ${i} tocca i baccelli sotto di lui`);
  });
  // senza la mezza altezza dei baccelli la disposizione è quella di sempre
  const prima = disponiFiore({ x: W / 2, y: 610 }, petali.slice(0, 3), W, "acciaio");
  const dopo = disponiFiore({ x: W / 2, y: 610 }, petali.slice(0, 3), W, "acciaio", mezzo);
  assert.deepEqual(prima, dopo, "dove non toccano niente i petali restano dove stavano");
});

test("il pulsante sotto il mouse cresce dal centro, ma vicino al bordo verso l'interno (revisione 37, L8)", () => {
  // in mezzo: dal centro
  assert.equal(origineIngrandimento(640, 200, W), undefined);
  // il primo a sinistra, largo 222 px con il centro a 149: dal centro arriverebbe a 1 px dal bordo
  assert.equal(origineIngrandimento(149, 222, W), "0% 50%");
  // l'ultimo a destra
  assert.equal(origineIngrandimento(W - 149, 222, W), "100% 50%");
  // e dal lato scelto resta dentro: cresce tutto verso l'interno
  const x = 149, w = 222;
  assert.ok(x - w / 2 >= 6 && x - w / 2 + w * INGRANDITO <= W - 6);
});

test("un fiore senza attrezzi sta su un anello solo", () => {
  const posti = disponiFiore({ x: 640, y: 610 }, [{ larghezza: 100, altezza: 34, anello: 2 }, { larghezza: 100, altezza: 34, anello: 2 }], W, "membrana");
  assert.ok(posti.every((p) => p.anello === 1));
});

// ---------------------------------------------------------------------------
//  Dal modello ai baccelli e ai petali (src/gioco/ramo/azioni.ts)
// ---------------------------------------------------------------------------
import { accesiDa, baccelliDi, bersagli, nomeDi, petaliDi } from "../src/gioco/ramo/azioni.ts";
import { dimenticaLeCose, imparaCosto, notaDelCosto, type Costi } from "../src/gioco/ramo/costi.ts";
import type { ModelloAzione, MenuCosa } from "../src/azione/modello.ts";
import type { Cosa } from "../src/motore/tipi.ts";

const voce = (verbo: string, gruppo: "base" | "attrezzo" | "autore" | "dialogo", comando: string | null, secondi: { id: string; etichetta: string; comando: string }[] = []) => ({
  verbo, etichetta: verbo[0].toUpperCase() + verbo.slice(1) + (comando === null ? " con…" : ""), gruppo, comando, secondi,
});
const menu = (id: string, conTe: boolean, voci: MenuCosa["voci"], stato = ""): MenuCosa => ({ id, etichetta: id, conTe, personaggio: false, stato, voci });
const cosaFinta = (id: string, nome: string, conTe = false): Cosa => ({ id, etichetta: id, con_te: conTe, nome, nomi: [], prendibile: true, personaggio: false, radici: [], regole: [], regole_in_coppia: [], effetti: {} });

const modelloFinto: ModelloAzione = {
  fase: "gioco",
  qui: [menu("nicchia", false, [voce("esamina", "base", "esamina la nicchia"), voce("analizza", "attrezzo", "analizza la nicchia")])],
  conTe: [
    menu("batteria", true, [voce("esamina", "base", "esamina la batteria"), voce("usa", "base", null, [{ id: "nicchia", etichetta: "Nicchia", comando: "usa la batteria con la nicchia" }])]),
    menu("taglierina", true, [voce("esamina", "base", "esamina la taglierina")]),
  ],
  uscite: [{ comando: "ovest", etichetta: "Ovest", stanza: "corridoio principale", tasto: "ArrowLeft" }],
  situazione: [],
  attrezzi: [
    { id: "multiscanner", etichetta: "Multiscanner", verbi: [{ verbo: "analizza", etichetta: "Analizza", bersagli: [{ id: "nicchia", etichetta: "Nicchia", comando: "analizza la nicchia" }, { id: "batteria", etichetta: "Batteria", comando: "analizza la batteria" }] }] },
    { id: "taglierina", etichetta: "Taglierina", verbi: [{ verbo: "incidi", etichetta: "Incidi", bersagli: [] }, { verbo: "taglia", etichetta: "Taglia", bersagli: [] }] },
  ],
  servizio: [{ id: "aspetta", etichetta: "Aspetta", comando: "aspetta" }],
  scelte: [],
  suggerimenti: [{ frase: "ANALIZZALA", verbo: "analizza", comando: "analizza la nicchia", cosa: "nicchia", dove: "cosa" }],
};
const coseFinte = [cosaFinta("nicchia", "La nicchia"), cosaFinta("batteria", "La batteria", true), cosaFinta("taglierina", "La taglierina", true)];

test("i baccelli: le uscite, le cose, le azioni; sotto gli attrezzi della tuta e ciò che porti", () => {
  const f = baccelliDi(modelloFinto, coseFinte);
  assert.deepEqual(f.alto.map((g) => g.nome), ["uscite", "qui", "azioni"]);
  assert.deepEqual(f.basso.map((g) => [g.nome, g.baccelli.map((b) => b.etichetta)]), [["attrezzi", ["multiscanner"]], ["con te", ["la taglierina", "la batteria"]]]);
  assert.equal(f.basso[1].baccelli[0].attrezzo, "taglierina", "la taglierina è una cosa e un attrezzo");
  assert.equal(f.alto[0].baccelli[0].titolo, "verso corridoio principale");
  assert.equal(nomeDi({ nome: "L'arca biologica", etichetta: "" }), "l’arca biologica");
  assert.equal(nomeDi({ nome: "Yusuf", etichetta: "" }), "Yusuf");
});

test("con te: prima le cose del relitto, in fondo quelle di casa; con poca aria, la cella davanti a tutte (revisione 44, INT-1)", () => {
  const porta = ["chiavetta", "tuta", "taglierina", "batteria", "cella di riserva", "visore", "faro del casco", "tavoletta", "seme", "cristallo", "sintonizzatore", "disco", "stele", "nucleo", "una cosa nuova"];
  const m: ModelloAzione = { ...modelloFinto, conTe: porta.map((id) => menu(id, true, [voce("esamina", "base", `esamina ${id}`)])) };
  const inFila = (aria: number | null) => baccelliDi(m, porta.map((id) => cosaFinta(id, id, true)), aria).basso.find((g) => g.nome === "con te")!.baccelli.map((b) => b.cosa);
  const fila = inFila(80);
  assert.equal(fila.length, porta.length, "nessuna si perde");
  assert.deepEqual(fila.slice(0, 7), ["seme", "stele", "nucleo", "disco", "tavoletta", "cristallo", "sintonizzatore"]);
  assert.deepEqual(fila.slice(-4), ["chiavetta", "batteria", "tuta", "visore"]);
  assert.ok(fila.indexOf("una cosa nuova") > fila.indexOf("sintonizzatore") && fila.indexOf("una cosa nuova") < fila.indexOf("faro del casco"), "una cosa che l'elenco non conosce sta con quelle del relitto");
  assert.equal(inFila(39)[0], "cella di riserva");
  assert.notEqual(inFila(40)[0], "cella di riserva");
  // ogni nome dell'elenco è una cosa della storia: rinominata lì, qui finirebbe fra quelle che non conosce
  const storia = ["santamaria", "ingresso", "corridoio", "vita", "tecnica", "equipaggio", "memoria", "ponte", "aria", "relitto"].map((f) => readFileSync(new URL(`../../relitto-silente/${f}.fav`, import.meta.url), "utf8")).join("\n");
  const azioni = readFileSync(new URL("../src/gioco/ramo/azioni.ts", import.meta.url), "utf8");
  const elenco = [.../const ORDINE_CON_TE = \[([\s\S]*?)\];/.exec(azioni)![1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  for (const id of elenco) assert.match(storia, new RegExp(`(?:^|\\n)(?:Il|Lo|La|I|Le|L')\\s*${id} (?:è|sono) `, "i"), `«${id}» non è una cosa della storia`);
});

test("i petali: la base vicino, gli attrezzi fuori; Usa con…; l'attrezzo in mano; i costi imparati", () => {
  const p = petaliDi(modelloFinto.qui[0], modelloFinto, new Map([["esamina nicchia", { aria: 0, stato: "" }]]));
  assert.deepEqual(p.map((x) => [x.etichetta, x.anello, x.nota]), [["Esamina", 1, null], ["Analizza", 2, "multiscanner"]]);
  const b = petaliDi(modelloFinto.conTe[0], modelloFinto, new Map([["esamina batteria", { aria: -1, stato: "" }]]));
  assert.equal(b[0].nota, "−1", "la stima del costo dopo la prima volta (D16)");
  assert.equal(b[1].azione.tipo, "usaCon");
  const t = petaliDi(modelloFinto.conTe[1], modelloFinto, new Map());
  assert.deepEqual(t.filter((x) => x.azione.tipo === "inMano").map((x) => x.etichetta), ["Incidi…", "Taglia…"]);
});

test("i costi imparati: soltanto l'aria del comando, e sulla cosa giusta (D16; revisione 44)", () => {
  const costi: Costi = new Map();
  // com'è ogni cosa adesso: le sue proprietà, come le danno i menu
  const stati: Record<string, string> = { risuonatore: "incastrat" };
  const cosa = (id: string) => menu(id, false, [], stati[id] ?? "");
  const gioca = (verbo: string, id: string | null, aria: number, ancora = false, altro: { secondo?: string; ostacolo?: boolean } = {}) =>
    imparaCosto(costi, { testo: "", verbo, cosa: id, secondo: altro.secondo ?? null, gruppo: "verbo", aria, ancora }, { qui: id ? [cosa(id)] : [], conTe: [] }, altro.ostacolo);
  const nota = (verbo: string, id: string) => notaDelCosto(costi, verbo, cosa(id));

  // il groviglio afferra William mentre esamina, e l'aria scende di 8: al comando non è costato niente (aria: 0). Prima
  // ogni «Esamina» della nave diceva «−8»
  gioca("esamina", "groviglio", 0);
  assert.equal(nota("esamina", "lastra dati"), null);
  assert.equal(nota("esamina", "groviglio"), null);

  // allungare la mano sul risuonatore costa, prendere la tavoletta no
  gioca("prendi", "risuonatore", -2, true);
  assert.equal(nota("prendi", "risuonatore"), "−2");
  assert.equal(nota("prendi", "tavoletta"), null);
  // staccato dalla nicchia e posato, riprenderlo non costa: quello che si sapeva valeva finché era saldato
  stati.risuonatore = "staccat";
  assert.equal(nota("prendi", "risuonatore"), null);
  stati.risuonatore = "incastrat";
  gioca("prendi", "risuonatore", 0);
  assert.equal(nota("prendi", "risuonatore"), null, "quando non costa più, la nota se ne va");

  // la cella dà aria, e la corrente al pannello la toglie: né l'una né l'altra dicono niente degli altri «Usa»
  gioca("usa", "cella di riserva", 25);
  gioca("usa", "tuta", -10, false, { secondo: "pannello" });
  for (const cosa of ["cella di riserva", "tuta", "postazione"]) assert.equal(nota("usa", cosa), null, cosa);

  // la scatola nera parla una volta sola: rifarlo non costerebbe lo stesso
  gioca("ascolta", "scatola nera", -10, false);
  assert.equal(nota("ascolta", "scatola nera"), null);
  assert.equal(nota("ascolta", "reattore"), null);

  // ascoltare con il Sintonizzatore e tradurre bevono per natura: la stima vale anche dove non si è provato
  gioca("sintonizza", "muro", 0);
  assert.equal(nota("sintonizza", "piante"), null, "finché non è costato mai, non si dice niente");
  gioca("sintonizza", "capsule", -4, false);
  assert.equal(nota("sintonizza", "piante"), "forse −4");
  assert.equal(nota("sintonizza", "capsule"), null, "un'eco già sentita");
  gioca("sintonizza", "alcove", -6, false);
  assert.equal(nota("sintonizza", "piante"), "forse −4", "su una cosa nuova si comincia dallo strato che costa meno");
  gioca("sintonizza", "teca", 0);
  assert.equal(nota("sintonizza", "teca"), null, "lì non c'è nessuna voce");
  gioca("sintonizza", "culla", 0, false, { ostacolo: true });
  assert.equal(nota("sintonizza", "culla"), "forse −4", "il coro copriva la voce, o la tuta teneva chiusi i canali: non si è imparato niente");
  gioca("traduci", "bassorilievo", -1, true);
  assert.equal(nota("traduci", "bassorilievo"), "−1");

  // un comando senza cosa, o senza verbo, non insegna niente; e un salvataggio di prima non porta l'aria del comando
  gioca("costeggia", null, -3);
  imparaCosto(costi, null, { qui: [], conTe: [] });
  imparaCosto(costi, { testo: "", verbo: "tocca", cosa: "nicchia", secondo: null, gruppo: "verbo" }, { qui: [cosa("nicchia")], conTe: [] });
  assert.equal(nota("tocca", "nicchia"), null);
  assert.ok([...costi.values()].every((x) => x.aria <= 0), "un guadagno non è mai un costo");
  // caricata un'altra partita, delle cose non si sa più niente (là quell'eco può essere già finita): restano le stime
  gioca("sintonizza", "generatore", -4, true);
  gioca("prendi", "risuonatore", -2, true);
  assert.deepEqual([nota("sintonizza", "generatore"), nota("prendi", "risuonatore")], ["−4", "−2"]);
  dimenticaLeCose(costi);
  assert.equal(nota("prendi", "risuonatore"), null);
  assert.equal(nota("sintonizza", "generatore"), nota("sintonizza", "mai provata"));
  assert.match(nota("sintonizza", "generatore") ?? "", /^forse −\d+$/);
  assert.match(readFileSync(new URL("../src/gioco/Gioco.tsx", import.meta.url), "utf8"), /dimenticaLeCose\(costi\);\s*mostra\(r\.turno, r\.diario\);/, "chi carica la chiama");
});

test("i bersagli: in «Usa con…» le seconde cose; un attrezzo in mano solo dove il menu lo mostra", () => {
  const usa = modelloFinto.conTe[0].voci[1];
  assert.deepEqual([...bersagli({ tipo: "usaCon", cosa: "batteria", voce: usa }, modelloFinto)], [["nicchia", "usa la batteria con la nicchia"]]);
  const mano = bersagli({ tipo: "inMano", attrezzo: "multiscanner", verbo: "analizza", etichetta: "Multiscanner" }, modelloFinto);
  assert.deepEqual([...mano.keys()], ["nicchia"], "la batteria che porti non si analizza: il suo menu non ha Analizza");
});

test("i suggerimenti accendono la cosa e il suo petalo", () => {
  assert.deepEqual([...accesiDa(modelloFinto)].sort(), ["comando:analizza la nicchia", "cosa:nicchia"]);
});

test("il ramo non si stringe mai sotto i 12 px (revisione 25, M3)", () => {
  // a 1280 × 720 il corpo più piccolo (attrezzi, «+N») è 15 × 0,88 = 13,2 px: si stringe al più fino a 0,91
  assert.ok(Math.abs(scalaMinimaPer(13.2) - 12 / 13.2) < 1e-9);
  assert.ok(13.2 * scalaMinimaPer(13.2) >= 12 - 1e-9);
  // sugli schermi grandi resta la scala minima di sempre
  assert.equal(scalaMinimaPer(17.3 * 0.88), MISURE.scalaMinima);
  // e se nemmeno a scala piena si arriva ai 12 px, non si stringe affatto
  assert.equal(scalaMinimaPer(10), 1);
  // la disposizione rispetta la scala minima che le si dà
  const gruppi = [gruppo("uscite", 6, 86, false), gruppo("qui", 9, 150), gruppo("azioni", 3, 96)];
  const d = disponiFilo(gruppi, W, "alto", "membrana", 60, 0.91);
  assert.ok(d.scala >= 0.91);
});
