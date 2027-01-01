// menu.mjs — i percorsi di collaudo giocati soltanto con i menu del modello
// d'azione dell'app (app/src/azione), con il motore vero in CPython.
//
// Uso (dalla radice del progetto; Node 22, che legge il TypeScript da sé):
//   node collaudo/menu.mjs                  tutti i percorsi con «# atteso:»
//   node collaudo/menu.mjs collaudo/vivi.txt
//   node collaudo/menu.mjs -v collaudo/vivi.txt     ogni passo, con il comando scelto
//
// È la prova del §6.3 di 06-app-desktop.md: filtrare i verbi è un rischio, e un
// verbo nascosto per sbaglio è un gioco che non si finisce. Per ogni comando del
// percorso si cerca, fra i soli comandi che i menu mostrano in quel momento,
// quello che lo gioca: lo stesso, o uno che porta allo stesso stato con la
// stessa risposta (vedi rel_pulsante_per nel ponte). Un comando che non cambia
// niente, nemmeno il turno («giù» dove non si scende), si salta: con i menu non
// si preme niente. Se i menu non lo hanno, il percorso fallisce. Alla fine si
// controllano le attese del percorso.
// In più: ogni suggerimento in maiuscolo del gioco deve accendere un pulsante
// dei menu (o, se non nomina una cosa, almeno l'attrezzo del suo verbo).
// E le note dell'aria sui petali (D16, app/src/gioco/ramo/costi.ts): la pagina le
// impara giocando, qui si imparano allo stesso modo, e ognuna si confronta con
// l'aria che quel comando toglierebbe davvero (rel_costo): «−2» deve essere giusta
// (revisione 44: si leggeva «Esamina −8» su tutta la nave). «forse −4» è una stima,
// e può stare soltanto sui verbi che bevono per natura.
// Giocati tutti i percorsi, scrive collaudo/finali-menu.json: per i sei finali
// le voci dei menu giocate, una per passo, e l'impronta dello stato alla fine.
// È il riferimento della prova dei finali nell'eseguibile (RELITTO_PROVA=finali),
// che clicca quelle voci nell'interfaccia vera e deve arrivare alla stessa impronta.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { comandiDelModello, costruisciModello } from "../app/src/azione/modello.ts";
import { petaliDi } from "../app/src/gioco/ramo/azioni.ts";
import { imparaCosto, PER_NATURA } from "../app/src/gioco/ramo/costi.ts";
import { Ponte, RADICE, STORIA } from "./ponte.mjs";

const QUI = dirname(fileURLToPath(import.meta.url));
const FINALI = ["vivi", "prima-nota", "stiva-piena", "doppio-fondo", "mani-vuote", "due-lettere"];

const norm = (s) => s.replace(/’/g, "'").toLowerCase().split(/\s+/).filter(Boolean).join(" ").replace(/\.$/, "");

function conAttese(file) {
  return /^\s*#\s*atteso:/m.test(readFileSync(file, "utf8"));
}

/** Le note dell'aria che la pagina scriverebbe adesso sui petali, confrontate con il gioco. */
async function noteDellAria(ponte, modello, costi, conto) {
  for (const menu of [...modello.qui, ...modello.conTe]) {
    for (const p of petaliDi(menu, modello, costi)) {
      const m = /^(forse )?([−+]\d+)$/.exec(p.nota ?? "");
      if (!m) continue;
      const dove = `«${p.etichetta} ${p.nota}» su «${menu.etichetta}»`;
      if (m[1]) {
        conto.stime += 1;
        if (!PER_NATURA.has(p.verbo) || m[2].startsWith("+")) conto.false.push(`${dove}: qui una stima non ci va`);
        continue;
      }
      conto.certe += 1;
      const { aria } = await ponte.chiama("rel_costo", p.comando);
      if (Number(m[2].replace("−", "-")) !== aria) conto.false.push(`${dove}: costa ${aria}`);
    }
  }
}

async function gioca(ponte, percorso, verboso) {
  const dati = await ponte.chiama("rel_percorso", percorso);
  let turno = await ponte.chiama("rel_avvia", 1);
  const modi = { uguale: 0, equivalente: 0, "stesso stato": [], "nessun effetto": [] };
  const problemi = [];
  const suggerimenti = { tutti: 0, senza: [] };
  const misure = { cose: 0, voci: 0, massimo: 0, grezze: 0 };
  const costi = new Map();
  const note = { certe: 0, stime: 0, false: [] };
  let giocati = 0;
  const scelte = [];
  let finale = null;
  for (const cmd of dati.comandi) {
    if (turno.esito !== "in_corso") break;
    const modello = costruisciModello(turno);
    for (const cosa of [...modello.qui, ...modello.conTe]) {
      misure.cose += 1;
      misure.voci += cosa.voci.length;
      misure.massimo = Math.max(misure.massimo, cosa.voci.length);
      misure.grezze += turno.pulsanti.verbi.filter((v) => v.primi.some((p) => p.id === cosa.id)).length;
    }
    const comandi = comandiDelModello(modello);
    let scelto = comandi.find((c) => norm(c) === norm(cmd));
    let modo = "uguale";
    if (!scelto && modello.fase !== "gioco") {
      const opzione = modello.scelte.find((s) => norm(s.etichetta) === norm(cmd));
      if (opzione) scelto = opzione.comando;
    }
    if (!scelto) {
      const r = await ponte.chiama("rel_pulsante_per", cmd, JSON.stringify(comandi));
      if (!r.trovato) {
        problemi.push(["ogni comando ha il suo pulsante nei menu", `nessuna voce dei menu per «${cmd}»`]);
        if (verboso) console.log(`  ✗ ${JSON.stringify(cmd)}: i menu offrono ${comandi.length} comandi`);
        break;
      }
      scelto = r.comando;
      modo = r.modo;
    }
    if (modo === "stesso stato") modi["stesso stato"].push(`${cmd} → ${scelto}`);
    else if (modo === "nessun effetto") modi["nessun effetto"].push(cmd);
    else modi[modo] += 1;
    if (verboso) {
      const segno = { uguale: "=", equivalente: "≈", "stesso stato": "~", "nessun effetto": "∅" }[modo];
      console.log(`  ${segno} ${JSON.stringify(cmd).padEnd(44)} → ${scelto ?? "(niente)"}`);
    }
    // un comando che non cambia niente, nemmeno il turno: con i menu non si preme niente
    if (scelto === null) continue;
    turno = await ponte.chiama("rel_comando", scelto);
    if (!turno.ok) {
      problemi.push(["nessun errore del ponte", turno.errore]);
      break;
    }
    giocati += 1;
    scelte.push(scelto);
    finale = turno.suono.eventi.find((e) => e.evento === "finale")?.finale ?? finale;
    const dopo = costruisciModello(turno);
    imparaCosto(costi, turno.comando, dopo, turno.stato.protezione || turno.suono.stati.risuonatore_con_te);
    if (dopo.fase === "gioco" && turno.esito === "in_corso") await noteDellAria(ponte, dopo, costi, note);
    const disponibili = new Set(comandiDelModello(dopo).map(norm));
    for (const s of dopo.suggerimenti) {
      suggerimenti.tutti += 1;
      const acceso = s.comando !== null ? disponibili.has(norm(s.comando)) : s.dove === "attrezzo";
      if (!acceso) suggerimenti.senza.push(`«${s.frase}» dopo «${scelto}»`);
      if (verboso) console.log(`      ↳ suggerimento «${s.frase}» → ${s.comando ?? `(${s.dove ?? "niente"})`}`);
    }
  }
  for (const [attesa, motivo] of await ponte.chiama("controlla", dati.attese)) problemi.push([attesa, motivo]);
  const { impronta } = await ponte.chiama("rel_impronta");
  const riferimento = { scelte, impronta, esito: turno.esito, finale };
  for (const n of [...new Set(note.false)]) problemi.push(["la nota dell'aria su un petalo dice il vero", n]);
  return { problemi, giocati, modi, suggerimenti, misure, note, riferimento };
}

async function main() {
  const argomenti = process.argv.slice(2);
  const verboso = argomenti.includes("-v");
  const scelti = argomenti.filter((a) => a !== "-v").map((a) => join(RADICE, a));
  const percorsi = scelti.length
    ? scelti
    : readdirSync(QUI)
        .filter((f) => f.endsWith(".txt"))
        .sort()
        .map((f) => join(QUI, f))
        .filter(conAttese);
  // ogni percorso è una partita a sé: se ne giocano quattro alla volta, ognuna con il suo motore, e il giro intero (il più lungo
  // di tutte le prove) dura un terzo. Quello che si legge resta in ordine; con «-v», una alla volta.
  const esiti = new Array(percorsi.length);
  let prossimo = 0;
  const guasti = await Promise.all(
    Array.from({ length: verboso ? 1 : Math.min(4, percorsi.length) }, async () => {
      const ponte = new Ponte();
      try {
        const compilazione = await ponte.chiama("rel_compila", STORIA);
        if (!compilazione.ok) return compilazione.errore;
        for (let i = prossimo++; i < percorsi.length; i = prossimo++) {
          const t0 = performance.now();
          esiti[i] = { ...(await gioca(ponte, percorsi[i], verboso)), durata: performance.now() - t0 };
        }
        return null;
      } finally {
        ponte.chiudi();
      }
    }),
  );
  if (guasti.some(Boolean)) {
    console.log("Compilazione fallita:", guasti.find(Boolean));
    return 2;
  }
  let falliti = 0;
  const totale = { comandi: 0, uguale: 0, equivalente: 0, stesso: 0, fermi: 0, suggerimenti: 0, spenti: 0 };
  const misure = { cose: 0, voci: 0, massimo: 0, grezze: 0 };
  const note = { certe: 0, stime: 0, false: 0 };
  const finali = new Set();
  const riferimenti = {};
  for (const [i, percorso] of percorsi.entries()) {
    const r = esiti[i];
    totale.comandi += r.giocati;
    totale.uguale += r.modi.uguale;
    totale.equivalente += r.modi.equivalente;
    totale.stesso += r.modi["stesso stato"].length;
    totale.fermi += r.modi["nessun effetto"].length;
    totale.suggerimenti += r.suggerimenti.tutti;
    totale.spenti += r.suggerimenti.senza.length;
    note.certe += r.note.certe;
    note.stime += r.note.stime;
    note.false += r.note.false.length;
    for (const k of Object.keys(misure)) misure[k] = k === "massimo" ? Math.max(misure[k], r.misure[k]) : misure[k] + r.misure[k];
    const nome = relative(RADICE, percorso).replaceAll("\\", "/");
    const dettaglio =
      `${r.giocati} comandi: ${r.modi.uguale} uguali, ${r.modi.equivalente} equivalenti, ` +
      `${r.modi["stesso stato"].length} con lo stesso stato` +
      (r.modi["nessun effetto"].length ? `, ${r.modi["nessun effetto"].length} senza effetto` : "") +
      `; ${(r.durata / 1000).toFixed(1)} s`;
    const problemi = [...r.problemi, ...r.suggerimenti.senza.map((s) => ["ogni suggerimento accende un pulsante", s])];
    if (problemi.length) {
      falliti += 1;
      console.log(`[NO] ${nome} (${dettaglio})`);
      for (const [attesa, motivo] of problemi) console.log(`     ${attesa}: ${motivo}`);
    } else {
      console.log(`[OK] ${nome} (${dettaglio})`);
      const finale = FINALI.find((f) => nome.endsWith(`/${f}.txt`));
      if (finale) {
        finali.add(finale);
        riferimenti[finale] = { percorso: nome, ...r.riferimento };
      }
    }
    for (const riga of [...new Set(r.modi["stesso stato"])].sort()) console.log(`     ~ ${riga} (risposta diversa)`);
    for (const riga of [...new Set(r.modi["nessun effetto"])].sort())
      console.log(`     ∅ ${riga} (non cambia niente: nessun pulsante)`);
  }
  // il riferimento della prova nell'eseguibile, solo quando i sei finali ci sono tutti
  if (!scelti.length && !falliti && finali.size === FINALI.length) {
    const ordinati = Object.fromEntries(FINALI.map((f) => [f, riferimenti[f]]));
    writeFileSync(join(QUI, "finali-menu.json"), JSON.stringify(ordinati, null, 1) + "\n");
  }
  const media = (misure.voci / Math.max(1, misure.cose)).toFixed(1);
  const grezza = (misure.grezze / Math.max(1, misure.cose)).toFixed(1);
  console.log(
    `\nPercorsi: ${percorsi.length}; falliti: ${falliti}. Comandi giocati con i menu: ${totale.comandi}: ` +
      `${totale.uguale} con lo stesso comando, ${totale.equivalente} con uno equivalente (stesso stato, stessa ` +
      `risposta), ${totale.stesso} con lo stesso stato e una risposta diversa; ${totale.fermi} comandi senza ` +
      `effetto, saltati.`,
  );
  console.log(
    `Finali giocati con i soli menu: ${finali.size} su ${FINALI.length}. Suggerimenti in maiuscolo: ` +
      `${totale.suggerimenti}, senza pulsante: ${totale.spenti}. Voci per cosa: ${media} in media, ` +
      `${misure.massimo} al massimo (i pulsanti grezzi del motore: ${grezza}).`,
  );
  console.log(
    `Note dell'aria sui petali: ${note.certe} su cose già provate, ${note.stime} stime («forse»); false: ${note.false}.`,
  );
  return falliti ? 1 : 0;
}

process.exitCode = await main();
