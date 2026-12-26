// pagina.mjs — la pagina vera, giocata (revisione 44, PRO-1).
//
//   npm --prefix app run build
//   node collaudo/pagina.mjs                     tutte le prove, tre alla volta
//   node collaudo/pagina.mjs salvataggi          una, o più d'una
//   node collaudo/pagina.mjs --foto <cartella>   con una fotografia dove una prova cade
//   node collaudo/pagina.mjs --pagina http://localhost:5274    la pagina dello sviluppo, invece di app/dist
//   node collaudo/pagina.mjs gesti --avanti      una prova sola, senza fermarsi alla prima cosa che non torna
//
// Le altre prove controllano il motore, la storia e i pezzi della pagina presi uno per uno: che la pagina si apra, che il
// motore parta, che i pulsanti rispondano, che una partita salvata si ritrovi, non lo guardava nessuna. Messi ventinove
// guasti in una copia, uno per volta, se ne vedevano due. Qui si apre la pagina costruita, quella che entra nel programma,
// in un browser senza finestra (browser.mjs), e la si gioca con il mouse e con i tasti come chi gioca. Fuori resta quello
// che fa il processo Tauri: il suono, i file, la finestra (strumenti/prova_eseguibile.py, a mano, prima di una consegna).
//
// Una prova cade anche se la pagina lancia un'eccezione che nessuno raccoglie.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { apri, attendi } from "./browser.mjs";
import { Ponte, RADICE, STORIA } from "./ponte.mjs";

const argomenti = process.argv.slice(2);
const opzione = (nome) => (argomenti.includes(nome) ? argomenti.splice(argomenti.indexOf(nome), 2)[1] : null);
const FOTO = opzione("--foto");
const ALTRA = opzione("--pagina");
/** --avanti: una cosa che non torna si scrive, e la prova continua (per vedere tutto quello che una pagina guasta sbaglia). */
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
function servi() {
  const mancanti = new Set();
  return new Promise((si) => {
    const s = createServer(async (q, r) => {
      const nome = decodeURIComponent(new URL(q.url, "http://x").pathname);
      const chiesto = path.join(DIST, nome);
      const f = chiesto.endsWith(path.sep) ? path.join(chiesto, "index.html") : chiesto;
      if (!f.startsWith(DIST)) return void r.writeHead(403).end();
      const dati = await readFile(f).catch(() => null);
      if (dati) return void r.writeHead(200, { "content-type": TIPI[path.extname(f)] ?? "application/octet-stream" }).end(dati);
      if (nome !== "/favicon.ico") mancanti.add(nome);
      r.writeHead(404).end();
    });
    s.listen(0, "127.0.0.1", () => si({ indirizzo: `http://127.0.0.1:${s.address().port}`, mancanti, chiudi: () => s.close() }));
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
    await e.finche(centro(".menu-voci button[data-voce='nuova']"), "il menu principale", 5000 * PAZIENZA);
    // l'elenco dei salvataggi arriva un attimo dopo, e con lui «Continua» e «Carica»
    await attendi(250);
  }
  voci() {
    return this.e.js("[...document.querySelectorAll('.menu-voci button')].map((b) => b.dataset.voce)");
  }
  /** La plancia (o la stanza da cui si riprende) è a schermo, e i pulsanti rispondono. */
  async nelGioco() {
    await this.e.finche("!!document.querySelector('.gioco .ramo .baccello:not(.misura), .gioco .dialogo .semi button')", "il gioco", 60000 * PAZIENZA);
    await attendi(400);
  }
  /** Una partita nuova: i loghi e l'intro si saltano con Esc, uno per ciascuno. */
  async partitaNuova() {
    const { e } = this;
    await this.clicca(".menu-voci button[data-voce='nuova']");
    await e.finche("!!document.querySelector(\"[aria-label='Loghi di apertura']\")", "i loghi", 20000 * PAZIENZA);
    await e.tasto("Escape");
    await e.finche("(() => { const i = document.querySelector('.intro.in-corso'); return i && i.style.visibility !== 'hidden'; })()", "l'intro", 60000 * PAZIENZA);
    await attendi(400);
    await e.tasto("Escape");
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
 *  funzione), fatto dal motore in Python: la pagina lo carica come il file di chi gioca. */
async function salvataggio(ponte, percorso, fino) {
  const dati = await ponte.chiama("rel_percorso", path.join(RADICE, "collaudo", percorso));
  const quanti = typeof fino === "number" ? fino : typeof fino === "function" ? fino(dati.comandi) : dati.comandi.indexOf(fino) + 1;
  pretendi(quanti > 0, `${percorso}: il comando «${fino}» non c'è`);
  await ponte.chiama("rel_avvia", 1);
  for (const c of dati.comandi.slice(0, quanti)) await ponte.chiama("rel_comando", c);
  return JSON.stringify(await ponte.chiama("rel_salva", "collaudo", new Date().toISOString()));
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
      await g.clicca(".menu-voci button[data-voce='continua']");
      await g.nelGioco();
      pretendi(/posto 2|ultima stanza/i.test(await g.avviso()), `«Continua» dice «${await g.avviso()}»`);
      const dopo = await g.stato();
      pretendi(dopo.impronta === prima.impronta && dopo.partita.comandi.length === 2, "«Continua» non riporta la partita di prima");
      return `${dopo.riassunto.nome_stanza}, turno ${dopo.riassunto.turno}`;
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
  const server = ALTRA ? { indirizzo: ALTRA.replace(/\/$/, ""), mancanti: new Set(), chiudi() {} } : await servi();
  const sito = server.indirizzo;
  let e = null;
  try {
    e = await apri(W, H, prova.dove ? prova.dove(sito) : `${sito}/`, { prima: prova.prima ?? "" });
    const detto = await prova.gioca({ e, g: new Giocatore(e), sito, ponte });
    pretendi(!e.errori.length, "la pagina ha dato errori");
    pretendi(!server.mancanti.size, `file che la pagina ha chiesto e che non ci sono: ${[...server.mancanti].slice(0, 5).join(", ")}`);
    if (storte.length) throw new Error(storte.splice(0).join("\n     "));
    console.log(`[OK] ${nome}: ${prova.che} (${detto ? `${detto}; ` : ""}${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    return true;
  } catch (x) {
    console.log(`[NO] ${nome}: ${prova.che}\n     ${x.message}${e?.errori.length ? `\n     errori della pagina: ${e.errori.slice(0, 3).join(" | ").slice(0, 600)}` : ""}`);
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
