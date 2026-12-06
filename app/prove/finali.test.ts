// Le prove della scena dei finali (43-le-scene-dei-finali.md): le frasi sono quelle del gioco, la scaletta
// segue la voce o la lettura, il suono non esce dalla nave, l'accensione dei reattori è un colpo solo.
//   node --test prove/finali.test.ts        (da app/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { battuteDelTesto, battuteDi, DEL_COMPUTER, FRASI, testoDelTurno } from "../src/finali/frasi.ts";
import { BATTITO, battito, datiPerIlSuono, fermoPer, giroA, luceDelTratto, opacitaDetta, regia, SCRITTA, scrittaA, trattoA, VOLTA, type Ripresa } from "../src/finali/regia.ts";
import { PARTENZA, reattori } from "../src/intro/scala.ts";

// ---- le parole: quelle di finali.fav, lettera per lettera ------------------------------------
const FAV = readFileSync(new URL("../../relitto-silente/finali.fav", import.meta.url), "utf8").split(/\r?\n/);
/** Il testo fra virgolette di una regola del gioco, con le condizioni risolte e gli a capo veri. */
function testoDellaRegola(riga: string, vera: (condizione: string) => boolean): string {
  const da = riga.indexOf('"'), a = riga.lastIndexOf('"');
  assert.ok(da > 0 && a > da, "la regola ha il suo testo fra virgolette");
  return riga
    .slice(da + 1, a)
    .replace(/\[se ([^\]]+)\]([\s\S]*?)\[fine\]/g, (_, condizione: string, dentro: string) => (vera(condizione) ? dentro : ""))
    .replace(/\\n/g, "\n");
}
const RISVEGLIO = FAV.find((r) => r.includes('dire "Il portello interno si chiude'))!;
const VIVI = FAV[FAV.findIndex((r) => r.startsWith("# ★ «Vivi»")) + 1];
/** L'ultimo turno di una partita di «Vivi», come lo stampa il motore: il risveglio, il finale, e quello che viene dopo. */
const ultimoTurno = (vera: (condizione: string) => boolean) =>
  testoDelTurno([{ testo: "Rientro nella stiva." }, { testo: testoDellaRegola(RISVEGLIO, vera) }, { testo: testoDellaRegola(VIVI, vera) }, { testo: "Fine della partita." }]);

test("le frasi della scena sono quelle di finali.fav, lettera per lettera", () => {
  assert.ok(RISVEGLIO && VIVI?.includes("vinci"), "il risveglio e «Vivi» si trovano nel file del gioco");
  const tutto = ultimoTurno(() => true).replace(/\s+/g, " ");
  for (const f of FRASI) assert.ok(tutto.includes(f.testo), `«${f.id}» non è più nel testo del gioco: ${f.testo}`);
  // e nel testo del gioco non c'è una frase che la scena non conosce
  const battute = battuteDelTesto(ultimoTurno(() => true))!;
  assert.deepEqual(battute.filter((b) => b.id === null), []);
});

test("le battute si riconoscono nel testo dell'ultimo turno, con le varianti e senza", () => {
  const tutte = battuteDelTesto(ultimoTurno(() => true))!;
  assert.deepEqual(tutte.map((b) => b.id), FRASI.map((f) => f.id));
  const nessuna = battuteDelTesto(ultimoTurno(() => false))!;
  assert.deepEqual(nessuna.map((b) => b.id), FRASI.filter((f) => !f.se).map((f) => f.id));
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
  assert.ok(r.durata > base.durata + 10 && r.durata < base.durata + 30 && r.durata < 240, `${base.durata} → ${r.durata}`);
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

// ---- la riga del registro: la dice il computer di bordo ------------------------------------------
test("la riga del registro la dice il computer di bordo, anche dove la voce di William non c'è", () => {
  // William il suo nome non lo dice mai: la riga che lo porta non è una frase sua
  const riga = FRASI.filter((f) => /^Registro di bordo, /.test(f.testo)).map((f) => f.id);
  assert.deepEqual([...DEL_COMPUTER], riga);
  for (const f of FRASI) if (!DEL_COMPUTER.has(f.id)) assert.ok(!/Eriksonn|William/.test(f.testo), `«${f.id}» è di William e dice il suo nome`);
  // il gioco installato, finché le prese dei finali non ci sono: le frasi di William si leggono, la riga si sente
  const r = regia(PARTITA, { voce: false, computer: true });
  const detta = r.dette.find((d) => d.id === "V16")!;
  assert.deepEqual(r.dette.filter((d) => d.sentita).map((d) => d.id), ["V16"]);
  assert.deepEqual(datiPerIlSuono(r).voci, [{ sigla: "V16", t: detta.inizio }]);
  // i tempi sono quelli della sua presa: dura quanto la voce, e la penna comincia ogni riga sulla sua parola
  const conTutti = regia(PARTITA, { voce: true }), intera = conTutti.dette.find((d) => d.id === "V16")!;
  assert.ok(Math.abs(detta.fine - detta.inizio - (intera.fine - intera.inizio)) < 0.011);
  assert.deepEqual(r.momenti.righe.map((x) => +(x.da - detta.inizio).toFixed(2)), conTutti.momenti.righe.map((x) => +(x.da - intera.inizio).toFixed(2)));
  assert.ok(r.momenti.righe.length >= 2 && r.momenti.righe.every((x, i, tutte) => x.a > x.da && (!i || x.da >= tutte[i - 1].a)), "le righe una dopo l'altra");
  // senza suono non la dice nessuno, e si legge come le altre; di suo il computer va con William
  assert.ok(!regia(PARTITA, { voce: false, computer: false }).dette.some((d) => d.sentita));
  assert.ok(!regia(PARTITA, { voce: false }).dette.some((d) => d.sentita));
  assert.ok(conTutti.dette.every((d) => d.sentita));
  // William acceso e il computer no (non succede nel gioco, ma la regia lo regge): la riga si legge
  assert.deepEqual(regia(PARTITA, { voce: true, computer: false }).dette.filter((d) => !d.sentita).map((d) => d.id), ["V16"]);
});

test("la riga del registro è la stessa presa del gioco, nel motore e nello strumento dei tempi", () => {
  // il motore: la sigla porta alla presa della voce di servizio, che non è un file della voce provvisoria
  const rust = readFileSync(new URL("../src-tauri/src/mondo/musica_file.rs", import.meta.url), "utf8");
  const registri = /pub const REGISTRI_FP: \[[^\]]+\] = \[([^;]+)\];/.exec(rust);
  assert.ok(registri, "mondo/musica_file.rs dice ancora chi dice le righe del registro (REGISTRI_FP)");
  const coppie = [...registri[1].matchAll(/\("(\w+)", Pezzo::(\w+)\)/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(coppie.map((c) => c[0]), [...DEL_COMPUTER]);
  const provvisorie = /pub const VOCI_FP: [^=]+= \[([^;]+)\];/.exec(rust)![1];
  const conf = readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8");
  for (const [sigla, pezzo] of coppie) {
    assert.ok(!provvisorie.includes(`("${sigla}"`), `«${sigla}» non è più fra le frasi della voce provvisoria`);
    const file = new RegExp(`\\(Pezzo::${pezzo}, "(SV-[^"]+\\.mp3)"\\)`).exec(rust);
    assert.ok(file, `${pezzo} è una presa della voce di servizio`);
    assert.ok(conf.includes(`"musica/${file[1]}"`), `${file[1]} entra nel pacchetto`);
    // lo strumento che misura i tempi (voci.ts) li prende dallo stesso file
    const strumento = readFileSync(new URL("../../strumenti/finali/voce_provvisoria.py", import.meta.url), "utf8");
    assert.ok(strumento.includes(`"${sigla}": {"file": "SV/${file[1]}"`), `voce_provvisoria.py misura «${sigla}» su ${file[1]}`);
  }
  // tutte le altre frasi hanno il loro file provvisorio nella tabella del motore
  for (const f of FRASI) if (!DEL_COMPUTER.has(f.id)) assert.ok(provvisorie.includes(`("${f.id}", "FP-${f.id}.mp3")`), `«${f.id}» nella tabella del motore`);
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
