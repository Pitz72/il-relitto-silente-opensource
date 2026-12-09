// Le prove della scena dei finali (43-le-scene-dei-finali.md): le frasi sono quelle del gioco, la scaletta
// segue la voce o la lettura, il suono non esce dalla nave, l'accensione dei reattori è un colpo solo.
//   node --test prove/finali.test.ts        (da app/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { battuteDelTesto, battuteDi, CON_LA_SCENA, DEL_COMPUTER, FRASI, frasiDi, testoDelTurno } from "../src/finali/frasi.ts";
const parole = (id: string) => FRASI.find((f) => f.id === id)!.testo.split(/\s+/).map((p) => p.toLowerCase().replace(/[^a-zà-ú0-9]/g, ""));
import { APERTURA, BATTITO, battito, CARTA_STELLE, CASSETTO, datiPerIlSuono, fermoPer, giroA, LANCETTA, lancettaA, LETTERE, luceDelTratto, MANI, metamorfosiA, MUSICA_DUE, nomi, ondaA, opacitaDetta, radioA, regia, respiro, SCRITTA, scrittaA, scritteInBasso, SPEGNE, SPINTA, TECA, tecaA, trattoA, VOLTA, type Ripresa } from "../src/finali/regia.ts";
import { PARTENZA, reattori } from "../src/intro/scala.ts";

// ---- le parole: quelle di finali.fav, lettera per lettera ------------------------------------
const FAV = readFileSync(new URL("../../relitto-silente/finali.fav", import.meta.url), "utf8").split(/\r?\n/);
/** Il testo fra virgolette di una regola del gioco, con le condizioni risolte e gli a capo veri. */
function testoDellaRegola(riga: string, vera: (condizione: string) => boolean): string {
  const da = riga.indexOf('"'), a = riga.lastIndexOf('"');
  assert.ok(da > 0 && a > da, "la regola ha il suo testo fra virgolette");
  return riga
    .slice(da + 1, a)
    .replace(/\[se ([^\]]+)\]([\s\S]*?)(?:\[altrimenti\]([\s\S]*?))?\[fine\]/g, (_, condizione: string, dentro: string, invece?: string) => (vera(condizione) ? dentro : (invece ?? "")))
    .replace(/\\n/g, "\n");
}
const RISVEGLIO = FAV.find((r) => r.includes('dire "Il portello interno si chiude'))!;
const VIVI = FAV[FAV.findIndex((r) => r.startsWith("# ★ «Vivi»")) + 1];
const PRIMA_NOTA = FAV[FAV.findIndex((r) => r.startsWith("# ★ «La prima nota»")) + 1];
const MANI_VUOTE = FAV[FAV.findIndex((r) => r.startsWith("# ★ «Mani vuote»")) + 1];
const STIVA_PIENA = FAV[FAV.findIndex((r) => r.startsWith("# ★ «La stiva piena»")) + 1];
const DOPPIO_FONDO = FAV[FAV.findIndex((r) => r.startsWith("# ★ «Doppio fondo»")) + 1];
const DUE_LETTERE = FAV[FAV.findIndex((r) => r.startsWith("# ✗★ «Due lettere»")) + 3];
const REGOLE = { vivi: VIVI, "prima-nota": PRIMA_NOTA, "mani-vuote": MANI_VUOTE, "stiva-piena": STIVA_PIENA, "doppio-fondo": DOPPIO_FONDO, "due-lettere": DUE_LETTERE };
/** L'ultimo turno di una partita di «Vivi» (o dell'altro finale con la scena), come lo stampa il motore: il risveglio,
 *  il finale, e quello che viene dopo. */
const ultimoTurno = (vera: (condizione: string) => boolean, finale = VIVI) =>
  testoDelTurno([{ testo: "Rientro nella stiva." }, { testo: testoDellaRegola(RISVEGLIO, vera) }, { testo: testoDellaRegola(finale, vera) }, { testo: "Fine della partita." }]);

test("le frasi della scena sono quelle di finali.fav, lettera per lettera", () => {
  assert.ok(RISVEGLIO && VIVI?.includes("vinci"), "il risveglio e «Vivi» si trovano nel file del gioco");
  assert.ok(PRIMA_NOTA?.includes("vinci") && PRIMA_NOTA !== VIVI, "«La prima nota» si trova nel file del gioco");
  for (const finale of CON_LA_SCENA) {
    if (finale === "due-lettere") continue; // senza risveglio: la sua prova è più giù
    assert.ok(REGOLE[finale]?.includes("vinci"), `la regola di «${finale}» si trova nel file del gioco`);
    const tutto = ultimoTurno(() => true, REGOLE[finale]), niente = ultimoTurno(() => false, REGOLE[finale]);
    for (const f of frasiDi(finale)) assert.ok((f.invece ? niente : tutto).replace(/\s+/g, " ").includes(f.testo), `«${f.id}» non è più nel testo del gioco: ${f.testo}`);
    // e nel testo del gioco non c'è una frase che la scena non conosce
    for (const t of [tutto, niente]) assert.deepEqual(battuteDelTesto(t)!.filter((b) => b.id === null), []);
  }
});

test("le battute si riconoscono nel testo dell'ultimo turno, con le varianti e senza", () => {
  const tutte = battuteDelTesto(ultimoTurno(() => true))!;
  assert.deepEqual(tutte.map((b) => b.id), frasiDi("vivi").map((f) => f.id));
  const nessuna = battuteDelTesto(ultimoTurno(() => false))!;
  assert.deepEqual(nessuna.map((b) => b.id), frasiDi("vivi").filter((f) => !f.se).map((f) => f.id));
  // «La prima nota»: le varianti sono il re del sonaglio e la strada di L.V., e non si scambia con la partenza di «Vivi»
  assert.deepEqual(frasiDi("prima-nota").filter((f) => f.se).map((f) => f.id), ["R3", "V5"]);
  assert.deepEqual(battuteDelTesto(ultimoTurno(() => true, PRIMA_NOTA))!.map((b) => b.id), frasiDi("prima-nota").map((f) => f.id));
  assert.deepEqual(battuteDelTesto(ultimoTurno(() => false, PRIMA_NOTA)), battuteDi([], "prima-nota"));
  // «Mani vuote»: il seme lasciato, il risuonatore restituito; la sua riga del registro è un'altra
  assert.deepEqual(frasiDi("mani-vuote").filter((f) => f.se).map((f) => f.id), ["R3", "M6", "M7"]);
  assert.deepEqual(battuteDelTesto(ultimoTurno(() => true, MANI_VUOTE))!.map((b) => b.id), frasiDi("mani-vuote").map((f) => f.id));
  assert.deepEqual(battuteDelTesto(ultimoTurno(() => false, MANI_VUOTE)), battuteDi([], "mani-vuote"));
  // «La stiva piena»: Yusuf richiama, oppure lo chiama lui: mai tutte e due, mai nessuna
  assert.deepEqual(battuteDelTesto(ultimoTurno(() => true, STIVA_PIENA)), battuteDi(["R3", "S3", "S5"], "stiva-piena"));
  assert.deepEqual(battuteDelTesto(ultimoTurno(() => false, STIVA_PIENA)), battuteDi([], "stiva-piena"));
  assert.deepEqual([["S3"], []].map((v) => battuteDi(v, "stiva-piena").map((b) => b.id).filter((x) => x === "S3" || x === "S4")), [["S3"], ["S4"]]);
  // «Doppio fondo»: di suo non ha varianti, e il suo pugno non si scambia con quello di «Vivi»
  assert.deepEqual(battuteDelTesto(ultimoTurno(() => true, DOPPIO_FONDO)), battuteDi(["R3"], "doppio-fondo"));
  assert.deepEqual(battuteDelTesto(ultimoTurno(() => false, DOPPIO_FONDO)), battuteDi([], "doppio-fondo"));
  // comincia dal portello e finisce alla riga del registro: quello che il motore stampa prima e dopo non è della scena
  assert.equal(tutte[0].testo, "Il portello interno si chiude alle mie spalle.");
  assert.match(tutte[tutte.length - 1].testo, /^Registro di bordo, .*Carico: nessuno\.$/);
  // gli apostrofi tipografici non cambiano niente
  assert.deepEqual(battuteDelTesto(ultimoTurno(() => false).replace(/'/g, "’"))!.map((b) => b.id), nessuna.map((b) => b.id));
});

test("un testo che non è un finale con il risveglio non fa la scena", () => {
  assert.equal(battuteDelTesto("La cifra sul visore è a zero, e il visore non ha più niente da dirmi."), null);
  // il risveglio senza la riga del registro (un finale che non la scrive): niente scena
  assert.equal(battuteDelTesto("Il portello interno si chiude alle mie spalle. Dormo."), null);
  // una frase cambiata dopo resta una battuta senza nome, al suo posto
  const cambiato = battuteDelTesto(ultimoTurno(() => false).replace("Lo apro.", "Lo apro piano."))!;
  const i = cambiato.findIndex((b) => b.id === null);
  assert.ok(i > 0 && cambiato[i].testo === "Lo apro piano." && cambiato[i - 1].id === "V1" && cambiato[i + 1].id === "V3", JSON.stringify(cambiato.slice(i - 1, i + 2)));
});

// ---- la scaletta ----------------------------------------------------------------------------
const PARTITA = battuteDi(["V5", "V6", "V13"]);
const ORDINE: Ripresa[] = ["nero", "risveglio", "oblo", "muso", "sola", "pugno", "plancia", "ripiano", "radio", "comandi", "partenza", "registro"];

for (const voce of [true, false]) {
  test(`la scaletta ${voce ? "con la voce" : "senza la voce"}: le inquadrature in fila, ogni frase nella sua`, () => {
    const r = regia(PARTITA, { voce });
    assert.deepEqual(r.tratti.map((x) => x.ripresa), ORDINE);
    assert.equal(r.tratti[0].inizio, 0);
    assert.equal(r.tratti[r.tratti.length - 1].fine, r.durata);
    r.tratti.forEach((x, i) => i && assert.equal(x.inizio, r.tratti[i - 1].fine, `fra «${r.tratti[i - 1].ripresa}» e «${x.ripresa}» non c'è un buco`));
    assert.ok(r.durata > 190 && r.durata < 240, `la scena dura ${r.durata} secondi`);
    r.dette.forEach((d, i) => {
      const tr = trattoA(r, d.inizio);
      assert.equal(tr.ripresa, d.ripresa, `«${d.id}» comincia nella sua inquadratura`);
      assert.ok(d.fine <= tr.fine, `«${d.id}» finisce nella sua inquadratura`);
      if (i) assert.ok(d.inizio >= r.dette[i - 1].fine, `«${d.id}» non parla sopra la frase di prima`);
      // il testo: entra, resta, esce, in quest'ordine, e mai sopra quello della frase dopo
      assert.ok(d.entra < d.pieno && d.pieno < d.esce && d.esce < d.via, `i tempi del testo di «${d.id}»: ${[d.entra, d.pieno, d.esce, d.via]}`);
      if (i && r.dette[i - 1].ripresa === d.ripresa) assert.ok(r.dette[i - 1].via <= d.entra + 0.26, `il testo di «${r.dette[i - 1].id}» se ne va prima che entri «${d.id}»`);
      assert.equal(opacitaDetta(d, (d.pieno + d.esce) / 2), 1);
    });
    // la scena comincia e finisce nel nero
    assert.equal(r.tratti[0].ripresa, "nero");
    assert.equal(luceDelTratto(trattoA(r, r.durata - 0.1), r.durata - 0.1), 0);
  });
}

test("senza la voce ogni frase resta ferma quanto serve a leggerla", () => {
  const r = regia(PARTITA, { voce: false });
  for (const d of r.dette) assert.ok(d.esce - d.pieno >= fermoPer(d.testo) - 0.05, `«${d.id}» resta ${(d.esce - d.pieno).toFixed(2)} s, ne servono ${fermoPer(d.testo)}`);
  // e con la voce la scena è più corta: i tempi sono i suoi
  assert.ok(regia(PARTITA, { voce: true }).durata < r.durata);
});

test("i momenti: il pugno si apre su «apro», il seme batte piano, la nave parte dopo il colpo", () => {
  const r = regia(PARTITA, { voce: true });
  const m = r.momenti, pugno = r.tratti.find((x) => x.ripresa === "pugno")!, partenza = r.tratti.find((x) => x.ripresa === "partenza")!;
  assert.ok(m.apre && m.apre[0] > pugno.inizio && m.apre[1] < pugno.fine);
  assert.ok(m.accende! > m.apre![1] - 0.5 && m.spegne! > m.accende! && m.torna! > m.spegne!);
  // mai più di un battito al secondo (43, §2): si contano le salite del seme in mezzo minuto
  assert.ok(BATTITO.periodo >= 1);
  let salite = 0;
  for (let t = m.torna! + 2, prima = battito(m, t); t < m.torna! + 32; t += 0.02) {
    const ora = battito(m, t);
    if (prima < 0.6 && ora >= 0.6) salite++;
    assert.ok(ora >= BATTITO.fondo - 1e-9 && ora <= 1, "il seme non si spegne più del tutto");
    prima = ora;
  }
  assert.ok(salite >= 10 && salite <= 30, `${salite} battiti in mezzo minuto`);
  // la partenza: le braci, la fiamma (i tempi del motore grafico), e la nave che si muove poco dopo
  assert.ok(m.braci! > partenza.inizio && Math.abs(m.fiamma! - m.braci! - PARTENZA.braci) < 0.011);
  assert.ok(m.parte! > m.fiamma! && m.parte! < m.fiamma! + 2 && m.sola! > m.parte!, "quando la voce finisce la nave se ne sta già andando");
  assert.ok(m.parte! - partenza.inizio + PARTENZA.dura < partenza.fine - partenza.inizio, "la nave arriva lontano prima che l'inquadratura finisca");
});

// ---- le due proposte dopo le note dell'autore (43, §14): spente di base ---------------------------
test("di base la scena si apre nel nero e si chiude sulla carta, com'era", () => {
  for (const voce of [true, false]) {
    const base = regia(PARTITA, { voce });
    assert.deepEqual(regia(PARTITA, { voce, apertura: "nero", chiusa: "carta" }), base);
    assert.equal(base.apertura, "nero");
    assert.equal(base.chiusa, "carta");
    assert.equal(base.momenti.stiva, null);
    assert.equal(base.momenti.volta, null);
    assert.equal(base.momenti.sfuma, null);
    assert.equal(giroA(base.momenti, base.durata), 0);
    assert.equal(scrittaA(base.momenti, base.durata), 1);
  }
});

test("l'apertura con la stiva cambia quello che si vede, non i tempi", () => {
  for (const voce of [true, false]) {
    const base = regia(PARTITA, { voce }), r = regia(PARTITA, { voce, apertura: "stiva" });
    assert.equal(r.durata, base.durata);
    assert.deepEqual(r.tratti, base.tratti);
    assert.deepEqual(r.dette, base.dette);
    assert.deepEqual(datiPerIlSuono(r), datiPerIlSuono(base));
    const s = r.momenti.stiva!, R1 = r.dette.find((d) => d.id === "R1")!, R4 = r.dette.find((d) => d.id === "R4")!, nero = r.tratti[0];
    // l'immagine c'è prima che lui parli: i secondi neri erano sembrati un guasto
    assert.ok(s.sale[0] < 1 && s.sale[1] > s.sale[0] && s.sale[1] <= R1.inizio + 0.5, `l'immagine sale fra ${s.sale}`);
    // «Il pavimento si avvicina»: il quadro cade per tutta la frase; su «Dormo» si spegne, e resta buio fino al risveglio
    assert.deepEqual(s.cade, [R4.inizio, R4.parole[R4.parole.length - 1]]);
    assert.equal(s.buio![0], s.cade![1]);
    assert.ok(s.buio![1] > s.buio![0] && s.buio![1] < nero.fine - 1, "fra il sonno e il risveglio resta un momento di nero");
  }
});

test("la chiusa sulle stelle: la camera si volta piano quando la nave è lontana, e la riga si scrive sul cielo", () => {
  for (const voce of [true, false]) {
    const base = regia(PARTITA, { voce }), r = regia(PARTITA, { voce, chiusa: "stelle" });
    const m = r.momenti, partenza = r.tratti.find((x) => x.ripresa === "partenza")!, registro = r.tratti.find((x) => x.ripresa === "registro")!;
    const V16 = r.dette.find((d) => d.id === "V16")!;
    // fino alla partenza è la stessa scena
    assert.deepEqual(r.tratti.slice(0, -2), base.tratti.slice(0, -2));
    assert.equal(partenza.inizio, base.tratti.find((x) => x.ripresa === "partenza")!.inizio);
    // la camera si volta quando la nave è già lontana, in tanti secondi quanti dice la regia
    const [da, a] = m.volta!;
    assert.ok(Math.abs(da - (m.parte! + VOLTA.dopo)) < 0.011 && Math.abs(a - da - VOLTA.dura) < 0.011);
    assert.ok(VOLTA.dopo > 0.8 * PARTENZA.dura, "quando la camera si volta la nave ha fatto quasi tutta la sua strada");
    assert.ok(da > m.sola! + 5, "la voce ha finito da un pezzo");
    // parte da ferma, non torna mai indietro, si ferma; e va piano: una stella ci mette più di sei secondi ad
    // attraversare il quadro (animazioni solenni: niente che corra)
    assert.equal(giroA(m, da - 1), 0);
    assert.equal(giroA(m, a + 1), VOLTA.gradi);
    assert.ok(giroA(m, da + 0.1) < 0.05 && VOLTA.gradi - giroA(m, a - 0.1) < 0.05, "parte e si ferma senza strappo");
    let veloce = 0;
    for (let t = da, prima = 0; t <= a + 0.5; t += 0.05) {
      const ora = giroA(m, t);
      assert.ok(ora >= prima - 1e-9, `a ${t.toFixed(2)} s la camera torna indietro`);
      veloce = Math.max(veloce, (ora - prima) / 0.05);
      prima = ora;
    }
    assert.ok(PARTENZA.fov / veloce > 6, `a passo pieno la camera fa ${veloce.toFixed(1)} gradi al secondo`);
    assert.ok(VOLTA.gradi >= 90 && VOLTA.gradi <= 180, "il Sole resta alle spalle");
    // niente nero fra la nave che se ne va, il cielo e la riga: è una ripresa sola
    for (const x of [partenza, registro]) assert.ok(x.entra === 0 && x.esce === 0 && x.nero === 0, `«${x.ripresa}» non passa dal nero`);
    for (let t = partenza.inizio; t <= r.durata; t += 0.5) assert.equal(luceDelTratto(trattoA(r, t), t), 1);
    assert.equal(registro.fine, r.durata);
    // la riga del registro comincia poco prima che la camera sia ferma (la penna scrive mentre il cielo finisce di
    // scorrere), e la prima riga scritta comincia con la sua prima parola
    assert.ok(Math.abs(V16.inizio - (a - VOLTA.anticipo)) < 0.011, `la riga comincia a ${V16.inizio}, la camera si ferma a ${a}`);
    assert.equal(m.righe[0].da, V16.parole[0]);
    // la scritta resta dopo l'ultima parola, se ne va, e prima dei titoli resta il cielo da solo
    const [via, andata] = m.sfuma!;
    assert.ok(Math.abs(via - (V16.fine + SCRITTA.resta)) < 0.011 && via > m.righe[m.righe.length - 1].a);
    assert.equal(scrittaA(m, via - 0.01), 1);
    assert.equal(scrittaA(m, andata), 0);
    assert.ok(andata < r.durata - 1 && scrittaA(m, r.durata) === 0, "i titoli salgono sul cielo vuoto");
    // il suono: le stesse voci; la musica resta alta per tutto il tempo in cui la camera si volta, e torna sotto
    // prima che il computer di bordo parli
    const suono = datiPerIlSuono(r);
    assert.deepEqual(suono.voci.map((v) => v.sigla), datiPerIlSuono(base).voci.map((v) => v.sigla));
    assert.ok(suono.sale![0] < da && suono.sale![1] > da + VOLTA.dura * 0.7 && suono.sale![1] < V16.inizio);
  }
});

test("le due proposte stanno insieme: la stiva all'inizio, le stelle alla fine", () => {
  const r = regia(PARTITA, { voce: true, apertura: "stiva", chiusa: "stelle" });
  assert.ok(r.momenti.stiva && r.momenti.volta && r.momenti.sfuma);
  assert.deepEqual(r.momenti.stiva, regia(PARTITA, { voce: true, apertura: "stiva" }).momenti.stiva);
  assert.deepEqual(r.tratti, regia(PARTITA, { voce: true, chiusa: "stelle" }).tratti);
  // la scena con le voci sta sotto i quattro minuti: la camera che si volta la allunga di una ventina di secondi
  const base = regia(PARTITA, { voce: true });
  assert.ok(r.durata > base.durata + 10 && r.durata < base.durata + 30 && r.durata < 245, `${base.durata} → ${r.durata}`);
});

test("la chiusa carta-stelle: si scrive sulla carta, si trasforma nello spazio, poi svanisce prima dei titoli", () => {
  const r = regia(PARTITA, { voce: true, chiusa: "carta-stelle" });
  const m = r.momenti, V16 = r.dette.find((d) => d.id === "V16")!;
  assert.ok(m.trasforma && m.sfuma && !m.volta);
  const [t0, t1] = m.trasforma!, [s0, s1] = m.sfuma!;
  assert.ok(t0 > V16.fine && Math.abs(t0 - (V16.fine + CARTA_STELLE.pausa)) < 0.011);
  assert.ok(Math.abs(t1 - t0 - CARTA_STELLE.trasforma) < 0.011);
  assert.equal(metamorfosiA(m, V16.fine), 0);
  assert.ok(metamorfosiA(m, (t0 + t1) / 2) > 0.4 && metamorfosiA(m, (t0 + t1) / 2) < 0.6);
  assert.equal(metamorfosiA(m, t1), 1);
  assert.ok(s0 > t1 && s1 > s0 && s1 < r.durata - 1);
  assert.equal(scrittaA(m, t1), 1);
  assert.equal(scrittaA(m, r.durata), 0);
});

// ---- il suono --------------------------------------------------------------------------------
test("il suono della scena: fuori dalla nave si sentono solo la voce e la musica", () => {
  for (const varianti of [["V5", "V6", "V13"], [], ["R3", "V7", "V8", "V9"]]) {
    for (const voce of [true, false]) {
      const r = regia(battuteDi(varianti), { voce });
      const s = datiPerIlSuono(r);
      const fuori = r.tratti.filter((x) => x.ripresa === "muso" || x.ripresa === "sola" || x.ripresa === "partenza");
      assert.equal(fuori.length, 3);
      const colpi = [s.portello, ...s.fermi, s.casco, ...s.tic, ...s.rele, s.spinta].filter((x): x is number => x !== null);
      for (const x of fuori) {
        for (const t of colpi) assert.ok(t < x.inizio || t >= x.fine, `un suono della nave a ${t} s, nell'inquadratura da fuori «${x.ripresa}»`);
        for (const a of s.aria) assert.ok(a.a <= x.inizio + 0.001 || a.da >= x.fine, `l'aria della nave (${a.da}–${a.a}) nell'inquadratura da fuori «${x.ripresa}»`);
        if (s.re) assert.ok(s.re[1] <= x.inizio || s.re[0] >= x.fine);
      }
      // la voce: una presa per frase, in ordine; senza la voce, nessuna
      assert.equal(s.voci.length, voce ? r.dette.length : 0);
      s.voci.forEach((v, i) => i && assert.ok(v.t > s.voci[i - 1].t));
      // la musica entra con il pugno, sale quando la voce ha finito sulla partenza, torna sotto prima della riga
      const pugno = r.tratti.find((x) => x.ripresa === "pugno")!, registro = r.tratti.find((x) => x.ripresa === "registro")!;
      assert.equal(s.musica, pugno.inizio);
      assert.ok(s.sale && s.sale[0] > r.momenti.sola! && s.sale[1] < registro.inizio && s.sale[1] - s.sale[0] > 8);
      // il re del reattore: solo se la frase c'è, nel nero, e mai sotto la musica
      assert.equal(s.re !== null, varianti.includes("R3"));
      if (s.re) assert.ok(s.re[1] < r.tratti[1].inizio + 0.001 && s.re[1] < s.musica!);
      assert.equal(s.durata, r.durata);
    }
  }
});

// ---- la riga del registro: la scrive e la legge sempre William (omaggio a Star Trek) -------------
test("la riga del registro la scrive e la dice William, come le altre frasi della scena", () => {
  assert.equal(DEL_COMPUTER.size, 0, "nessuna frase della scena è affidata al computer di bordo");
  const r = regia(PARTITA, { voce: true });
  const detta = r.dette.find((d) => d.id === "V16")!;
  assert.ok(detta.sentita, "con la voce di William la riga del registro si sente");
  assert.ok(r.momenti.righe.length >= 2 && r.momenti.righe.every((x, i, tutte) => x.a > x.da && (!i || x.da >= tutte[i - 1].a)), "le righe una dopo l'altra");
  // senza la voce di William non si sente nessuna frase (tutte si leggono a schermo)
  assert.ok(!regia(PARTITA, { voce: false, computer: true }).dette.some((d) => d.sentita));
  assert.ok(!regia(PARTITA, { voce: false }).dette.some((d) => d.sentita));
  assert.ok(r.dette.every((d) => d.sentita));
});

test("tutte le battute di William (compresa V16) stanno nella tabella del motore audio", () => {
  const rust = readFileSync(new URL("../src-tauri/src/mondo/musica_file.rs", import.meta.url), "utf8");
  const registri = /pub const REGISTRI_FP: \[[^\]]+\] = \[([^\]]*)\];/.exec(rust);
  assert.ok(registri, "mondo/musica_file.rs esporta ancora REGISTRI_FP");
  const coppie = [...registri[1].matchAll(/\("(\w+)", Pezzo::(\w+)\)/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(coppie.map((c) => c[0]), [...DEL_COMPUTER]);
  const provvisorie = /pub const VOCI_FP: [^=]+= \[([^;]+)\];/.exec(rust)![1];
  for (const f of FRASI) if (!DEL_COMPUTER.has(f.id)) assert.ok(provvisorie.includes(`("${f.id}", "FP-${f.id}.mp3")`), `«${f.id}» nella tabella del motore`);
});

// ---- «La prima nota» (43, §19) ----------------------------------------------------------------
test("«La prima nota»: come «Vivi» fino ai comandi, poi resta dentro la nave fino al registro", () => {
  for (const voce of [true, false]) {
    const r = regia(battuteDi([], "prima-nota"), { voce, apertura: "stiva", chiusa: "carta-stelle" });
    const come = regia(battuteDi([]), { voce, apertura: "stiva", chiusa: "carta-stelle" });
    assert.deepEqual(r.tratti.map((x) => x.ripresa), ["nero", "risveglio", "oblo", "muso", "sola", "pugno", "plancia", "ripiano", "comandi", "reattore", "accordo", "luci", "registro"]);
    // senza le frasi delle varianti le due scene sono la stessa, al centesimo, fino ai comandi
    const n = r.tratti.findIndex((x) => x.ripresa === "reattore");
    assert.deepEqual(r.tratti.slice(0, n), come.tratti.slice(0, n));
    r.tratti.forEach((x, i) => i && assert.equal(x.inizio, r.tratti[i - 1].fine));
    assert.ok(r.durata > 195 && r.durata < 235, `dura ${r.durata} s`);
    for (const d of r.dette) assert.ok(d.entra < d.pieno && d.pieno < d.esce && d.esce < d.via && d.via <= trattoA(r, d.inizio).fine, `i tempi del testo di «${d.id}»`);
    if (!voce) for (const d of r.dette) assert.ok(d.esce - d.pieno >= fermoPer(d.testo) - 0.05, `«${d.id}» resta ${(d.esce - d.pieno).toFixed(2)} s`);
  }
});

test("«La prima nota»: le due luci cominciano l'una contro l'altra, e sulla frase battono insieme", () => {
  const r = regia(battuteDi([], "prima-nota"), { voce: true, chiusa: "carta-stelle" });
  const m = r.momenti, re = m.reattore!, accordo = r.tratti.find((x) => x.ripresa === "accordo")!, luci = r.tratti.find((x) => x.ripresa === "luci")!;
  const N2 = r.dette.find((d) => d.id === "N2")!, N3 = r.dette.find((d) => d.id === "N3")!, N4 = r.dette.find((d) => d.id === "N4")!;
  assert.equal(respiro(m, re.alza[0]), 0, "la linea è piatta finché il reattore non ricomincia");
  /** i colmi di una luce fra due istanti */
  const colmi = (luce: (t: number) => number, da: number, a: number) => {
    const c: number[] = [];
    for (let t = da; t < a; t += 0.01) if (luce(t) > luce(t - 0.01) && luce(t) >= luce(t + 0.01) && luce(t) > 0.9) c.push(t);
    return c;
  };
  const verde = (t: number) => battito(m, t), ambra = (t: number) => respiro(m, t);
  const distanza = (t: number) => Math.min(...colmi(ambra, t - 3, t + 3).map((x) => Math.abs(x - t)));
  const prima = colmi(verde, accordo.inizio + 0.1, accordo.inizio + 2.4), dopo = colmi(verde, N2.inizio - 0.4, luci.fine - luci.esce - luci.nero);
  assert.ok(prima.length >= 1 && distanza(prima[0]) > 0.75, `all'inizio i due colmi distano ${distanza(prima[0]).toFixed(2)} s`);
  assert.ok(dopo.length >= 7 && dopo.every((t) => distanza(t) < 0.03), "dalla frase in poi i colmi cadono insieme");
  // mai più di un battito al secondo, e nessuno scatto, neanche mentre il seme cambia passo
  for (const luce of [verde, ambra]) {
    const c = colmi(luce, re.alza[1] + 0.5, luci.fine);
    c.forEach((t, i) => i && assert.ok(t - c[i - 1] > 1.6 && t - c[i - 1] < 3, `fra due colmi ${(t - c[i - 1]).toFixed(2)} s`));
    for (let t = accordo.inizio; t < luci.fine; t += 0.02) assert.ok(Math.abs(luce(t + 0.02) - luce(t)) < 0.09, `uno scatto a ${t.toFixed(2)} s`);
  }
  // le luci della plancia si spengono una dopo l'altra mentre lui parla: su «Basta così.» restano le due
  assert.equal(m.spengono.length, SPEGNE.quante);
  m.spengono.forEach((t, i) => assert.ok(t >= N3.inizio && (!i || t > m.spengono[i - 1] + 1) && t + SPEGNE.dura <= N4.inizio + 0.01, `la luce ${i + 1} a ${t}`));
});

test("«La prima nota»: la musica arriva sul re con le due luci, se ne va, e la nota tace quando la carta diventa spazio", () => {
  for (const voce of [true, false]) {
    const r = regia(battuteDi(["R3"], "prima-nota"), { voce, apertura: "stiva", chiusa: "carta-stelle" });
    const s = datiPerIlSuono(r), m = r.momenti, registro = r.tratti.find((x) => x.ripresa === "registro")!;
    assert.equal(s.brano, "C2");
    assert.equal(datiPerIlSuono(regia(PARTITA, { voce })).brano, "C1");
    assert.ok(s.accordo === m.reattore!.accorda[1] && s.accordo - s.musica! > 40);
    assert.ok(s.congeda![1] < registro.inizio, "sotto la riga del registro la musica non c'è più");
    const [comincia, piena, cala, via] = s.canto!;
    assert.ok(comincia > s.musica! && piena > comincia && cala === m.trasforma![0] && via === m.trasforma![1]);
    assert.equal(s.sale, null);
    for (const x of r.tratti.filter((y) => y.ripresa === "muso" || y.ripresa === "sola")) assert.ok(comincia > x.fine);
  }
});

test("«Vivi»: sullo schermo del reattore la linea si alza mentre lui dà la spinta, ed è un'onda prima dello stacco", () => {
  for (const voce of [true, false]) {
    const r = regia(PARTITA, { voce }), m = r.momenti, comandi = r.tratti.find((x) => x.ripresa === "comandi")!;
    assert.deepEqual(ondaA(m, m.spinta! + 0.5), [0, 0]);
    assert.ok(m.schermo![1] - m.schermo![0] > 1.5 && m.schermo![1] < comandi.fine, `si alza in ${(m.schermo![1] - m.schermo![0]).toFixed(2)} s`);
    assert.deepEqual(ondaA(m, comandi.fine), [1, SPINTA.luce]);
    // in «La prima nota» nello stesso punto è ancora piatta
    const n = regia(battuteDi([], "prima-nota"), { voce });
    assert.deepEqual(ondaA(n.momenti, n.tratti.find((x) => x.ripresa === "comandi")!.fine), [0, 0]);
  }
});

// ---- i reattori alla partenza ------------------------------------------------------------------
test("alla partenza i reattori scoppiano una volta, e poi tengono", () => {
  const P = PARTENZA, fiamma = P.accende + P.braci;
  assert.deepEqual(reattori("partenza", P.accende - 0.1), { forza: 0, lunga: 0.2, brace: 0, vampa: 0 });
  // le braci si scaldano, senza fiamma
  const braci = reattori("partenza", fiamma - 0.3);
  assert.ok(braci.forza === 0 && braci.vampa === 0 && braci.brace > 0.5);
  // il colpo: in meno di un quarto di secondo è al colmo, più del doppio della spinta che poi tiene
  let colmo = reattori("partenza", fiamma), quando = fiamma;
  for (let t = fiamma; t < fiamma + 1; t += 0.01) {
    const ora = reattori("partenza", t);
    if (ora.forza > colmo.forza) [colmo, quando] = [ora, t];
  }
  assert.ok(quando - fiamma < 0.25 && colmo.forza > 2 * P.spinta && colmo.vampa > 2, `${(quando - fiamma).toFixed(2)} s: ${JSON.stringify(colmo)}`);
  // un colpo solo: da lì la forza cala sempre, fino alla sua misura
  let prima = colmo.forza;
  for (let t = quando + 0.05; t < fiamma + 6; t += 0.05) {
    const ora = reattori("partenza", t).forza;
    assert.ok(ora <= prima + 1e-9, `a ${t.toFixed(2)} s la fiamma risale`);
    prima = ora;
  }
  const tiene = reattori("partenza", fiamma + 5);
  assert.ok(Math.abs(tiene.forza - P.spinta) < 0.02 * P.spinta && Math.abs(tiene.vampa - 1) < 0.02 && tiene.brace < 0.01 && tiene.lunga > 0.99);
  // la spinta che tiene è più forte di quella dell'intro
  assert.ok(P.spinta > reattori("scala", 0.5).forza);
  // con il movimento ridotto si accendono senza il colpo
  for (let t = fiamma; t < fiamma + 6; t += 0.05) assert.ok(reattori("partenza", t, { accende: P.accende, parte: P.parte, quieta: true }).forza <= P.spinta + 1e-9);
  // e la nave comincia ad andare poco dopo il colpo
  assert.ok(P.parte > fiamma && P.parte < fiamma + 2);
});

// ---- «Mani vuote» (43, §24) ------------------------------------------------------------------
test("«Mani vuote»: i guanti, i tre strumenti, il palmo solo se c'è qualcosa da dire, l'aria", () => {
  for (const voce of [true, false])
    for (const varianti of [[], ["M6"], ["M7"], ["R3", "M6", "M7"]]) {
      const r = regia(battuteDi(varianti, "mani-vuote"), { voce, apertura: "stiva", chiusa: "carta-stelle" });
      const palmo = varianti.some((v) => v !== "R3") ? ["palmo"] : [];
      assert.deepEqual(r.tratti.map((x) => x.ripresa), ["nero", "risveglio", "oblo", "muso", "sola", "mani", "scanner", "radar", "visore", ...palmo, "radio", "finestra", "registro"]);
      r.tratti.forEach((x, i) => i && assert.equal(x.inizio, r.tratti[i - 1].fine));
      for (const d of r.dette) assert.ok(d.entra < d.pieno && d.pieno < d.esce && d.esce < d.via && d.via <= trattoA(r, d.inizio).fine, `i tempi del testo di «${d.id}»`);
      if (!voce) for (const d of r.dette) assert.ok(d.esce - d.pieno >= fermoPer(d.testo) - 0.05, `«${d.id}» resta ${(d.esce - d.pieno).toFixed(2)} s`);
      // i guanti si aprono su «Sono vuote.», e lo stacco li aspetta
      const mani = r.tratti.find((x) => x.ripresa === "mani")!, vuote = r.dette.find((d) => d.id === "M2")!;
      assert.equal(r.momenti.mani![0], vuote.inizio);
      assert.ok(mani.fine >= r.momenti.mani![1] + MANI.fermi - 0.02);
      // ogni strumento resta abbastanza da leggerlo
      for (const q of ["scanner", "radar", "visore"]) {
        const x = r.tratti.find((y) => y.ripresa === q)!;
        assert.ok(x.fine - x.inizio >= 4, `«${q}» dura ${(x.fine - x.inizio).toFixed(1)} s`);
      }
      // la riga del registro è la sua, scritta riga per riga
      assert.equal(r.momenti.righe.at(-1)!.testo, "Nessun evento da registrare.");
      assert.ok(r.momenti.trasforma && r.momenti.sfuma);
    }
});

test("«Mani vuote»: niente musica, e l'aria della plancia fino alla carta che diventa spazio", () => {
  for (const chiusa of ["carta", "carta-stelle"] as const) {
    const r = regia(battuteDi([], "mani-vuote"), { voce: true, chiusa }), s = datiPerIlSuono(r);
    assert.deepEqual([s.musica, s.sale, s.canto, s.congeda, s.accordo, s.spinta], [null, null, null, null, null, null]);
    const mani = r.tratti.find((x) => x.ripresa === "mani")!, registro = r.tratti.find((x) => x.ripresa === "registro")!;
    assert.equal(s.quiete![0], mani.inizio);
    assert.ok(s.quiete![2] >= registro.voce[1] && s.quiete![3] <= r.durata);
    if (chiusa === "carta-stelle") assert.deepEqual(s.quiete!.slice(2), r.momenti.trasforma);
    // il radar batte dove si vede: dall'oblò, e da vicino
    const radar = r.tratti.find((x) => x.ripresa === "radar")!;
    assert.ok(s.tic.some((t) => t > radar.inizio && t < radar.fine));
    // nessuna didascalia parla di una musica che non c'è
    assert.ok(r.sottotitoli.every((x) => !x.testo.includes("musica")), JSON.stringify(r.sottotitoli));
  }
  // gli altri due finali restano com'erano
  for (const f of ["vivi", "prima-nota"] as const) assert.equal(datiPerIlSuono(regia(battuteDi([], f), { voce: true })).quiete, null);
});

// ---- «La stiva piena» -----------------------------------------------------------------------
test("«La stiva piena»: la stiva, il risuonatore, la radio, il margine, la notte, il cielo", () => {
  for (const voce of [true, false])
    for (const varianti of [[], ["S3"], ["S5"], ["R3", "S3", "S5"]]) {
      const r = regia(battuteDi(varianti, "stiva-piena"), { voce, apertura: "stiva", chiusa: "carta-stelle" });
      const m = r.momenti, v = m.voci!;
      const tratto = (x: Ripresa) => r.tratti.find((y) => y.ripresa === x)!;
      assert.deepEqual(r.tratti.map((x) => x.ripresa), ["nero", "risveglio", "oblo", "muso", "sola", "vuota", "arnese", "radio", "margine", "notte", "assente", "registro"]);
      r.dette.forEach((d, i) => i && assert.ok(d.inizio >= r.dette[i - 1].fine, `«${d.id}» non parla sopra la frase di prima`));
      // le vene si accendono in fila, dentro la loro inquadratura, e prima dello stacco sono tutte accese
      assert.ok(v.lume > tratto("vuota").inizio && v.lume < tratto("vuota").fine - 3, "la luce ha il tempo di salire");
      assert.ok(v.vene[0] > tratto("arnese").inizio && v.vene[0] < v.vene[1] && v.vene[1] < v.vene[2] && v.vene[2] + 1.8 < tratto("arnese").fine, `le vene: ${v.vene}`);
      // la lancetta parte dal rosso, entra nel verde quando lui lo dice, ed è ferma prima che il quadrante vada nel nero
      const S6 = r.dette.find((d) => d.id === "S6")!, verde = S6.parole[S6.testo.split(" ").indexOf("verde")];
      const mar = tratto("margine");
      assert.equal(lancettaA(m, mar.inizio), LANCETTA.da);
      assert.ok(Math.abs(lancettaA(m, verde + 0.2) - LANCETTA.verde) < 0.06, `su «verde» la lancetta è a ${lancettaA(m, verde + 0.2).toFixed(2)}`);
      assert.ok(m.lancetta![1] <= mar.fine - mar.nero - mar.esce, "la lancetta è ferma prima del nero");
      // Yusuf chiama: la spia sale e scende, poi la linea è aperta; se chiama lui, non lampeggia niente
      const radio = tratto("radio"), chiama = varianti.includes("S3");
      assert.equal(m.chiama, chiama);
      assert.ok(m.linea! > radio.inizio && m.linea! < radio.fine - 2);
      assert.ok(chiama ? radioA(m, radio.inizio + 1.7) > 0.9 : radioA(m, m.linea! - 0.01) === 0, "la spia della radio");
      assert.ok(Math.abs(radioA(m, radio.fine - 0.1) - 0.8) < 1e-6, "la linea resta aperta");
    }
});

test("«La stiva piena»: la luce dei nomi non si spegne, non scatta, e non batte più di una volta al secondo", () => {
  let prima = nomi(0), su = false, colmi = 0;
  for (let t = 0.02; t < 120; t += 0.02) {
    const ora = nomi(t);
    assert.ok(ora >= 0.3 && ora <= 1 && Math.abs(ora - prima) < 0.03, `a ${t.toFixed(2)}: ${prima} → ${ora}`);
    if (su && ora < prima) colmi++;
    if (ora !== prima) su = ora > prima;
    prima = ora;
  }
  assert.ok(colmi > 30 && colmi < 60, `${colmi} colmi in due minuti`);
});

test("«La stiva piena»: il coro fino al quadrante, il brusio di notte, niente fuori, l'accordo quando la carta diventa spazio", () => {
  for (const voce of [true, false])
    for (const varianti of [[], ["S3", "S5"]]) {
      const r = regia(battuteDi(varianti, "stiva-piena"), { voce, chiusa: "carta-stelle" }), s = datiPerIlSuono(r);
      const tratto = (x: Ripresa) => r.tratti.find((y) => y.ripresa === x)!;
      assert.equal(s.brano, "C3");
      assert.ok(s.musica! > tratto("vuota").voce[1] && s.musica! < r.momenti.voci!.vene[2] - 2, "il coro ha il tempo di salire prima di «tutte insieme»");
      // una copia sola del brano basta: resta pieno cinquantasei secondi
      assert.ok(s.congeda![1] - s.musica! < 56, `la musica suona ${(s.congeda![1] - s.musica!).toFixed(1)} s`);
      assert.ok(s.congeda![1] <= tratto("notte").inizio, "di notte la musica non c'è");
      assert.equal(s.chiude, r.momenti.trasforma![0]);
      // l'accordo è lungo nove secondi, e finisce con la scena
      assert.ok(r.durata - s.chiude! > 9, `dall'accordo alla fine ci sono ${(r.durata - s.chiude!).toFixed(1)} s`);
      // fuori non c'è suono: il brusio e l'aria si spengono allo stacco
      const fuori = tratto("assente");
      const spento = s.brusio.find((b) => b.t === fuori.inizio)!;
      assert.ok(spento.livello === -120 && spento.in < 0.1);
      assert.ok(!s.brusio.some((b) => b.t > fuori.inizio && b.t < fuori.fine));
      for (const a of s.aria) assert.ok(a.a <= fuori.inizio || a.da >= fuori.fine, `l'aria da ${a.da} a ${a.a} si sente fuori`);
      s.brusio.forEach((b, i) => i && assert.ok(b.t > s.brusio[i - 1].t, "i punti del brusio sono in fila"));
      assert.equal(s.brusio[s.brusio.length - 1].livello, -120);
    }
});

// ---- «Doppio fondo» -------------------------------------------------------------------------
test("«Doppio fondo»: il pugno con il seme scuro, le voci vendute, il margine in fretta, il cassetto, la teca", () => {
  for (const voce of [true, false])
    for (const varianti of [[], ["R3"]]) {
      const r = regia(battuteDi(varianti, "doppio-fondo"), { voce, apertura: "stiva", chiusa: "carta-stelle" });
      const m = r.momenti, v = m.fondo!;
      const tratto = (x: Ripresa) => r.tratti.find((y) => y.ripresa === x)!;
      const detta = (id: string) => r.dette.find((d) => d.id === id)!;
      assert.deepEqual(r.tratti.map((x) => x.ripresa), ["nero", "risveglio", "oblo", "muso", "sola", "pugno", "vendute", "affare", "cassetto", "teca", "registro"]);
      r.dette.forEach((d, i) => i && assert.ok(d.inizio >= r.dette[i - 1].fine, `«${d.id}» non parla sopra la frase di prima`));
      // la mano si apre fra le prime due frasi, e il seme non si accende mai
      assert.ok(m.apre![0] > detta("D1").fine && detta("D2").inizio >= m.apre![0] + 2.9 && m.apre![0] + APERTURA < tratto("pugno").fine);
      for (let t = 0; t < r.durata; t += 0.5) assert.equal(battito(m, t), 0);
      assert.ok(m.avvicina![0] >= m.apre![1], "la camera non si muove mentre il pugno si apre");
      // le voci si spengono dentro la loro inquadratura; la lancetta entra nel verde su «verde», e ci mette meno che in «La stiva piena»
      assert.ok(v.spegne[0] > detta("D4").inizio && v.spegne[1] < tratto("vendute").fine, `${v.spegne}`);
      const verde = detta("D5").parole[detta("D5").testo.split(" ").indexOf("verde.")];
      assert.ok(Math.abs(lancettaA(m, verde + 0.2) - LANCETTA.verde) < 0.06 && LANCETTA.inFretta < LANCETTA.sale);
      assert.ok(m.lancetta![0] >= tratto("affare").inizio && m.lancetta![1] <= tratto("affare").fine, "la lancetta è ferma prima dello stacco");
      // il cassetto si vede aperto, da sopra e da dentro, poi si chiude, e resta il buio
      const c = tratto("cassetto");
      assert.ok(v.cassetto[0] - c.inizio > 2 && v.cassetto[1] - v.cassetto[0] > 0.8 && c.fine - v.cassetto[2] > 1.2, `${v.cassetto} in ${c.inizio}–${c.fine}`);
      assert.ok(Math.abs((v.cassetto[2] - v.cassetto[1]) * 24 - CASSETTO.fotogrammi) < 0.5, "78 fotogrammi a 24 al secondo");
      // nella teca: buio finché lui dice «batte», poi due battiti, un pezzo di buio, e uno
      const te = tratto("teca");
      let colmi = 0, buio = 0, lungo = 0, prima = 0, su = false;
      for (let t = te.inizio; t < te.fine; t += 0.02) {
        const ora = tecaA(m, t);
        assert.ok(ora <= TECA.colmo && Math.abs(ora - prima) < 0.05, `a ${t.toFixed(2)}: ${prima} → ${ora}`);
        if (su && ora < prima) colmi++;
        if (ora !== prima) su = ora > prima;
        buio = ora === 0 && t > v.battiti[0] ? buio + 0.02 : 0;
        lungo = Math.max(lungo, buio);
        prima = ora;
      }
      assert.equal(tecaA(m, v.battiti[0]), 0);
      assert.equal(colmi, 3);
      assert.ok(lungo > 5, `il buio più lungo è di ${lungo.toFixed(1)} s`);
      assert.ok(v.battiti[2] + TECA.sale + TECA.cala < te.fine - te.nero - te.esce, "l'ultimo battito finisce prima del nero");
    }
});

test("«Doppio fondo»: il brusio da giù, poi la musica; il brusio finisce su «vendo», e con il registro c'è solo l'aria", () => {
  for (const voce of [true, false]) {
    const r = regia(battuteDi([], "doppio-fondo"), { voce, chiusa: "carta-stelle" }), s = datiPerIlSuono(r);
    const tratto = (x: Ripresa) => r.tratti.find((y) => y.ripresa === x)!;
    assert.equal(s.brano, "C4");
    assert.ok(s.musica! >= tratto("vendute").inizio, "nel pugno la musica non c'è ancora");
    assert.ok(s.congeda![1] <= tratto("registro").inizio, "con il registro la musica non c'è più");
    assert.deepEqual(s.brusio.map((b) => b.livello > -100), [true, true, false]);
    assert.ok(s.brusio[0].t > tratto("pugno").inizio && s.brusio[0].sordo > 0.8 && s.brusio[1].sordo === 0);
    assert.deepEqual(s.cassetto, r.momenti.fondo!.cassetto.slice(1));
    assert.equal(s.chiude, null);
    // dopo il risveglio l'aria della plancia si sente nel pugno e sul registro, mai fuori
    for (const a of s.aria) for (const x of ["muso", "sola"] as const) assert.ok(a.a <= tratto(x).inizio || a.da >= tratto(x).fine);
    assert.equal(s.aria[s.aria.length - 1].a, r.momenti.trasforma![0]);
  }
  for (const f of ["vivi", "prima-nota", "mani-vuote", "stiva-piena"] as const) assert.equal(datiPerIlSuono(regia(battuteDi([], f), { voce: true })).cassetto, null);
});

// ---- «Due lettere» (43, §27) ------------------------------------------------------------------
/** L'ultimo turno di una partita di «Due lettere», come lo stampa il motore: quello che lui ha fatto, il finale con le
 *  condizioni di quella partita (`fatti`: «il giocatore ha il risuonatore», «il giocatore è sullo scafo»…), e il messaggio
 *  della partita finita. */
function ultimoTurnoDue(fatti: readonly string[]): string {
  const vera = (c: string) =>
    c.split(" e ").every((a) => {
      const no = / non /.test(a);
      return fatti.includes(a.replace(" non ", " ")) !== no;
    });
  return testoDelTurno([{ testo: "Aspetto." }, { testo: testoDellaRegola(DUE_LETTERE, vera) }, { testo: "(La partita è finita. Scrivi ANNULLA per tornare indietro di un turno, RICOMINCIA per ripartire da capo, CARICA per riprendere un salvataggio o FINE per uscire.)" }]);
}
const TUTTO_DUE = ["il giocatore ha il risuonatore", "il giocatore è sullo scafo", "il giocatore è nella sala delle teche", "il giocatore ha la taglierina", "il segno è firma", "la fuga è iniziata"];

test("«Due lettere»: le frasi sono quelle di finali.fav, e si riconoscono in ogni partita", () => {
  assert.ok(DUE_LETTERE?.includes("perdi") && DUE_LETTERE.includes("La cifra sul visore"), "la regola di «Due lettere» si trova nel file del gioco");
  const partite: [string[], string[]][] = [
    [TUTTO_DUE, ["L1", "L2", "L3", "L5", "L6", "L8", "L9", "L10", "L12", "L13"]],
    [[], ["L1", "L4", "L11", "L14"]],
    [["il giocatore ha la taglierina"], ["L1", "L4", "L7", "L8", "L9", "L10", "L14"]],
    [["il giocatore ha il risuonatore", "il giocatore ha la taglierina", "il giocatore è nella sala delle teche"], ["L1", "L2", "L4", "L5", "L7", "L8", "L9", "L10", "L14"]],
    [["il giocatore è sullo scafo", "la fuga è iniziata", "il segno è firma"], ["L1", "L3", "L11", "L12", "L13"]],
  ];
  for (const [fatti, sigle] of partite) {
    const b = battuteDelTesto(ultimoTurnoDue(fatti));
    assert.ok(b, `nessuna scena per ${fatti.join(", ")}`);
    assert.deepEqual(b.map((x) => x.id), sigle, fatti.join(", "));
    // le stesse della revisione, scelte a mano
    assert.deepEqual(battuteDi(sigle.filter((x) => ["L2", "L3", "L5", "L6", "L7", "L12", "L13"].includes(x)), "due-lettere"), b);
  }
  // ogni frase di «Due lettere» sta in almeno una di quelle partite, e nessuna del risveglio
  const dette = new Set(partite.flatMap((p) => p[1]));
  assert.deepEqual(frasiDi("due-lettere").map((f) => f.id).filter((x) => !dette.has(x)), []);
  assert.ok(frasiDi("due-lettere").every((f) => f.id.startsWith("L")));
  assert.ok(frasiDi("vivi").every((f) => !f.id.startsWith("L")));
  // il risveglio non diventa «Due lettere», e il visore a zero da solo non fa la scena
  assert.equal(battuteDelTesto(ultimoTurno(() => true))![0].id, "R1");
  assert.equal(battuteDelTesto("La cifra sul visore è a zero, e il visore non ha più niente da dirmi."), null);
});

test("«Due lettere»: la voce aspetta la mano che incide, e la chiusa finisce sulle lettere", () => {
  for (const voce of [true, false])
    for (const fuga of [true, false]) {
      const varianti = ["L2", "L5", "L7", ...(fuga ? ["L13"] : [])];
      const r = regia(battuteDi(varianti, "due-lettere"), { voce, apertura: "stiva", chiusa: "carta-stelle" });
      const tratto = (x: Ripresa) => r.tratti.find((y) => y.ripresa === x)!;
      const frase = (id: string) => r.dette.find((d) => d.id === id)!;
      const d = r.momenti.due!;
      assert.deepEqual(r.tratti.map((x) => x.ripresa), ["zero", "siede", "groviglio", "incide", fuga ? "fuga" : "faro", "lettere"]);
      // niente portello, niente risveglio, niente registro
      assert.equal(r.momenti.casco, null);
      assert.ok(!r.sottotitoli.some((x) => x.testo.includes("portello")));
      // la cifra è già a zero quando lui comincia a parlare, e il visore si spegne sulla sua frase
      assert.ok(d.zero < frase("L1").inizio && d.zero > tratto("zero").inizio + 0.5);
      assert.ok(d.spegne[0] > frase("L1").inizio && d.spegne[0] < frase("L1").fine);
      // il film: la mano incide la prima lettera su «Incido», la seconda su «Poi la seconda», ed è uscita prima del nome
      const al = (f: number) => d.film! + f / 24;
      assert.ok(Math.abs(al(LETTERE.incido) - frase("L8").inizio) < 0.01);
      assert.ok(frase("L9").inizio >= al(LETTERE.seconda) - 0.01);
      assert.ok(frase("L10").inizio >= al(LETTERE.uscita) + LETTERE.respiro - 0.01);
      assert.ok(d.film! >= tratto("incide").inizio, "il film comincia dentro la sua inquadratura");
      assert.ok(d.fredda![1] <= tratto("incide").fine - tratto("incide").nero - tratto("incide").esce + 0.01, "le lettere sono fredde prima del nero");
      // la chiusa: la camera si avvicina, tutto sfuma nelle lettere sole, e poi il nero
      const l = tratto("lettere");
      assert.ok(d.avvicina![0] >= l.inizio && d.sole![0] > d.avvicina![0] && d.sole![1] < l.fine - l.nero - l.esce);
      assert.equal(r.durata, l.fine);
      assert.equal(luceDelTratto(l, r.durata), 0);
      if (fuga) assert.ok(d.fuso![0] > frase("L13").inizio && d.trema! < d.muove!);
      else assert.ok(Math.abs(d.faro![1] - r.dette.find((x) => x.id === "L14")!.parole[parole("L14").indexOf("acceso")]) < 0.01);
      // il suono: il brusio dalla sua frase alla chiusa; la musica è l'ultimo pezzo del suo brano, e finisce con la scena
      const s = datiPerIlSuono(r);
      assert.equal(s.brano, "C5");
      assert.equal(s.portello, null);
      assert.ok(s.musica! >= (fuga ? tratto("fuga") : tratto("faro")).inizio);
      assert.ok(Math.abs(s.musica! + MUSICA_DUE.dura + MUSICA_DUE.coda - r.durata) < 0.02 || s.musica! > r.durata - MUSICA_DUE.dura);
      assert.deepEqual(s.brusio.map((b) => b.livello > -100), [true, true, false]);
      assert.equal(s.brusio[s.brusio.length - 1].t, (fuga ? tratto("fuga") : tratto("faro")).inizio);
      assert.equal(s.ventola, d.spegne[0]);
      assert.equal(s.trema, fuga ? d.trema : null);
    }
});

test("«Due lettere» senza taglierina: le mani in grembo, e la chiusa va nel nero senza lettere", () => {
  for (const fuga of [true, false]) {
    const r = regia(battuteDi(fuga ? ["L13"] : [], "due-lettere"), { voce: true });
    assert.deepEqual(r.tratti.map((x) => x.ripresa), ["zero", "siede", "grembo", fuga ? "fuga" : "faro"]);
    const ultimo = r.tratti[r.tratti.length - 1];
    assert.ok(ultimo.esce > 0 && luceDelTratto(ultimo, r.durata) === 0, "finisce nel nero");
    assert.equal(r.momenti.due!.film, null);
    assert.equal(r.momenti.due!.incise, false);
    assert.equal(datiPerIlSuono(r).brusio.length, 0);
  }
});

test("la riga del registro, in basso: una frase per volta, con la penna", () => {
  // documento 43, §28: nei cinque finali con la pagina la frase intera non compare più tutta insieme (erano due righe
  // fitte sotto una pagina che ne scrive una per volta); la voce e i suoi tempi restano quelli della frase intera
  const CON_LA_PAGINA = [["vivi", ["V5", "V6", "V8", "V13"]], ["prima-nota", ["R3", "V5"]], ["mani-vuote", ["R3", "M6", "M7"]], ["stiva-piena", []], ["doppio-fondo", []]] as const;
  for (const [finale, varianti] of CON_LA_PAGINA)
    for (const voce of [true, false]) {
      const r = regia(battuteDi(varianti, finale), { voce, apertura: "stiva", chiusa: "carta-stelle" });
      const firme = r.dette.filter((d) => d.pezzi);
      assert.equal(firme.length, 1, `«${finale}» ha una riga del registro, e una sola frase va a pezzi`);
      const firma = firme[0], pezzi = firma.pezzi!, righe = r.momenti.righe;
      // le frasi sono quelle che la penna scrive, nello stesso ordine, e insieme fanno la frase intera
      assert.ok(pezzi.length >= 2);
      assert.deepEqual(pezzi.map((x) => x.testo), righe.map((x) => x.testo));
      assert.equal(pezzi.map((x) => x.testo).join(" "), firma.testo.replace(/\s+/g, " "));
      // la prima entra con la frase intera e l'ultima se ne va con lei; in mezzo una lascia il posto all'altra, poco
      // prima che la penna cominci la riga nuova
      assert.deepEqual([pezzi[0].entra, pezzi[0].pieno], [firma.entra, firma.pieno]);
      assert.deepEqual([pezzi.at(-1)!.esce, pezzi.at(-1)!.via], [firma.esce, firma.via]);
      pezzi.forEach((x, i) => {
        assert.ok(x.entra < x.pieno && x.pieno < x.esce && x.esce < x.via, `i tempi di «${x.testo}» in «${finale}»`);
        if (!i) return;
        assert.equal(x.entra, pezzi[i - 1].via);
        assert.ok(x.entra < righe[i].da && righe[i].da - x.entra < 0.3, `«${x.testo}» compare ${(righe[i].da - x.entra).toFixed(2)} s prima della penna`);
        assert.ok(x.pieno - x.entra <= 0.5, "il cambio è svelto: la frase nuova non arriva da lontano");
      });
      // sullo schermo ce n'è una per volta, e mentre la penna scrive una riga la sua frase è lì
      for (let t = firma.entra; t <= firma.via; t += 0.05) assert.ok(pezzi.filter((x) => opacitaDetta(x, t) > 0).length <= 1, `a ${t.toFixed(2)} s due frasi insieme`);
      righe.forEach((riga, i) => assert.ok(opacitaDetta(pezzi[i], (riga.da + riga.a) / 2) > 0.9, `a metà di «${riga.testo}» la sua frase si legge`));
      // quello che compare in basso: le altre frasi intere, questa a pezzi; solo il primo pezzo sale dal basso
      const basso = scritteInBasso(r), sue = basso.filter((x) => x.detta === firma);
      assert.equal(basso.length, r.dette.length - 1 + pezzi.length);
      assert.deepEqual(sue.map((x) => [x.testo, x.entra, x.via]), pezzi.map((x) => [x.testo, x.entra, x.via]));
      assert.deepEqual(sue.map((x) => x.sale), pezzi.map((_, i) => i === 0));
      for (const x of basso) if (x.detta !== firma) assert.deepEqual([x.testo, x.entra, x.pieno, x.esce, x.via, x.sale], [x.detta.testo, x.detta.entra, x.detta.pieno, x.detta.esce, x.detta.via, true]);
    }
  // «Due lettere» non ha la pagina: nessuna frase a pezzi
  const due = regia(battuteDi(["L2", "L3", "L6", "L12", "L13"], "due-lettere"), { voce: true });
  assert.ok(due.dette.every((d) => !d.pezzi));
  assert.equal(scritteInBasso(due).length, due.dette.length);
});
