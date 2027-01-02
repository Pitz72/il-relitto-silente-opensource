// pagina.mjs — la pagina vera, giocata (revisione 44, PRO-1).
//
//   npm --prefix app run build
//   node collaudo/pagina.mjs                     tutte le prove, tre alla volta
//   node collaudo/pagina.mjs salvataggi          una, o più d'una
//   node collaudo/pagina.mjs --foto <cartella>   con una fotografia dove una prova cade
//   node collaudo/pagina.mjs --pagina http://localhost:5274    la pagina dello sviluppo, invece di app/dist
//   node collaudo/pagina.mjs gesti --avanti      una prova sola, senza fermarsi alla prima cosa che non torna
//   (RELITTO_DICE=1: «pannelli» elenca anche quelli che scorrono, e di quanto)
//
// Le altre prove controllano il motore, la storia e i pezzi della pagina presi uno per uno: che la pagina si apra, che il
// motore parta, che i pulsanti rispondano, che una partita salvata si ritrovi, non lo guardava nessuna. Messi ventinove
// guasti in una copia, uno per volta, se ne vedevano due. Qui si apre la pagina costruita, quella che entra nel programma,
// in un browser senza finestra (browser.mjs), e la si gioca con il mouse e con i tasti come chi gioca. Fuori resta quello
// che fa il processo Tauri: il suono, i file, la finestra (strumenti/prova_eseguibile.py, a mano, prima di una consegna; e
// strumenti/programma/prova.mjs, di nascosto). Quello che la pagina gli chiede si prova con un processo finto (tauri-finto.mjs).
//
// Una prova cade anche se la pagina lancia un'eccezione che nessuno raccoglie.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { apri, attendi } from "./browser.mjs";
import { Ponte, RADICE, STORIA } from "./ponte.mjs";
import { tauriFinto } from "./tauri-finto.mjs";

const argomenti = process.argv.slice(2);
const opzione = (nome) => (argomenti.includes(nome) ? argomenti.splice(argomenti.indexOf(nome), 2)[1] : null);
const FOTO = opzione("--foto");
const ALTRA = opzione("--pagina");
/** --avanti: una cosa che non torna si scrive, e la prova continua (per vedere tutto quello che una pagina guasta sbaglia). Una
 *  prova alla volta: le cose storte sono di chi le trova. */
const AVANTI = argomenti.includes("--avanti") && !!argomenti.splice(argomenti.indexOf("--avanti"), 1);
const storte = [];
/** Le macchine di GitHub disegnano tutto al processore: lì le attese sono più lunghe. */
const PAZIENZA = Number(process.env.RELITTO_PAZIENZA) || 1;
/** RELITTO_DIST: un'altra pagina costruita (quella di prima, per vedere che la prova se ne accorge). */
const DIST = process.env.RELITTO_DIST ? path.resolve(process.env.RELITTO_DIST) : path.join(RADICE, "app", "dist");

// ------------------------------------------------------------------ la pagina costruita, servita com'è

const TIPI = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".json": "application/json",
  ".webp": "image/webp", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff",
};

/** Un server per prova, che si ricorda che cosa gli è stato chiesto e non c'era: un'immagine che manca la pagina la
 *  sopporta (una scena si ritira, una vista resta vuota), e nessuno se ne accorgerebbe. */
function servi(inciampa = null) {
  const mancanti = new Set(), persi = new Set();
  return new Promise((si) => {
    const s = createServer(async (q, r) => {
      const nome = decodeURIComponent(new URL(q.url, "http://x").pathname);
      const chiesto = path.join(DIST, nome);
      const f = chiesto.endsWith(path.sep) ? path.join(chiesto, "index.html") : chiesto;
      if (!f.startsWith(DIST)) return void r.writeHead(403).end();
      // una prova può far cadere la prima richiesta di certi file: la seconda va
      if (inciampa?.test(nome) && !persi.has(nome)) return void (persi.add(nome), r.writeHead(503).end());
      const dati = await readFile(f).catch(() => null);
      if (dati) return void r.writeHead(200, { "content-type": TIPI[path.extname(f)] ?? "application/octet-stream" }).end(dati);
      if (nome !== "/favicon.ico") mancanti.add(nome);
      r.writeHead(404).end();
    });
    s.listen(0, "127.0.0.1", () => si({ indirizzo: `http://127.0.0.1:${s.address().port}`, mancanti, persi, chiudi: () => s.close() }));
  });
}

/** La pagina costruita prima dell'ultima modifica proverebbe il gioco di ieri. */
async function costruitaDopo() {
  const quando = await stat(path.join(DIST, "index.html")).then((x) => x.mtimeMs, () => 0);
  if (!quando) return "app/dist non c'è";
  const cartelle = ["app/src", "app/public", "motore", "relitto-silente"].map((c) => path.join(RADICE, c));
  const nuovi = cartelle.flatMap((c) =>
    readdirSync(c, { recursive: true, withFileTypes: true })
      .filter((v) => v.isFile() && !v.name.endsWith(".pyc") && !v.parentPath.includes("pyodide"))
      .map((v) => path.join(v.parentPath, v.name))
      .filter((f) => statSync(f).mtimeMs > quando),
  );
  return nuovi.length ? `${path.relative(RADICE, nuovi[0])} è più nuovo di app/dist` : null;
}

// ------------------------------------------------------------------ quello che fa chi gioca

/** Un elemento che si può toccare: in vista, e nel suo centro non c'è sopra nient'altro. */
const TOCCABILE = `(b) => { const r = b.getBoundingClientRect(); if (r.width < 2 || b.disabled) return null; const x = r.left + r.width / 2, y = r.top + r.height / 2; const s = document.elementFromPoint(x, y); return s && (b === s || b.contains(s)) ? [x, y] : null; }`;
/** Il centro del primo elemento che risponde al selettore (e, se c'è, al testo) e che il mouse raggiunge. */
const centro = (selettore, testo = null) =>
  `(() => { const tocca = ${TOCCABILE}; for (const b of document.querySelectorAll(${JSON.stringify(selettore)})) { if (${testo ? `!new RegExp(${JSON.stringify(testo)}, "i").test(b.textContent.replace(/\\s+/g, " ").trim())` : "false"}) continue; const c = tocca(b); if (c) return c; } return null; })()`;

class Giocatore {
  constructor(e) {
    this.e = e;
  }
  /** Porta il mouse su un elemento e lo clicca (o lo clicca due volte in fretta). */
  async clicca(selettore, testo = null, come = {}, ms = 6000) {
    const c = await this.e.finche(centro(selettore, testo), `«${testo ?? selettore}» da toccare`, ms * PAZIENZA);
    await this.e.clic(c[0], c[1], come);
    return c;
  }
  /** Il mouse arriva a questo elemento? */
  raggiunge(selettore, testo = null) {
    return this.e.js(centro(selettore, testo));
  }
  /** Dal cartello dell'avvio al menu: un clic sul cartello, «continua» sulla dichiarazione. */
  async alMenu() {
    const { e } = this;
    await e.finche("!!document.querySelector('.cartello-avvio, .dichiarazione, .menu-voci')", "la prima schermata", 30000 * PAZIENZA);
    for (let i = 0; i < 40; i++) {
      if (await e.js("!!document.querySelector('.menu-voci button')")) break;
      const c = await e.js(centro(".dichiarazione button")) ?? (await e.js(centro(".cartello-avvio")));
      if (c) await e.clic(...c);
      await attendi(200);
    }
    // l'elenco dei salvataggi arriva un attimo dopo, e con lui «Continua» e «Carica»; e a chi ha già giocato, le novità
    await attendi(350);
    if (await e.js("!!document.querySelector('.pannello .novita-foglio')")) await this.clicca(".pannello button.chiudi");
    await e.finche(centro(".menu-voci button[data-voce='nuova']"), "il menu principale", 5000 * PAZIENZA);
  }
  voci() {
    return this.e.js("[...document.querySelectorAll('.menu-voci button')].map((b) => b.dataset.voce)");
  }
  /** La plancia (o la stanza da cui si riprende) è a schermo, e i pulsanti rispondono. */
  async nelGioco() {
    await this.e.finche("!!document.querySelector('.gioco .ramo .baccello:not(.misura), .gioco .dialogo .semi button')", "il gioco", 60000 * PAZIENZA);
    await attendi(400);
  }
  /** Una partita nuova: i loghi e l'intro si saltano con Esc, uno per ciascuno. Con le animazioni spente, come nel Windows
   *  delle macchine di GitHub, i loghi si chiudono da soli appena nati, in un ventesimo di secondo: a volte non si fa in tempo
   *  a vederli. E se l'intro non si può vedere la pagina la salta da sé (senza scheda video può succedere). */
  async partitaNuova() {
    const { e } = this;
    const DOVE = `(() => {
      if (document.querySelector(".nero-avvio")) return null;
      if (document.querySelector("[aria-label='Loghi di apertura']")) return "loghi";
      const i = document.querySelector(".intro.in-corso");
      return i && i.style.visibility !== "hidden" ? "intro" : !i && document.querySelector(".gioco .ramo .baccello:not(.misura)") ? "gioco" : null;
    })()`;
    await this.clicca(".menu-voci button[data-voce='nuova']");
    let dove = await e.finche(DOVE, "i loghi, o l'intro", 80000 * PAZIENZA);
    if (dove === "loghi") {
      await e.tasto("Escape");
      dove = await e.finche(`((dove) => (dove === "loghi" ? null : dove))(${DOVE})`, "l'intro", 60000 * PAZIENZA);
    }
    if (dove === "intro") {
      await attendi(400);
      await e.tasto("Escape");
    }
    await this.nelGioco();
  }
  /** Dal menu, «Carica» e un posto con questo salvataggio dentro. */
  async carica(testo, posto = 3) {
    await this.metti(posto, testo);
    // l'elenco dei posti si legge arrivando al menu: una partita di prima non c'era ancora
    await this.e.manda("Page.reload");
    await this.alMenu();
    await this.clicca(".menu-voci button[data-voce='carica']");
    await this.clicca(".salvataggi .posto", `^posto ${posto}`);
    await this.nelGioco();
  }
  posto(n) {
    return this.e.js(`(() => { const t = localStorage.getItem("relitto.salvataggio.${n}"); return t ? JSON.parse(t) : null; })()`);
  }
  /** Mette un salvataggio in un posto, come se fosse sempre stato lì. */
  metti(n, testo) {
    return this.e.js(`localStorage.setItem("relitto.salvataggio.${n}", ${JSON.stringify(testo)})`);
  }
  testo() {
    return this.e.js("(document.querySelector('.turno.attuale') ?? document.querySelector('.lamina') ?? document.body).innerText.replace(/\\s+/g, ' ').trim()");
  }
  /** Tiene conto del prossimo avviso: che cosa dice, e per quanto resta dopo che lo si è visto (durano tre secondi, e su una
   *  macchina lenta guardare una volta sola non basta). Appena compare ferma la pagina per quasi quattro secondi, come il primo
   *  disegno su un computer lento. */
  segnaAvviso() {
    return this.e.js(`(() => {
      const a = (window.__avviso = { dice: null, visto: null, via: null });
      const o = new MutationObserver(() => {
        const t = document.querySelector(".avviso")?.textContent.trim();
        if (t && a.dice === null) {
          a.dice = t;
          for (const fino = performance.now() + 3600; performance.now() < fino; );
          requestAnimationFrame(() => requestAnimationFrame(() => (a.visto = performance.now())));
        } else if (!t && a.dice !== null) {
          a.via = performance.now();
          a.visto ??= a.via;
          o.disconnect();
        }
      });
      o.observe(document.body, { childList: true, subtree: true });
    })()`);
  }
  avviso() {
    return this.e.js("document.querySelector('.avviso')?.innerText.trim() ?? ''");
  }
  /** Il numero del turno, e i comandi giocati: li dice il salvataggio che il gioco farebbe adesso (F5, un posto). */
  async stato(posto = 6) {
    await this.e.js(`localStorage.removeItem("relitto.salvataggio.${posto}")`);
    await this.e.tasto("F5");
    await this.clicca(".salvataggi .posto", `^posto ${posto}`);
    await this.e.finche(`!!localStorage.getItem("relitto.salvataggio.${posto}")`, "il salvataggio", 5000 * PAZIENZA);
    return this.posto(posto);
  }
}

function pretendi(vero, che) {
  if (vero) return;
  if (!AVANTI) throw new Error(che);
  storte.push(che);
}

/** Una fotografia di passaggio, se le si chiedono. */
async function foto(e, nome) {
  if (!FOTO) return;
  mkdirSync(FOTO, { recursive: true });
  await e.foto(path.join(FOTO, `${nome}.jpg`));
}

/** Il salvataggio di un percorso di collaudo giocato fino a un comando compreso (o per tanti comandi, o quanti ne dice una
 *  funzione), fatto dal motore in Python: la pagina lo carica come il file di chi gioca. Il motore è uno per tutte le prove
 *  che girano insieme: una partita si gioca intera prima che ne cominci un'altra, se no si mescolano. */
let inFila = Promise.resolve();
function salvataggio(...quale) {
  const mio = inFila.then(() => giocaESalva(...quale));
  inFila = mio.catch(() => undefined);
  return mio;
}
async function giocaESalva(ponte, percorso, fino) {
  const dati = await ponte.chiama("rel_percorso", path.join(RADICE, "collaudo", percorso));
  const quanti = typeof fino === "number" ? fino : typeof fino === "function" ? fino(dati.comandi) : dati.comandi.indexOf(fino) + 1;
  pretendi(quanti > 0, `${percorso}: il comando «${fino}» non c'è`);
  await ponte.chiama("rel_avvia", 1);
  for (const c of dati.comandi.slice(0, quanti)) await ponte.chiama("rel_comando", c);
  return JSON.stringify(await ponte.chiama("rel_salva", "collaudo", new Date().toISOString()));
}

/** Che cosa non va nel pannello aperto: esce dallo schermo, scorre tutto intero (e porta via i suoi pulsanti), ha altro sotto e
 *  non lo dice, o un pulsante fermo che il mouse non raggiunge. */
const GUAI_DEL_PANNELLO = `(() => {
  const tocca = ${TOCCABILE};
  const p = [...document.querySelectorAll(".velo-pannello > .pannello")].at(-1);
  if (!p) return ["non si è aperto"];
  const r = p.getBoundingClientRect(), guai = [];
  if (r.top < -.5 || r.left < -.5 || r.bottom > innerHeight + .5 || r.right > innerWidth + .5) guai.push("esce dallo schermo");
  const scorre = [p, ...p.querySelectorAll("*")].filter((x) => x.scrollHeight > x.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(x).overflowY));
  if (scorre.includes(p)) guai.push("scorre tutto intero: " + p.scrollHeight + " punti in " + p.clientHeight);
  const continua = p.querySelector(".continua-opzioni"), sotto = Math.max(0, ...scorre.map((x) => x.scrollHeight - x.scrollTop - x.clientHeight));
  if (sotto > 4 && !(continua && tocca(continua))) guai.push("ha altro sotto (" + sotto + " punti) e non lo dice");
  for (const b of p.querySelectorAll("button")) {
    if (b.disabled || scorre.some((f) => f !== p && f.contains(b))) continue;
    const q = b.getBoundingClientRect();
    if (q.top < r.top - .5 || q.bottom > r.bottom + .5 || !tocca(b)) guai.push("«" + b.textContent.trim().slice(0, 30) + "» non si tocca");
  }
  return guai;
})()`;

/** Che cosa non va nello schermo del gioco: un pulsante fuori, o che il mouse non raggiunge; due scritte di zone diverse una
 *  sull'altra; una scritta che esce. */
const GUAI_DELLO_SCHERMO = `(() => {
  const tocca = ${TOCCABILE}, guai = [];
  for (const b of document.querySelectorAll(".ramo .baccello:not(.misura), .dialogo .semi button, .comandi-app button")) {
    if (getComputedStyle(b).visibility === "hidden" || !b.offsetWidth || b.disabled) continue;
    const r = b.getBoundingClientRect();
    if (r.bottom > innerHeight || r.right > innerWidth || r.left < 0) guai.push("fuori: " + b.textContent.trim());
    else if (!tocca(b)) guai.push("il mouse non arriva a " + b.textContent.trim().slice(0, 40));
  }
  // sotto un colloquio la lamina e il ramo ci sono ancora, spenti: non si guardano
  const zone = document.querySelector(".dialogo") ? ".dialogo, .comandi-app" : ".lamina, .ramo, .visore, .atto, .comandi-app, .velo-protezione";
  const scritte = [...document.querySelectorAll(".palco *")].flatMap((x) => {
    const z = x.closest(zone);
    if (!z || x.closest(".misura, .solo-lettori, svg") || getComputedStyle(x).visibility === "hidden") return [];
    const foglio = x.closest(".lamina-scorre, .parole")?.getBoundingClientRect();
    return [...x.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => {
      const r = document.createRange();
      r.selectNodeContents(n);
      // (l'altezza della riga è più di quella delle lettere)
      return [...r.getClientRects()].filter((q) => q.width > 2 && q.height > 4 && (!foglio || (q.bottom > foglio.top + 4 && q.top < foglio.bottom - 4)))
        .map((q) => ({ z: z.className.split(" ")[0], t: n.textContent.trim().slice(0, 24), sx: q.left, su: q.top + q.height * .18, dx: q.right, giu: q.bottom - q.height * .18 }));
    });
  });
  for (const s of scritte) if (s.dx > innerWidth || s.sx < 0 || s.giu > innerHeight) guai.push("esce dallo schermo «" + s.t + "»");
  for (let i = 0; i < scritte.length; i++) for (let k = i + 1; k < scritte.length; k++) {
    const p = scritte[i], q = scritte[k];
    if (p.z === q.z && p.z !== "visore" && p.z !== "ramo") continue;
    if (Math.min(p.dx, q.dx) - Math.max(p.sx, q.sx) > 2 && Math.min(p.giu, q.giu) - Math.max(p.su, q.su) > 1) guai.push(p.z + " «" + p.t + "» sopra " + q.z + " «" + q.t + "»");
  }
  return [...new Set(guai)];
})()`;

/** Il contrasto delle scritte sullo schermo com'è, con i veli, la grana e le ombre: due fotografie della stessa schermata ferma, con
 *  e senza le scritte, confrontate punto per punto nella pagina. La prova dei colori (prove/atmosfere.test.ts) guarda soltanto
 *  la tavolozza, e gli strati che ci passano sopra non li vede. Torna le scritte, dalla peggiore. */
async function contrasti(e, dove) {
  await e.js("document.getAnimations().forEach((a) => (a instanceof CSSTransition ? a.finish() : a.pause()))");
  const png = async () => (await e.manda("Page.captureScreenshot", { format: "png" })).result.data;
  await attendi(150);
  const con = await png();
  const riquadri = await e.js(`[...document.querySelectorAll(${JSON.stringify(dove)})].flatMap((el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => {
    // (i pulsanti spenti e i segni da soli, come un punto in mezzo, non sono da leggere)
    if (el.closest(".misura, .solo-lettori, .turno.passato, :disabled") || getComputedStyle(el).visibility === "hidden" || !/[\\p{L}\\p{N}]/u.test(n.textContent)) return [];
    const r = document.createRange(); r.selectNodeContents(n);
    return [...r.getClientRects()].filter((x) => x.width > 2 && x.height > 4 && x.left >= 0 && x.top >= 0 && x.right <= innerWidth && x.bottom <= innerHeight).slice(0, 1).map((x) => ({ testo: n.textContent.trim().slice(0, 30), corpo: parseFloat(getComputedStyle(el).fontSize), r: [x.left, x.top, x.right, x.bottom] }));
  }))`);
  await e.js(`document.head.insertAdjacentHTML("beforeend", "<style id='senza-scritte'>.gioco *, .gioco *::before, .gioco *::after { color: transparent !important; text-shadow: none !important; transition: none !important; }</style>")`);
  await attendi(150);
  const senza = await png();
  await e.js("document.getElementById('senza-scritte').remove(); document.getAnimations().forEach((a) => a.play())");
  return e.js(`(async () => {
    const luce = async (b64) => {
      const i = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob());
      const c = new OffscreenCanvas(i.width, i.height).getContext("2d", { willReadFrequently: true });
      c.drawImage(i, 0, 0);
      const d = c.getImageData(0, 0, i.width, i.height).data, l = (v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      const y = new Float32Array(i.width * i.height);
      for (let k = 0; k < y.length; k++) y[k] = .2126 * l(d[4 * k]) + .7152 * l(d[4 * k + 1]) + .0722 * l(d[4 * k + 2]);
      return { y, w: i.width };
    };
    const A = await luce(${JSON.stringify(con)}), B = await luce(${JSON.stringify(senza)});
    const mediana = (v) => v.sort((p, q) => p - q)[v.length >> 1];
    return ${JSON.stringify(riquadri)}.map((q) => {
      const [x0, y0, x1, y1] = q.r.map(Math.round), a = [], b = [];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { a.push(A.y[y * A.w + x]); b.push(B.y[y * B.w + x]); }
      const scarti = a.map((v, i) => Math.abs(v - b[i])), massimo = [...scarti].sort((p, r) => p - r)[Math.floor(scarti.length * .995)];
      if (massimo < .003) return null;
      // il tratto: i punti dove la scritta è piena; il fondo: quello che c'è sotto
      const tratto = mediana(a.filter((_, i) => scarti[i] >= .72 * massimo)), fondo = mediana(b);
      return { testo: q.testo, corpo: q.corpo, rapporto: (Math.max(tratto, fondo) + .05) / (Math.min(tratto, fondo) + .05) };
    }).filter(Boolean).sort((p, q) => p.rapporto - q.rapporto);
  })()`);
}

// ------------------------------------------------------------------ le prove

function finali(...quali) {
  return {
    che: `«${quali.join("» e «")}» con i soli pulsanti, i titoli di coda, il registro`,
    dove: (sito) => `${sito}/?prova=finali&pazienza=${PAZIENZA}&quali=${quali}`,
    misura: [1600, 900],
    async gioca({ e }) {
      const r = JSON.parse(await e.finche("window.__rapportoFinali ? JSON.stringify(window.__rapportoFinali) : null", "il rapporto del pilota", 4 * 60000 * PAZIENZA));
      const caduti = r.finali.filter((f) => f.errore).map((f) => `${f.finale}: ${f.errore}`);
      pretendi(r.ok && r.finali.length === quali.length, [...caduti, r.errore].filter(Boolean).join("; ") || "il pilota non è contento");
      return `${r.finali.reduce((n, f) => n + f.passi, 0)} passi`;
    },
  };
}

const PROVE = {
  /** I sei finali, giocati dal pilota dell'app (app/src/prova/finali.ts): dal menu, ogni passo con il pulsante che lo
   *  manda; alla fine l'impronta dello stato è quella del motore in CPython. In tre parti, che girano insieme. */
  "finali-1": finali("vivi", "due-lettere"),
  "finali-2": finali("prima-nota", "mani-vuote"),
  "finali-3": finali("stiva-piena", "doppio-fondo"),

  /** Chi gioca comincia, cambia stanza, prende una cosa, salva; spegne; riapre, e ritrova la partita. */
  salvataggi: {
    che: "una partita nuova, il salvataggio automatico, un posto, e «Continua» dopo aver riaperto",
    async gioca({ e, g }) {
      await g.alMenu();
      const voci = await g.voci();
      pretendi(!voci.includes("continua") && !voci.includes("carica"), `senza salvataggi il menu offre ${voci}`);
      await g.partitaNuova();
      await g.clicca(".ramo [data-chiave='uscita:ovest']");
      await e.finche("JSON.parse(localStorage.getItem('relitto.salvataggio.automatico') ?? '{}').riassunto?.stanza === 'stiva'", "il salvataggio automatico al cambio di stanza", 6000 * PAZIENZA);
      await g.clicca(".ramo [data-chiave='cosa:tuta']");
      await g.clicca(".fiore .petalo", "^prendi$");
      await e.finche("/prendi la tuta/i.test(document.querySelector('.lamina').innerText)", "«prendi la tuta» nel testo", 6000 * PAZIENZA);
      // un posto, dal menu, con il mouse
      await g.clicca(".comandi-app button", "^menu");
      await g.clicca(".voci-pausa button", "^salva");
      await g.clicca(".salvataggi .posto", "^posto 2");
      await e.finche("!!localStorage.getItem('relitto.salvataggio.2')", "il posto 2", 6000 * PAZIENZA);
      const prima = await g.posto(2);
      pretendi(prima.partita.comandi.join("|") === "ovest|prendi la tuta", `nel posto 2 ci sono i comandi «${prima.partita.comandi.join(", ")}»`);
      // si spegne e si riaccende: «Continua» riprende dal più recente
      await e.manda("Page.reload");
      await g.alMenu();
      pretendi((await g.voci())[0] === "continua", "dopo aver salvato, «Continua» non è la prima voce");
      await g.segnaAvviso();
      await g.clicca(".menu-voci button[data-voce='continua']");
      await g.nelGioco();
      const a = await e.finche("window.__avviso.via && window.__avviso", "l'avviso di «Continua», che passa", 12000 * PAZIENZA);
      pretendi(/posto 2|ultima stanza/i.test(a.dice), `«Continua» dice «${a.dice}»`);
      pretendi(a.via - a.visto >= 3000, `su un computer lento l'avviso di «Continua» resta a schermo ${Math.round(a.via - a.visto)} millesimi`);
      const dopo = await g.stato();
      pretendi(dopo.impronta === prima.impronta && dopo.partita.comandi.length === 2, "«Continua» non riporta la partita di prima");
      return `${dopo.riassunto.nome_stanza}, turno ${dopo.riassunto.turno}`;
    },
  },

  /** Le partite non si perdono: quella più avanti resta da parte, una finita lo dice, una rovinata non fa cadere niente. */
  partite: {
    che: "aperto un salvataggio vecchio, la partita più avanti si ritrova in «Carica»; una finita lo dice; ricominciare non perde niente",
    async gioca({ e, g, ponte }) {
      const [avanti, vecchia, finita] = [await salvataggio(ponte, "vivi.txt", 59), await salvataggio(ponte, "tutto.txt", 6), await salvataggio(ponte, "due-lettere.txt", (c) => c.length)];
      await e.finche("document.readyState === 'complete'", "la pagina");
      // «Continua» prende il più recente
      await g.metti("automatico", avanti.replace(/"creato":"[^"]*"/, `"creato":"${new Date(Date.now() + 60000).toISOString()}"`));
      await g.metti(2, vecchia);
      await g.metti(4, finita);
      // un file di un altro, con un numero al posto del nome della stanza: prima, schermo nero a ogni avvio
      const rovinato = JSON.parse(vecchia);
      Object.assign(rovinato.riassunto, { nome_stanza: 5, stanza: { x: 1 }, atto: "tre" });
      await g.metti(6, JSON.stringify(rovinato));
      await e.manda("Page.reload");
      await g.alMenu();
      const turno = JSON.parse(avanti).riassunto.turno;
      pretendi(new RegExp(`turno ${turno}$`).test(await e.js("document.querySelector(\"[data-voce='continua'] .menu-dettaglio\")?.textContent ?? ''")), "«Continua» non propone il posto automatico");
      await g.clicca(".menu-voci button[data-voce='carica']");
      pretendi(/· finita/.test(await e.js("[...document.querySelectorAll('.posto')].find((b) => /^posto 4/i.test(b.textContent))?.textContent ?? ''")), "il posto di una partita finita non dice che è finita");
      await g.clicca(".salvataggi .posto", "^posto 2");
      await g.nelGioco();
      // guardare e basta non scrive niente; cambiare stanza sì, e la partita di prima resta da parte
      pretendi(JSON.parse(avanti).partita.impronta === (await g.posto("automatico")).partita.impronta, "aprire un salvataggio ha già cambiato il posto automatico");
      await g.clicca(".ramo .baccello.bocca");
      await e.finche(`JSON.parse(localStorage.getItem("relitto.salvataggio.automatico")).partita.impronta !== ${JSON.stringify(JSON.parse(avanti).partita.impronta)}`, "il salvataggio automatico", 6000 * PAZIENZA);
      pretendi((await g.posto("prima"))?.partita.impronta === JSON.parse(avanti).partita.impronta, "la partita più avanti non è rimasta da parte");
      // la si ritrova, con il suo nome, e si riprende da lì
      await e.tasto("F9");
      await g.clicca(".salvataggi .posto", "^automatico, quello di prima");
      await g.clicca(".conferma [data-risposta='si']");
      await e.finche(`/da parte/.test(document.querySelector('.avviso')?.textContent ?? '')`, "la partita ripresa", 20000 * PAZIENZA);
      pretendi((await g.stato()).partita.impronta === JSON.parse(avanti).partita.impronta, "la partita ripresa non è quella");
      // da capo: la partita di adesso si ritrova anche lei
      await g.clicca(".comandi-app button", "^menu");
      await g.clicca(".voci-pausa button", "^ricomincia");
      pretendi(/non si perde/.test(await e.js("document.querySelector('.conferma .sotto')?.textContent ?? ''")), "la domanda di «Ricomincia» non dice dove resta la partita");
      await g.clicca(".conferma [data-risposta='si']");
      await e.finche("/plancia/i.test(document.querySelector('.lamina')?.innerText ?? '') && !document.querySelector('.velo-pannello')", "la partita nuova", 8000 * PAZIENZA);
      // i pulsanti si dispongono un attimo dopo le parole: su una macchina carica il clic cadeva dov'erano prima
      await g.nelGioco();
      await g.clicca(".ramo [data-chiave='uscita:ovest']");
      await e.finche("JSON.parse(localStorage.getItem('relitto.salvataggio.automatico')).riassunto.turno === 1", "il salvataggio della partita nuova", 6000 * PAZIENZA);
      const daParte = [await g.posto("prima"), await g.posto("prima2")].map((p) => p?.partita.impronta);
      pretendi(daParte.includes(JSON.parse(avanti).partita.impronta), "ricominciando, la partita di prima si è persa");
      // una partita finita si riapre dicendolo
      await e.tasto("F9");
      await g.clicca(".salvataggi .posto", "^posto 4");
      await g.clicca(".conferma [data-risposta='si']");
      await e.finche("/La partita è finita\\./.test(document.querySelector('.lamina').innerText)", "«La partita è finita.»", 20000 * PAZIENZA);
      return `da parte al turno ${turno}`;
    },
  },

  /** Un errore mentre si disegna una schermata, e un disco che non risponde: il gioco lo dice, e c'è un'uscita. */
  guasti: {
    che: "una schermata che non si disegna dice che il gioco si è inceppato; un disco che non risponde lo dice il menu",
    prima: `
      const vero = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (...a) { if (window.__guasto === "disegno") throw new Error("guasto di prova"); return vero.apply(this, a); };
      const legge = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k) { if (window.__guasto === "disco" && /salvataggio/.test(k)) throw new Error("accesso negato (prova)"); return legge.call(this, k); };
      window.__guasto = "disco";`,
    tollera: /guasto di prova|\[riparo\]|An error occurred|error boundary/i,
    async gioca({ e, g }) {
      await g.alMenu();
      await e.finche("/Non riesco a leggere i salvataggi: accesso negato/.test(document.querySelector('.avviso')?.textContent ?? '')", "l'avviso del disco che non risponde", 5000 * PAZIENZA);
      await attendi(4500);
      pretendi(await e.js("!!document.querySelector('.avviso.resta')"), "l'avviso del disco che non risponde se ne va da solo");
      await g.clicca(".avviso .chiudi-avviso");
      // i titoli di coda, che disegnano: la tela non parte
      await e.js("window.__guasto = 'disegno'");
      await g.clicca(".menu-voci button[data-voce='nuova']");
      await e.finche("!!document.querySelector('.inceppo')", "«Il gioco si è inceppato.»", 30000 * PAZIENZA);
      pretendi(await g.raggiunge(".inceppo button", "^riavvia il gioco"), "inceppato il gioco, «Riavvia» non si raggiunge");
      await foto(e, "inceppo");
      await e.js("window.__guasto = null");
      await g.clicca(".inceppo button", "^torna al menu");
      await e.finche(centro(".menu-voci button[data-voce='nuova']"), "il menu dopo l'inceppo", 8000 * PAZIENZA);
    },
  },

  /** I clic di chi ha l'abitudine del doppio clic, di chi mira all'orlo, di chi tiene premuto un tasto. */
  gesti: {
    che: "un doppio clic è una mossa sola, l'orlo basso dei pulsanti prende il clic, un tasto tenuto premuto preme una volta",
    async gioca({ e, g, ponte }) {
      await g.alMenu();
      await g.carica(await salvataggio(ponte, "vivi.txt", 3));
      const comandi = async () => (await g.stato()).partita.comandi;
      const inizio = await comandi();
      // «ovest», due volte in fretta: una stanza, non l'andata e il ritorno
      for (const fra of [60, 200, 380]) {
        const prima = (await comandi()).length;
        const [verso] = await e.js("[...document.querySelectorAll('.ramo .baccello.bocca')].map((b) => b.dataset.chiave).filter((c) => /ovest|est$/.test(c))");
        await g.clicca(`.ramo [data-chiave='${verso}']`, null, { volte: 2, fra });
        await attendi(700);
        const dopo = await comandi();
        pretendi(dopo.length === prima + 1, `un doppio clic su «${verso}» (${fra} ms) ha giocato ${dopo.slice(prima).join(", ")}`);
      }
      // in stiva: il fiore di una cosa resta aperto; «aspetta» invece aspetta due volte
      if ((await g.stato()).riassunto.stanza !== "stiva") await g.clicca(".ramo [data-chiave='uscita:ovest']");
      await attendi(700);
      await g.clicca(".ramo [data-chiave='cosa:tuta']", null, { volte: 2 });
      await attendi(600);
      pretendi(await e.js("document.querySelectorAll('.fiore.aperto .petalo').length > 2"), "un doppio clic su una cosa apre il fiore e lo richiude");
      await e.tasto("Escape");
      let prima = (await comandi()).length;
      await g.clicca(".ramo [data-comando='aspetta']", null, { volte: 2 });
      await attendi(600);
      pretendi((await comandi()).length === prima + 2, "due clic in fretta su «aspetta» non aspettano due volte");
      // l'orlo basso: il pulsante sale di poco sotto il mouse, e il clic non si perde
      const orlo = await e.js("(() => { const r = document.querySelector(\".ramo [data-chiave='cosa:tuta']\").getBoundingClientRect(); return [r.left + r.width / 2, r.bottom]; })()");
      for (const su of [1.5, 2.5]) {
        await e.muovi(640, 200);
        await attendi(250);
        await e.muovi(orlo[0], orlo[1] - su);
        await attendi(500);
        await e.clic(orlo[0], orlo[1] - su);
        await attendi(400);
        pretendi(await e.js("!!document.querySelector('.fiore.aperto')"), `un clic a ${su} punti dall'orlo basso di un pulsante si perde`);
        await e.tasto("Escape");
        await attendi(200);
      }
      // «Salva» su un posto pieno: la domanda resta, e il posto non cambia
      await g.metti(5, JSON.stringify({ ...(await g.posto(3)), creato: "2026-01-01T10:00:00.000Z" }));
      await e.tasto("F5");
      await g.raggiunge(".salvataggi .posto", "^posto 5");
      const pieno = await e.finche(centro(".salvataggi .posto", "^posto 5"), "il posto 5");
      await e.clic(...pieno);
      const si = await e.finche(centro(".conferma [data-risposta='si']"), "«Sovrascrivere il posto 5?»");
      await e.tasto("n");
      await attendi(300);
      // il punto comune ai due, se c'è: è lì che il secondo clic rispondeva da solo
      const riquadro = await e.js("(() => { const b = [...document.querySelectorAll('.salvataggi .posto')].find((x) => /^posto 5/i.test(x.textContent.trim())).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })()");
      const x = Math.min(Math.max(si[0], riquadro[0] + 4), riquadro[2] - 4), y = Math.min(Math.max(si[1], riquadro[1] + 4), riquadro[3] - 4);
      await e.clic(x, y, { volte: 2, fra: 200 });
      await attendi(600);
      pretendi((await g.posto(5)).creato.startsWith("2026-01-01"), "un doppio clic su un posto pieno lo sovrascrive senza chiedere");
      pretendi(await e.js("!!document.querySelector('.conferma')"), "la domanda «Sovrascrivere?» non è rimasta");
      await e.tasto("n");
      await e.tasto("Escape");
      await e.tasto("Escape");
      // «Torna al gioco» torna al gioco, e non disfa niente
      prima = (await comandi()).length;
      await g.clicca(".comandi-app button", "^menu");
      await g.clicca(".voci-pausa button", "^ricomincia");
      await g.clicca(".conferma [data-risposta='no']", null, { volte: 2, fra: 200 });
      await attendi(500);
      pretendi(await e.js("!document.querySelector('.velo-pannello')"), "«Torna al gioco» lascia aperta la pausa");
      pretendi((await comandi()).length === prima, "un doppio clic su «Torna al gioco» ha cambiato la partita");
      // davanti all'Anziano: il doppio clic su «[Resta.]» non salta l'ultima voce
      await g.carica(await salvataggio(ponte, "vivi.txt", "[Chiudi gli occhi e lascia andare.]"));
      await g.clicca(".dialogo .semi button", "Resta", { volte: 2, fra: 200 }, 12000);
      await attendi(900);
      pretendi(/Apri gli occhi/.test(await e.js("document.querySelector('.dialogo .semi')?.innerText ?? ''")), "un doppio clic su «[Resta.]» salta l'ultima voce");
      // Invio tenuto premuto su «Nuova partita»: la domanda resta lì
      await e.tasto("Escape");
      await g.clicca(".voci-pausa button", "^menu principale");
      await e.finche(centro(".menu-voci button[data-voce='nuova']"), "il menu");
      await e.js("document.querySelector(\".menu-voci button[data-voce='nuova']\").focus()");
      await e.tasto("Enter", { ripetizioni: 8 });
      await attendi(400);
      pretendi(await e.js("!!document.querySelector('.conferma') && !document.querySelector('.intro')"), "Invio tenuto premuto su «Nuova partita» risponde da solo «Comincia»");
      return `${inizio.length} comandi di partenza`;
    },
  },

  /** Su uno schermo da portatile non tutto quello che si porta sta sul filo: in vista restano le cose che servono, quelle dietro
   *  «+N» si accendono come le altre, e chi le apre legge di che cosa è il menu. */
  portatile: {
    che: "a 1280 × 720 le chiavi si vedono davanti alla Grande Porta, e quello che sta dietro «+N» si accende e dice il suo nome",
    async gioca({ e, g, ponte }) {
      await g.alMenu();
      await g.carica(await salvataggio(ponte, "vivi.txt", (c) => c.indexOf("usa il seme sulla grande porta")));
      const portate = await e.js("document.querySelectorAll('.ramo .baccello.con-te:not(.piu)').length");
      for (const chiave of ["seme", "stele", "nucleo"]) {
        const dietro = await e.js(`[...document.querySelectorAll(".ramo [data-nascosti]")].some((b) => b.dataset.nascosti.split(/ (?=cosa:)/).includes("cosa:${chiave}"))`);
        pretendi(!dietro, `davanti alla Grande Porta «${chiave}» sta dietro «+N»`);
      }
      await foto(e, "porta");
      // una cosa dietro «+N»: aperto il suo menu, al posto di «+N» c'è il suo nome
      const dietro = await e.js("document.querySelector('.ramo [data-nascosti]')?.dataset.nascosti.split(/ (?=cosa:)/)[0].slice(5) ?? null");
      if (dietro) {
        pretendi(await e.js("!!document.querySelector('.ramo [data-nascosti]').title"), "«+N» non dice i nomi di quello che nasconde");
        await g.clicca(".ramo [data-avvia='altri']");
        await g.clicca(`.fiore .petalo[data-chiave='cosa:${dietro}']`);
        await attendi(500);
        pretendi(await e.js("!!document.querySelector('.ramo .nome-dietro.aperto')?.textContent.trim()"), `aperto «${dietro}» da «+N», niente dice di che cosa è il menu`);
        await foto(e, "dietro");
        await e.tasto("Escape");
      }
      // il cristallo si sveglia con il dispositivo medico, un passo obbligato: «tocca una cosa accesa», e lui è acceso
      await g.carica(await salvataggio(ponte, "vivi.txt", "prendi il cristallo"));
      await g.clicca(".ramo [data-chiave='cosa:dispositivo medico']");
      await g.clicca(".fiore .petalo", "^usa con");
      await attendi(500);
      const spenti = await e.js("[...document.querySelectorAll('.ramo [data-comando]')].filter((b) => b.style.visibility !== 'hidden' && !b.classList.contains('possibile')).map((b) => b.textContent.trim())");
      pretendi(!spenti.length, `«tocca una cosa accesa», e si possono toccare anche queste, spente: ${spenti.join(", ")}`);
      await foto(e, "cristallo");
      await g.clicca(".ramo .possibile", "^il cristallo$");
      await e.finche("/tiepido/.test(document.querySelector('.turno.attuale').innerText)", "il cristallo sveglio", 5000 * PAZIENZA);
      return `${portate} cose portate`;
    },
  },

  /** Durante una conversazione il menu si apre con il mouse, «Annulla» la disfa tutta, e le parole che non ci stanno lo dicono. */
  colloquio: {
    che: "parlando con l'Anziano il menu si apre con il mouse, la conversazione si annulla, e il benvenuto lungo si legge tutto",
    prima: 'localStorage.setItem("relitto.opzioni", JSON.stringify({ testoGrande: true, carattere: "atkinson" }));',
    async gioca({ e, g, ponte }) {
      await g.alMenu();
      let scorse = 0;
      for (const [percorso, fino, nome] of [["tutto.txt", "parla con l'anziano", "il benvenuto lungo"], ["anziano-in-ascolto.txt", "[Resta.]", "l'ultima voce"]]) {
        await g.carica(await salvataggio(ponte, percorso, fino));
        await attendi(1200);
        await foto(e, `colloquio-${scorse}`);
        const [parole, spazio] = await e.js("(() => { const p = document.querySelector('.dialogo .parole'); return [p.scrollHeight, p.clientHeight]; })()");
        if (parole > spazio + 6) {
          scorse += 1;
          await g.clicca(".dialogo .dialogo-continua");
          await attendi(900);
          const [dove, resta] = await e.js("(() => { const p = document.querySelector('.dialogo .parole'); return [p.scrollTop, p.scrollHeight - p.scrollTop - p.clientHeight]; })()");
          pretendi(dove > 0 && (resta < 6 || dove > spazio / 2), `${nome}: «continua» non porta avanti le parole (${dove} punti, ne restano ${resta})`);
        }
        pretendi(await g.raggiunge(".comandi-app button", "^diario"), `${nome}: il mouse non arriva a «diario»`);
        await g.clicca(".comandi-app button", "^menu");
        await g.clicca(".voci-pausa button", "^annulla la conversazione");
        await e.finche("!document.querySelector('.dialogo')", `${nome}: la conversazione annullata`, 5000 * PAZIENZA);
        await attendi(300);
        const s = await g.stato();
        pretendi(s.riassunto.stanza === "santuario centrale" && !s.partita.comandi.some((c) => /anziano/i.test(c)), `${nome}: annullata la conversazione, restano i comandi ${s.partita.comandi.slice(-3).join(", ")}`);
      }
      pretendi(scorse > 0, "il benvenuto lungo con il testo grande ci sta tutto: la prova di «continua» non guarda più niente");
    },
  },

  /** I pannelli, dallo schermo più piccolo al più largo: come uscirne si vede sempre, e se c'è altro sotto lo si dice. */
  pannelli: {
    che: "da 1024 × 576 a 2560 × 1080, con il testo normale e grande, ogni pannello mostra come uscirne, e quello che non ci sta lo dice",
    async gioca({ e, g, ponte }) {
      const guai = [], scorrono = new Set();
      let visti = 0;
      const guarda = async (quale) => {
        visti += 1;
        await attendi(60);
        const [w, h, testo] = aspetto;
        for (const x of await e.js(GUAI_DEL_PANNELLO)) guai.push(`${quale}, ${w} × ${h}, testo ${testo}: ${x}`);
        const sotto = await e.js("Math.max(0, ...[...document.querySelectorAll('.pannello *')].filter((x) => /auto|scroll/.test(getComputedStyle(x).overflowY)).map((x) => x.scrollHeight - x.scrollTop - x.clientHeight))");
        if (sotto > 4) scorrono.add(`${quale} a ${w} × ${h}, ${testo}: ${sotto} punti`);
      };
      const preme = (selettore, testo = null) => e.js(`[...document.querySelectorAll(${JSON.stringify(selettore)})].find((b) => ${testo ? `new RegExp(${JSON.stringify(testo)}, "i").test(b.textContent.trim())` : "true"}).click()`);
      const opzioni = async (dove) => {
        for (const s of ["gioco", "grafica", "audio"]) {
          await preme(".opzioni-schede button", `^${s}`);
          await guarda(`Opzioni, ${s}${dove}`);
        }
      };
      const ASPETTI = [[1024, 576, "normale"], [1024, 576, "grande"], [1093, 614, "normale"], [1093, 614, "grande"], [1280, 720, "normale"], [1280, 720, "grande"], [1366, 768, "grande"], [1920, 1080, "grande"], [2560, 1080, "grande"]];
      let aspetto = ASPETTI[0];
      const mostra = async (a) => {
        aspetto = a;
        await e.misura(a[0], a[1]);
        await e.js(`document.querySelectorAll("[data-testo]").forEach((x) => { x.dataset.testo = "${a[2]}"; x.dataset.carattere = "${a[2] === "grande" ? "atkinson" : "newsreader"}"; })`);
      };
      // tutti i posti pieni, con i nomi lunghi delle stanze vere, e il registro con i sei finali
      await e.finche("document.readyState === 'complete'", "la pagina");
      const [prima, dopo] = [await salvataggio(ponte, "vivi.txt", 3), await salvataggio(ponte, "vivi.txt", 59)];
      for (const [k, posto] of [1, 2, 3, 4, 5, 6, "automatico", "prima", "prima2"].entries()) await g.metti(posto, k % 2 ? dopo : prima);
      const righe = (await readFile(path.join(RADICE, "relitto-silente", "finali.fav"), "utf8")).match(/Registro di bordo, [^"\\\\]*/g);
      const sei = ["vivi", "prima-nota", "stiva-piena", "doppio-fondo", "mani-vuote", "due-lettere"].map((finale, k) => ({ finale, data: `2026-12-0${k + 1}T10:00:00Z`, riga: finale === "due-lettere" ? null : righe[k] }));
      await e.js(`localStorage.setItem("relitto.registro-dei-finali", ${JSON.stringify(JSON.stringify(sei))})`);
      await e.manda("Page.reload");
      await g.alMenu();
      for (const a of ASPETTI) {
        await mostra(a);
        for (const voce of ["carica", "opzioni", "registro"]) {
          await preme(`.menu-voci button[data-voce='${voce}']`);
          if (voce === "opzioni") await opzioni(" (menu)");
          else await guarda(voce === "carica" ? "Carica (menu)" : "Registro dei finali");
          await preme(".velo-pannello .chiudi");
        }
      }
      for (const [forma, testo] of [["acciaio", prima], ["membrana", dopo]]) {
        await e.misura(1280, 720);
        await g.carica(testo);
        for (const a of ASPETTI) {
          await mostra(a);
          await preme(".comandi-app button", "^menu");
          await guarda(`In pausa, ${forma}`);
          for (const [voce, nome] of [["^salva", "Salva"], ["^carica", "Carica"], ["^opzioni", "Opzioni"], ["^tasti", "Tasti"], ["^diario", "Diario"]]) {
            if (!(await e.js("!!document.querySelector('.voci-pausa')"))) await preme(".comandi-app button", "^menu");
            await preme(".voci-pausa button", voce);
            if (nome === "Opzioni") await opzioni(`, ${forma}`);
            else if (nome === "Diario")
              for (const scheda of await e.js("[...document.querySelectorAll('.diario-schede button')].map((b) => b.dataset.pagina)")) {
                await preme(`.diario-schede [data-pagina='${scheda}']`);
                await guarda(`Diario, ${scheda}, ${forma}`);
              }
            else await guarda(`${nome}, ${forma}`);
            await preme(".velo-pannello .chiudi");
            await attendi(30);
          }
          if (await e.js("!!document.querySelector('.voci-pausa')")) await preme(".voci-pausa button", "^riprendi");
        }
      }
      pretendi(!guai.length, `${guai.length} volte su ${visti}:\n     ${guai.slice(0, 40).join("\n     ")}`);
      if (process.env.RELITTO_DICE) console.log([...scorrono].join("\n"));
      return `${visti} pannelli guardati, ${scorrono.size} con «continua»`;
    },
  },

  /** Lo schermo del gioco nella finestra più piccola, 1093 × 614 (tauri.conf.json): si raggiunge tutto, e le scritte non si pestano. */
  finestra: {
    che: "nella finestra più piccola, con il testo normale e grande, ogni pulsante si raggiunge e nessuna scritta ne copre un'altra",
    sempre: tauriFinto(),
    prima: 'localStorage.setItem("relitto.opzioni", JSON.stringify({ rivelazione: false, apparizioni: false }));',
    async gioca({ e, g, ponte }) {
      const { minWidth: W, minHeight: H } = JSON.parse(await readFile(path.join(RADICE, "app", "src-tauri", "tauri.conf.json"), "utf8")).app.windows[0];
      const guai = [];
      await g.alMenu();
      // ogni posto si trova dal suo comando, e si guarda che sia quello. Contati, i comandi si erano spostati con la storia: «con l'Anziano»
      // era l'anticamera, e «nella protezione» l'aria era tornata al 49 (2 gennaio 2027)
      for (const [percorso, fino, dove, segno] of [
        ["vivi.txt", "indossa la tuta", "nella stiva", ".ramo .baccello"],
        ["vivi.txt", (k) => k.indexOf("usa il seme sulla grande porta"), "davanti alla porta", ".ramo .baccello"],
        ["vivi.txt", "parla con l'anziano", "con l'Anziano", ".dialogo .semi button"],
        ["tutto.txt", (k) => k.indexOf("ricarica la tuta"), "nella protezione", ".velo-protezione"],
        ["limite-I3.txt", (k) => k.lastIndexOf("su"), "nella fuga", ".gioco[data-ipossia]"],
      ]) {
        await e.misura(1280, 720);
        await g.carica(await salvataggio(ponte, percorso, fino));
        await e.misura(W, H);
        await e.finche(`!!document.querySelector("${segno}")`, `${dove}: ${segno}`, 8000 * PAZIENZA);
        // la misura nuova arriva alla pagina con un fotogramma, e con il computer carico può farsi aspettare: finché non disegna, sembra
        // tutto fuori dallo schermo
        pretendi(await e.js("new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r(true))); setTimeout(() => r(false), 40000); })"), `${dove}: la pagina non disegna da quaranta secondi`);
        // qualcuno ha appena parlato: accanto a «diario» e «menu» c'è anche «ridici»
        for (const [parlato, scritta] of [[true, "basta"], [false, "ridici"]]) {
          await e.js(`Object.assign(window.__finto.suono, { parlato: ${parlato} })`);
          await e.finche(`document.querySelector(".comandi-app [data-voci]")?.dataset.voci === "${scritta}"`, `«${scritta}», ${dove}`, 4000 * PAZIENZA);
        }
        for (const testo of ["normale", "grande"]) {
          await e.js(`document.querySelectorAll("[data-testo]").forEach((x) => (x.dataset.testo = "${testo}"))`);
          await attendi(700);
          // con il computer occupato la pagina è ancora a metà, e sembra tutto fuori: un guaio vero resta, quello si mette a posto
          let trovati = await e.js(GUAI_DELLO_SCHERMO);
          for (const fine = Date.now() + 3000 * PAZIENZA; trovati.length && Date.now() < fine; trovati = await e.js(GUAI_DELLO_SCHERMO)) await attendi(250);
          for (const x of trovati) guai.push(`${dove}, testo ${testo}: ${x}`);
          await foto(e, `finestra-${dove.replace(/[^a-z]+/gi, "-")}-${testo}`);
        }
      }
      pretendi(!guai.length, `a ${W} × ${H}:\n     ${guai.join("\n     ")}`);
      return `${W} × ${H}`;
    },
  },

  /** Con l'aria quasi finita le scritte si leggono, e stanno ferme sulla loro riga. */
  ipossia: {
    che: "con l'aria quasi finita le uscite e la cifra dell'aria si leggono, e le parole non saltano da una riga all'altra",
    // (il movimento lo si chiede: con quello ridotto, che certe macchine hanno di loro, il testo sta fermo)
    prima: 'localStorage.setItem("relitto.opzioni", JSON.stringify({ rivelazione: false, apparizioni: false, movimento: "pieno" }));',
    async gioca({ e, g, ponte }) {
      await g.alMenu();
      const peggiori = [];
      for (const [percorso, fino, nome] of [["due-lettere.txt", 100, "aria bassa"], ["limite-I3.txt", 153, "la fuga"]]) {
        await g.carica(await salvataggio(ponte, percorso, fino));
        await attendi(2500);
        pretendi(await e.js("!!document.querySelector('.gioco[data-ipossia]')"), `${percorso}, ${fino} comandi: non c'è più l'ipossia da guardare`);
        // la riga di ogni parola, in quattro momenti del vacillare
        const righe = await e.js(`(() => {
          const p = [...document.querySelectorAll(".turno.attuale .b-paragrafo")], giri = document.getAnimations().filter((a) => a.animationName === "vacilla");
          const dove = () => p.flatMap((x) => { const n = document.createTreeWalker(x, NodeFilter.SHOW_TEXT), out = []; while (n.nextNode()) for (const m of n.currentNode.textContent.matchAll(/\\S+/g)) { const r = document.createRange(); r.setStart(n.currentNode, m.index); r.setEnd(n.currentNode, m.index + m[0].length); out.push(m[0] + "@" + Math.round(r.getClientRects()[0].top)); } return out; });
          const tutte = [0, 1100, 2200, 3300].map((t) => { giri.forEach((a) => { a.pause(); a.currentTime = t; }); return dove(); });
          giri.forEach((a) => a.play());
          return { vacillano: giri.length, parole: tutte[0].length, saltate: tutte[0].filter((x, k) => tutte.some((t) => t[k] !== x)).map((x) => x.split("@")[0]) };
        })()`);
        pretendi(righe.vacillano > 0 && righe.parole > 0, `${nome}: il testo non vacilla più`);
        pretendi(!righe.saltate.length, `${nome}: vacillando cambiano riga ${righe.saltate.length} parole su ${righe.parole}: ${righe.saltate.slice(0, 6).join(", ")}`);
        const c = await contrasti(e, ".ramo .baccello, .ramo .baccello *, .visore *, .lamina *, .comandi-app *, .atto");
        await foto(e, `ipossia-${peggiori.length}`);
        // le scritte grandi (24 punti in su) si leggono da 3 a 1, le altre da 4,5
        const sotto = c.filter((x) => x.rapporto < (x.corpo >= 24 ? 3 : 4.5));
        pretendi(c.length > 20 && !sotto.length, `${nome}: ${sotto.length} scritte su ${c.length} si leggono male: ${sotto.slice(0, 12).map((x) => `«${x.testo}» ${x.rapporto.toFixed(2)}`).join(", ")}`);
        peggiori.push(`${nome} ${c[0].rapporto.toFixed(1)} («${c[0].testo}»)`);
      }
      // a partita finita il testo del finale sta fermo
      await g.carica(await salvataggio(ponte, "due-lettere.txt", (c) => c.length));
      await attendi(1500);
      pretendi(!(await e.js("document.getAnimations().some((a) => a.animationName === 'vacilla')")), "finita la partita, il testo del finale vacilla ancora");
      return `le peggiori: ${peggiori.join(", ")}`;
    },
  },

  /** I titoli di coda, tornando indietro con la rotella. */
  titoli: {
    che: "nei titoli di coda, tornando indietro con la rotella, il primo cartello resta in vista e il nastro riparte subito",
    prima: 'localStorage.setItem("relitto.opzioni", JSON.stringify({ movimento: "pieno" }));',
    async gioca({ e, g }) {
      await g.alMenu();
      await g.clicca(".menu-voci button[data-voce='riconoscimenti']");
      await e.finche("!!document.querySelector('.titoli-nastro')", "i titoli di coda", 10000 * PAZIENZA);
      const primo = () => e.js("(() => { const r = document.querySelector('.tit-apertura').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; })()");
      await e.finche("document.querySelector('.tit-apertura').getBoundingClientRect().bottom < innerHeight * .55", "il primo cartello oltre la metà", 40000 * PAZIENZA);
      for (let i = 0; i < 14; i++) await e.rotella(640, 360, -120);
      await attendi(120);
      const [su, giu, alta] = await primo();
      pretendi(su >= 0 && giu <= alta, `tornando indietro il primo cartello sta da ${Math.round(su)} a ${Math.round(giu)} punti, in una finestra di ${alta}`);
      await attendi(1500);
      pretendi((await primo())[0] < su - 5, "tornati indietro, il nastro non riparte");
      for (let i = 0; i < 10; i++) await e.rotella(640, 360, 120);
      await attendi(200);
      pretendi((await primo())[0] < su - 600, "la rotella in avanti non porta avanti");
      await e.tasto("Escape");
      await e.finche(centro(".menu-voci button[data-voce='nuova']"), "il menu", 8000 * PAZIENZA);
    },
  },

  /** Le voci, con un motore audio finto che annota i comandi: il pulsante «ridici», F2 ed Esc, il tasto S davanti all'Anziano, le
   *  risposte che compaiono sotto il mouse fermo. */
  voci: {
    che: "«ridici» e «basta» fanno quello che dicono, Esc apre la pausa mentre parla un altro, S non fa tacere il congedo, e una risposta comparsa sotto il mouse si sente",
    sempre: tauriFinto(),
    prima: 'localStorage.setItem("relitto.opzioni", JSON.stringify({ movimento: "pieno" }));',
    async gioca({ e, g, ponte }) {
      const voci = () => e.js("window.__finto.suono.comandi.filter((c) => c.tipo === 'racconto').map((c) => typeof c.valore === 'string' ? c.valore : 'anteprima ' + c.valore.anteprima)");
      const suono = (s) => e.js(`Object.assign(window.__finto.suono, ${JSON.stringify(s)})`);
      const pulsante = () => e.js("document.querySelector('.comandi-app [data-voci]')?.dataset.voci ?? null");
      const posti = () => e.js("[...document.querySelectorAll('.comandi-app button:not([data-voci])')].map((b) => Math.round(b.getBoundingClientRect().left)).join()");
      const pausa = () => e.js("!!document.querySelector('.voci-pausa')");
      await g.alMenu();
      await g.carica(await salvataggio(ponte, "vivi.txt", 6));
      // finché non ha parlato nessuno il pulsante non c'è
      await attendi(900);
      pretendi((await pulsante()) === null, "«ridici» c'è prima che qualcuno abbia parlato");
      const dove = await posti();
      await suono({ parlato: true, comandi: [] });
      await e.finche("document.querySelector('.comandi-app [data-voci]')?.dataset.voci === 'basta'", "«basta» mentre qualcuno parla", 4000 * PAZIENZA);
      await g.clicca(".comandi-app [data-voci]");
      await suono({ parlato: false });
      await e.finche("document.querySelector('.comandi-app [data-voci]')?.dataset.voci === 'ridici'", "«ridici» quando nessuno parla", 4000 * PAZIENZA);
      await attendi(500);
      await g.clicca(".comandi-app [data-voci]");
      await e.tasto("F2");
      pretendi((await voci()).join() === "basta,ridici,ridici", `«basta», «ridici» e F2 hanno mandato ${(await voci()).join()}`);
      pretendi((await posti()) === dove, `«diario» e «menu» si sono mossi: ${dove} e poi ${await posti()}`);
      // parla un altro (il nastro di L.V.): Esc apre la pausa, e non zittisce nessuno
      await suono({ racconto: false, parlato: true, comandi: [] });
      await e.tasto("Escape");
      await e.finche("!!document.querySelector('.voci-pausa')", "la pausa, con Esc, mentre parla un altro", 4000 * PAZIENZA);
      pretendi(!(await voci()).includes("zitto"), "Esc ha zittito William, che non parlava");
      await e.tasto("Escape");
      await e.finche("!document.querySelector('.voci-pausa')", "la pausa chiusa", 4000 * PAZIENZA);
      // parla William: un Esc da solo lo zittisce
      await attendi(1100);
      await suono({ racconto: true, comandi: [] });
      await e.tasto("Escape");
      await attendi(350);
      pretendi((await voci()).join() === "zitto" && !(await pausa()), "il primo Esc non zittisce e basta");
      // il motore continua a dire che parla (l'uscita audio persa): due Esc entro un secondo aprono la pausa. I due tasti li preme la
      // pagina: da fuori, sulle macchine lente di GitHub, il secondo arriva anche dopo un secondo, e allora è di nuovo un primo, com'è giusto
      let fra = Infinity;
      for (let giro = 0; giro < 6 && fra >= 1000 && !(await pausa()); giro++) {
        await attendi(1100);
        fra = await e.js(`new Promise((fatto) => {
          const esc = () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
          const primo = performance.now();
          esc();
          setTimeout(() => { esc(); fatto(performance.now() - primo); }, 150);
        })`);
      }
      await e.finche("!!document.querySelector('.voci-pausa')", `la pausa con due Esc, il secondo dopo ${Math.round(fra)} millesimi`, 4000 * PAZIENZA);
      await suono({ racconto: false, parlato: false });
      // davanti all'Anziano: la risposta nuova compare sotto il mouse fermo, che poi si sposta di poco e si ferma. Il primo giro
      // serve a sapere dove comparirà
      const quale = (re) => e.js(`(() => { const b = [...document.querySelectorAll(".dialogo .semi button")].find((x) => ${re}.test(x.textContent)); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, tasto: b.getAttribute("aria-keyshortcuts"), testo: b.textContent }; })()`);
      const anziano = await salvataggio(ponte, "tutto.txt", "parla con l'anziano");
      let c = null;
      for (const giro of [1, 2]) {
        await g.carica(anziano);
        await attendi(1500);
        if (giro === 2) await e.muovi(c.x, c.y);
        await e.tasto((await quale("/Chi eravate/")).tasto);
        await e.finche("/E io che c.entro/.test(document.querySelector('.dialogo .semi')?.textContent ?? '')", "la risposta nuova", 5000 * PAZIENZA);
        await attendi(600);
        if (giro === 1) c = await quale("/E io che c.entro/");
      }
      const sotto = await e.js(`document.elementFromPoint(${c.x}, ${c.y})?.closest(".semi button")?.textContent ?? null`);
      pretendi(/E io che c.entro/.test(sotto ?? ""), `sotto il mouse c'è «${sotto}», e non la risposta nuova: la prova non guarda niente`);
      await suono({ comandi: [] });
      await attendi(700);
      pretendi(!(await voci()).some((v) => v.startsWith("anteprima")), "con il mouse fermo la risposta si sente da sola");
      for (const d of [3, 6, 9]) await e.muovi(c.x + d, c.y);
      await attendi(900);
      pretendi((await voci()).some((v) => v.startsWith("anteprima")), `«${sotto}», comparsa sotto il mouse, resta muta`);
      // uscito il mouse, niente
      await suono({ comandi: [] });
      await e.muovi(c.x, c.y);
      await e.muovi(5, 5);
      await attendi(700);
      pretendi(!(await voci()).some((v) => v.startsWith("anteprima")), "William dice una risposta che non è più sotto il mouse");
      // «Da qui non si torna», con il tasto S: il congedo non tace, e la figura si scioglie
      await g.carica(await salvataggio(ponte, "anziano-in-ascolto.txt", (k) => k.indexOf("[Chiudi gli occhi e lascia andare.]")));
      await attendi(1500);
      await g.clicca(".dialogo .semi button", "Chiudi gli occhi");
      await e.finche("!!document.querySelector('.conferma')", "«Da qui non si torna»", 5000 * PAZIENZA);
      await suono({ comandi: [] });
      await e.tasto("s");
      await e.finche("window.__finto.suono.comandi.some((c) => c.tipo === 'turno')", "il congedo", 5000 * PAZIENZA);
      await attendi(600);
      const dopo = await e.js("(() => { const c = window.__finto.suono.comandi; return c.slice(c.findIndex((x) => x.tipo === 'turno')).filter((x) => x.tipo === 'racconto').map((x) => x.valore); })()");
      pretendi(!dopo.includes("zitto"), "S fa tacere William appena comincia il congedo");
      pretendi(await e.js("!!document.querySelector('.dialogo .sinistra.attesa, .dialogo [data-dissolvenza], .dialogo .attesa')"), "con S la figura non si scioglie: le parole compaiono subito");
      return `«${sotto.trim()}» sotto il mouse fermo`;
    },
  },

  /** Uscire, con un processo finto: la partita si scrive; se il disco non può, lo si dice, e si può restare. */
  uscire: {
    che: "uscendo la partita si scrive; se il disco è pieno o non risponde il gioco lo dice e chiede; F11 funziona anche durante un finale",
    sempre: tauriFinto(),
    tollera: /spazio insufficiente|registro dei finali/i,
    async gioca({ e, g, ponte }) {
      const fatti = () => e.js("window.__finto.fatti");
      await g.alMenu();
      await g.carica(await salvataggio(ponte, "vivi.txt", 3));
      // non si è giocato niente: la X chiude senza scrivere
      await e.js("window.__finto.chiudi()");
      await e.finche("window.__finto.fatti.distrutta === 1", "la finestra chiusa", 5000 * PAZIENZA);
      pretendi((await g.posto("automatico")) === null, "guardare un salvataggio e uscire ha scritto il posto automatico");
      // con una mossa, e il disco pieno: si chiede
      await g.clicca(".ramo [data-comando='aspetta']");
      await attendi(500);
      await e.js("window.__finto.disco = 'pieno'");
      await e.js("window.__finto.chiudi()");
      await e.finche("/non si è salvata. Esci lo stesso/.test(document.querySelector('.uscita-sopra .domanda')?.textContent ?? '')", "«La partita non si è salvata. Esci lo stesso?»", 5000 * PAZIENZA);
      pretendi(/Spazio insufficiente/.test(await e.js("document.querySelector('.uscita-sopra .sotto').textContent")), "la domanda non dice il motivo");
      pretendi((await fatti()).distrutta === 1, "la finestra si è chiusa senza aspettare la risposta");
      await foto(e, "uscita");
      await g.clicca(".uscita-sopra [data-risposta='no']");
      await attendi(300);
      pretendi(await g.raggiunge(".ramo .baccello.bocca"), "detto «Resta», il gioco non risponde");
      // tornato il disco, la X scrive e chiude
      await e.js("window.__finto.disco = null");
      await e.js("window.__finto.chiudi()");
      await e.finche("window.__finto.fatti.distrutta === 2", "la finestra chiusa", 5000 * PAZIENZA);
      pretendi((await g.posto("automatico"))?.partita.comandi.at(-1) === "aspetta", "uscendo, l'ultima mossa non si è scritta");
      // un disco che non risponde: due secondi, e lo si dice; la seconda X chiude comunque
      await g.clicca(".ramo [data-comando='aspetta']");
      await attendi(500);
      await e.js("window.__finto.disco = 'muto'");
      await e.js("window.__finto.chiudi()");
      await e.finche("/disco non risponde/i.test(document.querySelector('.uscita-sopra .sotto')?.textContent ?? '')", "«Il disco non risponde»", 8000 * PAZIENZA);
      await e.js("window.__finto.chiudi()");
      await e.finche("window.__finto.fatti.distrutta === 3", "la seconda X", 5000 * PAZIENZA);
      await e.js("window.__finto.disco = null");
      await g.clicca(".uscita-sopra [data-risposta='no']");
      // F11: nel gioco, e durante la scena di un finale
      const pieno = () => e.js("window.__finto.schermo");
      const cambia = async (dove) => {
        const prima = await pieno();
        await e.tasto("F11");
        await attendi(300);
        pretendi((await pieno()) === !prima, `F11 ${dove} non fa niente`);
      };
      await cambia("nel gioco");
      await g.carica(await salvataggio(ponte, "vivi.txt", (c) => c.length - 1), 5);
      await g.clicca(".ramo [data-chiave='uscita:dentro']");
      await e.finche("!!document.querySelector('.finale')", "la scena del finale", 30000 * PAZIENZA);
      await cambia("durante la scena di un finale");
      const ignoti = await e.js("[...new Set(window.__finto.ignoti)]");
      pretendi(!ignoti.length, `il processo finto non conosce ${ignoti.join(", ")}`);
    },
  },

  /** L'aggiornamento, con una rete finta: una domanda alla volta, uno scaricamento alla volta. */
  aggiornamento: {
    che: "la versione nuova si chiede quando non c'è altro davanti; annullata e ripresa è uno scaricamento solo; cercando a mano si sa che cerca",
    sempre: tauriFinto({ rete: { attesa: null, versione: "9.9.9", note: "- Una cosa nuova." } }),
    async gioca({ e, g, ponte }) {
      const fatti = () => e.js("window.__finto.fatti");
      const domanda = () => e.js("document.querySelector('.conferma .domanda')?.textContent ?? ''");
      await g.alMenu();
      await g.metti("automatico", await salvataggio(ponte, "vivi.txt", 30));
      await e.manda("Page.reload");
      await g.alMenu();
      // la ricerca dell'avvio è in viaggio: intanto si va su «Nuova partita»
      await g.clicca(".menu-voci button[data-voce='nuova']");
      await e.finche("/Cominciare una partita nuova/.test(document.querySelector('.conferma .domanda')?.textContent ?? '')", "la domanda della partita nuova", 4000 * PAZIENZA);
      await e.finche("window.__finto.fatti.cercate >= 1", "la ricerca dell'avvio", 5000 * PAZIENZA);
      await e.js("window.__finto.risponde()");
      await attendi(800);
      pretendi(/Cominciare una partita nuova/.test(await domanda()), `l'aggiornamento ha preso il posto della domanda aperta: «${await domanda()}»`);
      await g.clicca(".conferma [data-risposta='no']");
      await e.finche("/È uscita la versione 9.9.9/.test(document.querySelector('.conferma .domanda')?.textContent ?? '')", "la domanda dell'aggiornamento, dopo l'altra", 4000 * PAZIENZA);
      await g.clicca(".conferma [data-risposta='no']");
      await attendi(400);
      pretendi(!(await domanda()), "detto «Più tardi», la domanda torna");
      // a mano, con la rete lenta: l'avviso resta fino alla risposta, e due clic sono una ricerca
      const prima = (await fatti()).cercate;
      await g.clicca(".menu-voci button[data-voce='aggiorna']");
      await attendi(4200);
      pretendi(/Cerco una versione nuova/.test(await g.avviso()), "la ricerca è in corso, e l'avviso se n'è già andato");
      await g.clicca(".menu-voci button[data-voce='aggiorna']");
      await attendi(300);
      await e.js("window.__finto.risponde()");
      await e.finche("/È uscita la versione 9.9.9/.test(document.querySelector('.conferma .domanda')?.textContent ?? '')", "la domanda dell'aggiornamento", 6000 * PAZIENZA);
      pretendi((await fatti()).cercate === prima + 1, "due clic su «Cerca aggiornamenti» sono due ricerche");
      pretendi(!(await g.avviso()), "trovata la versione, l'avviso della ricerca è ancora lì");
      // si scarica, si annulla, ci si ripensa: è lo stesso scaricamento, da dov'era
      await e.js("Object.assign(window.__finto.rete, { attesa: 0, pezzi: 60, ogni: 100 })");
      await g.clicca(".conferma [data-risposta='si']");
      await e.finche("/Scarico l.aggiornamento/.test(document.querySelector('.aggiornamento .sotto')?.textContent ?? '')", "la barra che si riempie", 4000 * PAZIENZA);
      await g.clicca(".aggiornamento [data-tocco='annulla']");
      await attendi(700);
      await g.clicca(".menu-voci button[data-voce='aggiorna']");
      await g.clicca(".conferma [data-risposta='si']");
      await e.finche("/Scarico l.aggiornamento: [1-9]/.test(document.querySelector('.aggiornamento .sotto')?.textContent ?? '')", "lo scaricamento ripreso", 4000 * PAZIENZA);
      await e.finche("window.__finto.fatti.installate === 1", "l'installazione", 15000 * PAZIENZA);
      let f = await fatti();
      pretendi(f.scaricate === 1 && f.finite === 1, `annullato e ripreso, gli scaricamenti sono ${f.scaricate}`);
      // annullato e lasciato: finisce da solo, non installa niente, e il pacchetto si lascia
      await e.manda("Page.reload");
      await g.alMenu();
      await e.js("Object.assign(window.__finto.rete, { attesa: 0, pezzi: 20, ogni: 60 })");
      // chi la chiede a mano mentre quella dell'avvio aspetta ha la sua risposta
      await g.clicca(".menu-voci button[data-voce='aggiorna']");
      await e.js("window.__finto.risponde()");
      await g.clicca(".conferma [data-risposta='si']");
      pretendi((await fatti()).cercate === 1, "chiesta a mano mentre quella dell'avvio aspetta, la ricerca è doppia");
      await e.finche("/Scarico/.test(document.querySelector('.aggiornamento .sotto')?.textContent ?? '')", "la barra", 4000 * PAZIENZA);
      await g.clicca(".aggiornamento [data-tocco='annulla']");
      await e.finche("window.__finto.fatti.finite === 1", "lo scaricamento lasciato, finito", 8000 * PAZIENZA);
      await attendi(500);
      f = await fatti();
      pretendi(!f.installate, "annullato, l'aggiornamento si è installato lo stesso");
      pretendi(f.chiuse.length >= 2, "il pacchetto annullato resta in memoria");
      // un guasto del canale, e la rete che non c'è
      for (const [errore, dice] of [["Could not fetch a valid release JSON from the remote", /non risponde: riprova/], ["error sending request for url", /serve la rete/]]) {
        await e.js(`Object.assign(window.__finto.rete, { errore: ${JSON.stringify(errore)} })`);
        await g.clicca(".menu-voci button[data-voce='aggiorna']");
        await attendi(600);
        pretendi(dice.test(await g.avviso()), `«${errore}»: il menu dice «${await g.avviso()}»`);
      }
    },
  },

  /** Un'immagine che la prima volta non arriva si richiede (src/lib/riprova.ts): ne bastava una persa, su decine, perché l'apertura
   *  o la scena di un finale si saltassero intere, senza dirlo (su GitHub, 1° gennaio 2027). */
  perse: {
    che: "se le immagini dell'apertura e di un finale la prima volta non arrivano, si richiedono, e le scene partono lo stesso",
    inciampa: /^\/(intro|finali|viste)\/.*\.(webp|bin|json)$/,
    tollera: /503|Failed to load resource/,
    // l'apertura da sola, senza i loghi: con le animazioni spente si chiudono da sé, e un Esc per loro salterebbe lei
    dove: (sito) => `${sito}/?intro`,
    async gioca({ e, sito, server }) {
      const caduta = () => e.avvisi.find((x) => /\[intro\] si salta/.test(x));
      const fine = Date.now() + 80000 * PAZIENZA;
      while (!caduta() && !(await e.js("!!document.querySelector('.intro.in-corso')")) && Date.now() < fine) await attendi(100);
      pretendi(!caduta(), `con le immagini perse una volta, l'apertura si salta da sola: ${caduta()}`);
      pretendi(await e.js("!!document.querySelector('.intro.in-corso')"), "l'apertura non parte");
      const perseQui = server.persi.size;
      const indirizzo = `${sito}/?finale=vivi&apertura=stiva&chiusa=carta-stelle&scritte`;
      await e.manda("Page.navigate", { url: indirizzo });
      await e.finche(`location.href === ${JSON.stringify(indirizzo)} && !!document.querySelector(".finale.in-corso")`, "la scena di «vivi»", 40000 * PAZIENZA);
      pretendi(perseQui > 10 && server.persi.size > perseQui, `la prova non ha fatto cadere niente (${perseQui}, ${server.persi.size})`);
      return `${server.persi.size} richieste cadute e rifatte`;
    },
  },

  /** Le scene dei finali partono, con le loro immagini: ne basta una che manca, e la scena si ritira in silenzio. */
  scene: {
    che: "le scene dei sei finali caricano tutte le loro immagini e partono",
    dove: (sito) => `${sito}/?finale=vivi`,
    async gioca({ e, sito }) {
      // «Due lettere» cambia immagini con il posto dove William si siede, la taglierina, la fuga
      const quali = [["vivi", ""], ["prima-nota", ""], ["mani-vuote", ""], ["stiva-piena", ""], ["doppio-fondo", ""],
        ["due-lettere", "L2,L3,L6,L12,L13"], ["due-lettere", "L3,L6"], ["due-lettere", "L2,L5,L7"], ["due-lettere", "L7,L13"]];
      for (const [finale, varianti] of quali) {
        const indirizzo = `${sito}/?finale=${finale}&apertura=stiva&chiusa=carta-stelle&scritte&varianti=${varianti}`;
        await e.manda("Page.navigate", { url: indirizzo });
        await e.finche(`location.href === ${JSON.stringify(indirizzo)} && !!document.querySelector(".finale.in-corso")`, `la scena di «${finale}» ${varianti}`, 40000 * PAZIENZA);
      }
      return `${quali.length} scene`;
    },
  },
};

// ------------------------------------------------------------------ il giro

async function una(nome, ponte) {
  const prova = PROVE[nome];
  const [W, H] = prova.misura ?? [1280, 720];
  const t0 = Date.now();
  const server = ALTRA ? { indirizzo: ALTRA.replace(/\/$/, ""), mancanti: new Set(), persi: new Set(), chiudi() {} } : await servi(prova.inciampa);
  const sito = server.indirizzo;
  let e = null;
  try {
    e = await apri(W, H, prova.dove ? prova.dove(sito) : `${sito}/`, { prima: prova.prima, sempre: prova.sempre });
    const detto = await prova.gioca({ e, g: new Giocatore(e), sito, ponte, server });
    e.errori.splice(0, Infinity, ...e.errori.filter((x) => !prova.tollera?.test(x)));
    pretendi(!e.errori.length, "la pagina ha dato errori");
    pretendi(!server.mancanti.size, `file che la pagina ha chiesto e che non ci sono: ${[...server.mancanti].slice(0, 5).join(", ")}`);
    if (storte.length) throw new Error(storte.splice(0).join("\n     "));
    console.log(`[OK] ${nome}: ${prova.che} (${detto ? `${detto}; ` : ""}${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    return true;
  } catch (x) {
    console.log(`[NO] ${nome}: ${prova.che}\n     ${x.message}${e?.errori.length ? `\n     errori della pagina: ${e.errori.slice(0, 3).join(" | ").slice(0, 600)}` : ""}${e?.avvisi.length ? `\n     avvisi della pagina: ${e.avvisi.slice(0, 4).join(" | ").slice(0, 600)}` : ""}`);
    if (FOTO && e) {
      mkdirSync(FOTO, { recursive: true });
      await e.foto(path.join(FOTO, `${nome}.jpg`)).catch(() => {});
      console.log(`     fotografia: ${path.join(FOTO, `${nome}.jpg`)}`);
    }
    return false;
  } finally {
    await e?.chiudi();
    server.chiudi();
  }
}

const scelte = argomenti.length ? argomenti : Object.keys(PROVE);
const ignote = scelte.filter((n) => !PROVE[n]);
if (ignote.length) {
  console.log(`prove che non conosco: ${ignote.join(", ")}. Ci sono: ${Object.keys(PROVE).join(", ")}`);
  process.exit(2);
}
if (!ALTRA && !process.env.RELITTO_DIST) {
  const vecchia = existsSync(DIST) ? await costruitaDopo() : "app/dist non c'è";
  if (vecchia) {
    console.log(`${vecchia}: prima «npm --prefix app run build»`);
    process.exit(2);
  }
}
const ponte = new Ponte();
await ponte.chiama("rel_compila", STORIA);
let caduta = false;
// tre alla volta: ognuna ha il suo browser, e a sei il computer rallenta i pulsanti che dovrebbero rispondere
const fila = [...scelte];
await Promise.all(
  Array.from({ length: Math.min(Number(process.env.RELITTO_INSIEME) || 3, fila.length) }, async () => {
    while (fila.length) if (!(await una(fila.shift(), ponte))) caduta = true;
  }),
);
ponte.chiudi();
process.exit(caduta ? 1 : 0);

export { salvataggio };
