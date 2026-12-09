// ============================================================================
//  I sei finali nell'eseguibile vero, dall'ultima mossa al ritorno (documento 43,
//  §28): carica un salvataggio a una mossa dal finale, clicca quella mossa come
//  chi gioca, guarda la scena fino in fondo (le frasi che passano, i fotogrammi,
//  il livello del suono, gli errori della pagina, qualche foto), aspetta i titoli
//  di coda sul cielo, li salta (o li lascia finire) e controlla dove si torna e
//  che cosa c'è nel registro dei finali, sul disco e nella pagina del menu.
//    node strumenti/finali/eseguibile.mjs <exe> <cartella di lavoro> <salvataggi di partenza>
//         [--musica <cartella>] [--registro <file>] [--posti 4,1,2,5,6,3] [--titoli-interi 6]
//         [--porta 9361] [--volume 0.02]
//  I salvataggi di partenza sono i sei posti della prova guidata
//  (`consegne/Prova guidata 2026-12-08/salvataggi`): 1 «La prima nota», 2 «Vivi»,
//  3 «Due lettere», 4 «Mani vuote», 5 «La stiva piena», 6 «Doppio fondo»; l'ultima
//  mossa è «dentro», per il posto 3 «aspetta». «Due lettere» va per ultimo: dopo i
//  titoli si resta nella partita, e gli altri posti partono da un menu pulito.
//  --musica: la cartella con le voci provvisorie dei finali (`audio/musica-ia`), per
//  sentire William; senza, il gioco è come installato, e le frasi si leggono.
//  --registro: si parte con un registro dei finali già scritto (chi rigioca un
//  finale che ha già trovato: la prima data resta).
//  --titoli-interi: i posti in cui i titoli di coda si lasciano scorrere fino in fondo.
//  Il rapporto è `rapporto.json` nella cartella di lavoro, le foto in `foto/`;
//  `tratti.mjs` mette i fotogrammi lunghi accanto alle inquadrature.
//  Il gioco si apre a schermo intero e gioca da solo, tre minuti a finale: prima
//  si avvisa l'autore. Mentre va, niente Blender e niente Edge senza finestra, che
//  sporcano le misure dei fotogrammi.
// ============================================================================
import { spawn, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [exe, lavoro, partenza, ...resto] = process.argv.slice(2);
const opz = (n, senza = null) => (resto.includes(`--${n}`) ? resto[resto.indexOf(`--${n}`) + 1] : senza);
const musica = opz("musica");
const posti = opz("posti", "4,1,2,5,6,3").split(",").map(Number);
/** il finale di ogni posto della prova guidata */
const FINALE_DEL_POSTO = { 1: "prima-nota", 2: "vivi", 3: "due-lettere", 4: "mani-vuote", 5: "stiva-piena", 6: "doppio-fondo" };
const titoliInteri = new Set(opz("titoli-interi", "").split(",").filter(Boolean).map(Number));
const PORTA = Number(opz("porta", "9361"));
const VOLUME = Number(opz("volume", "0.02"));
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
const ora = () => new Date().toISOString().slice(11, 19);

// ---- la cartella di lavoro: salvataggi in copia (senza il registro dei finali), profilo nuovo, foto
rmSync(lavoro, { recursive: true, force: true });
mkdirSync(join(lavoro, "salvataggi"), { recursive: true });
mkdirSync(join(lavoro, "profilo"), { recursive: true });
mkdirSync(join(lavoro, "foto"), { recursive: true });
for (const n of [1, 2, 3, 4, 5, 6]) cpSync(join(partenza, `posto-${n}.json`), join(lavoro, "salvataggi", `posto-${n}.json`));
// --registro <file>: si parte con un registro dei finali già scritto (chi rigioca un finale che ha già trovato)
const registroPrima = opz("registro");
if (registroPrima) cpSync(registroPrima, join(lavoro, "salvataggi", "registro-dei-finali.json"));

const ambiente = { ...process.env, RELITTO_SALVATAGGI: join(lavoro, "salvataggi"), WEBVIEW2_USER_DATA_FOLDER: join(lavoro, "profilo"), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORTA}` };
delete ambiente.RELITTO_PROVA;
delete ambiente.RELITTO_MUSICA;
if (musica) ambiente.RELITTO_MUSICA = musica;
const figlio = spawn(exe, [], { env: ambiente, stdio: "ignore" });
let chiuso = false;
figlio.on("exit", () => (chiuso = true));

const rapporto = { exe, musica: musica ?? "(quella accanto all'eseguibile)", volume: VOLUME, inizio: new Date().toISOString(), finali: [], errori: [], avvisi: [] };
const scrivi = () => writeFileSync(join(lavoro, "rapporto.json"), JSON.stringify(rapporto, null, 1));
const fine = (codice) => {
  rapporto.fine = new Date().toISOString();
  scrivi();
  try {
    if (!chiuso) execFileSync("taskkill", ["/PID", String(figlio.pid), "/T", "/F"], { stdio: "ignore" });
  } catch {}
  console.log(JSON.stringify({ ok: codice === 0, finali: rapporto.finali.map((f) => ({ posto: f.posto, finale: f.finale, esito: f.esito, scena_s: f.scena_s, errore: f.errore })), errori: rapporto.errori.length }, null, 1));
  process.exit(codice);
};

let pagina;
for (let i = 0; i < 160 && !pagina; i++) {
  await attendi(250);
  try {
    pagina = (await (await fetch(`http://127.0.0.1:${PORTA}/json`)).json()).find((x) => x.type === "page");
  } catch {}
}
if (!pagina) {
  rapporto.errore = "l'eseguibile non ha aperto la pagina";
  fine(1);
}
const ws = new WebSocket(pagina.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
ws.addEventListener("close", () => (chiuso = true));
let id = 0;
const attese = new Map();
let adesso = "avvio";
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && attese.has(m.id)) {
    attese.get(m.id)(m);
    attese.delete(m.id);
    return;
  }
  // gli errori della pagina: eccezioni non prese, console.error, righe d'errore del registro
  if (m.method === "Runtime.exceptionThrown") {
    const d = m.params.exceptionDetails;
    rapporto.errori.push({ quando: ora(), dove: adesso, tipo: "eccezione", testo: (d.exception?.description ?? d.text ?? "").slice(0, 600) });
  } else if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning" || m.params.type === "assert")) {
    const testo = m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 600);
    (m.params.type === "warning" ? rapporto.avvisi : rapporto.errori).push({ quando: ora(), dove: adesso, tipo: `console.${m.params.type}`, testo });
  } else if (m.method === "Log.entryAdded" && (m.params.entry.level === "error" || m.params.entry.level === "warning")) {
    const e = m.params.entry;
    (e.level === "warning" ? rapporto.avvisi : rapporto.errori).push({ quando: ora(), dove: adesso, tipo: `registro.${e.source}`, testo: `${e.text} ${e.url ?? ""}`.slice(0, 600) });
  }
});
const manda = (method, params = {}) =>
  new Promise((r, no) => {
    if (chiuso) return no(new Error("il gioco si è chiuso"));
    const mio = ++id;
    attese.set(mio, r);
    ws.send(JSON.stringify({ id: mio, method, params }));
    setTimeout(() => attese.has(mio) && (attese.delete(mio), no(new Error(`senza risposta: ${method}`))), 15000);
  });
const valuta = async (expr) => {
  const m = await manda("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description ?? "errore nella pagina");
  return m.result?.result?.value;
};
const finche = async (expr, che, ms = 60000, passo = 150) => {
  const t0 = Date.now();
  for (;;) {
    const v = await valuta(expr);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`tempo scaduto: ${che}`);
    await attendi(passo);
  }
};
const foto = async (nome) => {
  try {
    const f = await manda("Page.captureScreenshot", { format: "jpeg", quality: 72 });
    if (f.result?.data) writeFileSync(join(lavoro, "foto", `${nome}.jpg`), Buffer.from(f.result.data, "base64"));
  } catch (e) {
    rapporto.avvisi.push({ quando: ora(), dove: adesso, tipo: "foto", testo: String(e?.message ?? e) });
  }
};
await manda("Runtime.enable");
await manda("Log.enable");
await manda("Page.enable");

const ESC = `window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`;
const VISTA = `(() => { const el = (s) => document.querySelector(s); return el(".finale") ? "finale" : el(".gioco") ? "gioco" : el(".menu-voci button") ? "menu" : el(".dichiarazione") ? "dichiarazione" : el(".cartello-avvio, [aria-label='Loghi di apertura']") ? "loghi" : ""; })()`;
async function alMenu() {
  for (let giri = 0; giri < 90; giri++) {
    const v = await valuta(VISTA);
    if (v === "menu") break;
    if (v === "loghi") await valuta(ESC);
    else if (v === "dichiarazione") await valuta(`document.querySelector(".dichiarazione button")?.click()`);
    await attendi(400);
  }
  await finche(`!!document.querySelector(".menu-voci button[data-voce='carica']")`, "«Carica» nel menu", 60000);
  await finche(`!document.querySelector(".menu-caricamento")`, "il motore pronto", 180000);
}

/** Chi guarda i fotogrammi mentre c'è la scena: per ogni scena quanti, il più lungo, quanti oltre 34, 50 e 100 ms. */
const OSSERVA = `(() => {
  if (window.__oss) return;
  const o = (window.__oss = { scene: [], corrente: null });
  let prima = performance.now();
  const giro = (t) => {
    const d = t - prima;
    prima = t;
    const f = document.querySelector(".finale");
    const corso = !!f && f.classList.contains("in-corso");
    let c = o.corrente;
    if (c && !f) { c.fine = t; o.scene.push(c); c = o.corrente = null; }
    if (f && !c) c = o.corrente = { apparsa: t, da: null, titoli: null, fotogrammi: 0, massimo: 0, oltre34: 0, oltre50: 0, oltre100: 0, lunghi: [] };
    if (c) {
      if (corso && c.da === null) c.da = t;
      if (c.da !== null && !corso && c.titoli === null && document.querySelector(".finale .titoli")) c.titoli = t;
      if (c.da !== null && c.titoli === null && t > c.da + 50) {
        c.fotogrammi += 1;
        if (d > c.massimo) c.massimo = +d.toFixed(1);
        if (d > 34) c.oltre34 += 1;
        if (d > 50) c.oltre50 += 1;
        if (d > 100) c.oltre100 += 1;
        if (d > 50 && c.lunghi.length < 40) c.lunghi.push([+((t - c.da) / 1000).toFixed(2), Math.round(d)]);
      }
    }
    requestAnimationFrame(giro);
  };
  requestAnimationFrame(giro);
})()`;
const STATO = `(() => {
  const f = document.querySelector(".finale");
  const c = window.__oss?.corrente;
  if (!f) return JSON.stringify({ finale: false, vista: ${VISTA} });
  const dette = [...f.querySelectorAll(".detta")].filter((e) => e.style.visibility === "visible" && Number(e.style.opacity) > 0.5).map((e) => e.textContent.trim());
  const suono = f.querySelector(".suono");
  return JSON.stringify({
    finale: true,
    corso: f.classList.contains("in-corso"),
    titoli: !!f.querySelector(".titoli"),
    errore: f.querySelector(".preparazione.errore")?.textContent ?? null,
    t: c && c.da !== null ? +((performance.now() - c.da) / 1000).toFixed(1) : null,
    detta: dette[0] ?? "",
    suono: suono && Number(suono.style.opacity) > 0.5 ? suono.textContent : "",
    tele: [...f.querySelectorAll("canvas")].map((k) => k.width + "x" + k.height + (getComputedStyle(k).visibility === "hidden" ? " nascosta" : "")),
  });
})()`;

try {
  // ---- al menu; le opzioni di base con il volume al minimo (non zero: a zero le voci non parlano), poi da capo
  adesso = "avvio";
  await alMenu();
  rapporto.versione = await valuta(`document.querySelector(".menu-piede span")?.textContent`);
  await valuta(`localStorage.setItem("relitto.opzioni", JSON.stringify({ volume: ${VOLUME} }))`);
  await valuta(`location.reload()`);
  await attendi(1500);
  await alMenu();
  rapporto.opzioni = await valuta(`localStorage.getItem("relitto.opzioni")`);
  rapporto.finestra = await valuta(`JSON.stringify({ l: innerWidth, a: innerHeight, dpr: devicePixelRatio, ridotto: matchMedia("(prefers-reduced-motion: reduce)").matches })`);
  console.log(`[${ora()}] al menu: ${rapporto.versione} · finestra ${rapporto.finestra}`);
  // ---- la pagina «Registro dei finali» del menu, con quello che c'è su disco
  try {
    await valuta(`document.querySelector(".menu-voci button[data-voce='registro']").click()`);
    await finche(`!!document.querySelector(".registro-finali .registro-righe")`, "la pagina del registro dei finali", 10000);
    await attendi(900);
    rapporto.pagina_registro = JSON.parse(await valuta(`JSON.stringify([...document.querySelectorAll(".registro-finali .registro-righe li")].map((li) => [...li.querySelectorAll("span")].map((x) => x.textContent.trim()).join(" | ")))`));
    await foto("registro-dei-finali");
    await valuta(`document.querySelector(".registro-finali button.chiudi").click()`);
    await finche(`!document.querySelector(".registro-finali")`, "la chiusura del registro dei finali", 8000);
    await attendi(500);
  } catch (e) {
    rapporto.avvisi.push({ quando: ora(), dove: "registro dei finali", tipo: "guida", testo: String(e?.message ?? e) });
    await valuta(ESC).catch(() => {});
    await attendi(800);
  }

  for (const posto of posti) {
    const F = { posto, mossa: posto === 3 ? "aspetta" : "dentro" };
    rapporto.finali.push(F);
    adesso = `posto ${posto}`;
    try {
      // ---- carica il posto: dal menu, o dai pulsanti di fine partita
      if ((await valuta(VISTA)) !== "menu") throw new Error(`non sono al menu (${await valuta(VISTA)})`);
      await valuta(`document.querySelector(".menu-voci button[data-voce='carica']").click()`);
      await finche(`[...document.querySelectorAll(".posti .posto")].some((b) => b.querySelector(".nome-posto")?.textContent === "posto ${posto}" && !b.disabled)`, `il posto ${posto}`, 20000);
      await attendi(300);
      await valuta(`[...document.querySelectorAll(".posti .posto")].find((b) => b.querySelector(".nome-posto")?.textContent === "posto ${posto}").click()`);
      await finche(`!!document.querySelector(".gioco .lamina")`, "il gioco dopo il caricamento", 60000);
      await attendi(2500);
      await valuta(OSSERVA);
      F.arrivo = await valuta(`(document.querySelector(".lamina")?.textContent ?? "").trim().replace(/\\s+/g, " ").slice(0, 80)`);
      // il motore trova i file della voce di William per le frasi dei finali? (no, com'è installato; sì, con la voce provvisoria)
      F.voce_di_william = await valuta(`(async () => { try { return await window.__TAURI_INTERNALS__.invoke("finale_voci", { sigle: ["R1", "R2", "R3"] }); } catch (e) { return "errore: " + e; } })()`);

      // ---- l'ultima mossa, cliccata come chi gioca
      const tMossa = Date.now();
      for (let giro = 0; giro < 6; giro++) {
        const cliccato = await valuta(`(() => {
          const vis = (el) => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && st.visibility !== "hidden" && st.display !== "none"; };
          const b = [...document.querySelectorAll('[data-comando="${F.mossa}"]')].find((el) => vis(el) && !el.disabled);
          if (!b) return JSON.stringify({ no: [...document.querySelectorAll("[data-comando]")].map((el) => el.dataset.comando) });
          b.click();
          return "si";
        })()`);
        if (cliccato !== "si") {
          F.pulsanti = cliccato;
          await attendi(1200);
          if (giro === 5) throw new Error(`il pulsante «${F.mossa}» non c'è`);
          continue;
        }
        F.mosse = (F.mosse ?? 0) + 1;
        // la scena compare? (per «aspetta» può servirne più d'una)
        const apparsa = await finche(`!!document.querySelector(".finale")`, "la scena", posto === 3 ? 5000 : 25000).catch(() => false);
        if (apparsa) break;
        if (posto !== 3) throw new Error("dopo la mossa la scena non è comparsa");
      }
      F.attesa_scena_ms = Date.now() - tMossa;

      // ---- la scena: si guarda fino ai titoli
      const frasi = [];
      const suoni = [];
      const livelli = []; // [secondo della scena, livello d'uscita del motore audio in dB (RMS su un decimo di secondo), 1 se c'è una frase in basso]
      let ultimaFoto = -100, stato, t0 = Date.now();
      F.pronta_ms = null;
      for (;;) {
        stato = JSON.parse(await valuta(STATO));
        if (!stato.finale) break;
        if (stato.errore) throw new Error(`la scena dice: ${stato.errore}`);
        if (stato.corso && F.pronta_ms === null) {
          F.pronta_ms = Date.now() - t0;
          F.tele = stato.tele;
        }
        if (stato.detta && frasi[frasi.length - 1]?.testo !== stato.detta) frasi.push({ t: stato.t, testo: stato.detta });
        if (stato.suono && suoni[suoni.length - 1]?.testo !== stato.suono) suoni.push({ t: stato.t, testo: stato.suono });
        if (stato.t !== null && !stato.titoli) {
          const liv = await valuta(`(async () => { try { const s = await window.__TAURI_INTERNALS__.invoke("audio_mondo_stato"); return s ? s.livello_db : null; } catch { return null; } })()`).catch(() => null);
          if (typeof liv === "number") livelli.push([stato.t, +liv.toFixed(1), stato.detta ? 1 : 0]);
        }
        if (stato.t !== null && !stato.titoli && stato.t - ultimaFoto >= 12) {
          ultimaFoto = stato.t;
          await foto(`posto-${posto}-t${String(Math.round(stato.t)).padStart(3, "0")}`);
        }
        if (stato.titoli) break;
        if (Date.now() - t0 > 420000) throw new Error("la scena non finisce (sette minuti)");
        await attendi(400);
      }
      F.frasi = frasi;
      F.livelli = livelli;
      if (suoni.length) F.suoni = suoni;
      const oss = JSON.parse(await valuta(`JSON.stringify(window.__oss.corrente ?? window.__oss.scene[window.__oss.scene.length - 1])`));
      F.scena_s = oss.titoli && oss.da ? +((oss.titoli - oss.da) / 1000).toFixed(1) : stato.t;
      F.fotogrammi = { quanti: oss.fotogrammi, al_secondo: F.scena_s > 0 ? +(oss.fotogrammi / F.scena_s).toFixed(1) : null, massimo_ms: oss.massimo, oltre34: oss.oltre34, oltre50: oss.oltre50, oltre100: oss.oltre100, lunghi: oss.lunghi };
      // il flusso audio, a fine scena: errori, il buco più lungo, la CPU del thread audio
      try {
        const mis = JSON.parse(await valuta(`window.__TAURI_INTERNALS__.invoke("audio_misure").then((m) => JSON.stringify(m))`));
        F.audio = { errori_flusso: mis.errori_flusso, tipi: mis.errori_tipi, buco_massimo_ms: +mis.gap_max_ms.toFixed(1), cpu_media: +mis.cpu_media.toFixed(3), cpu_massima: +mis.cpu_max.toFixed(3), blocchi: mis.blocchi };
      } catch (e) {
        F.audio = { errore: String(e?.message ?? e) };
      }
      if (!stato.finale) throw new Error("la scena è sparita prima dei titoli di coda");
      F.titoli = true;
      console.log(`[${ora()}] posto ${posto}: la scena è durata ${F.scena_s} s, ${frasi.length} frasi scritte, fotogramma più lungo ${oss.massimo} ms; ora i titoli`);

      // ---- i titoli di coda sul cielo: due foto; poi si saltano (o si lasciano finire)
      await attendi(9000);
      await foto(`posto-${posto}-titoli-a`);
      F.titoli_testo = await valuta(`(document.querySelector(".finale .titoli")?.textContent ?? "").replace(/\\s+/g, " ").slice(0, 120)`);
      const tTitoli = Date.now();
      if (titoliInteri.has(posto)) {
        await finche(`!document.querySelector(".finale")`, "la fine dei titoli", 260000, 500);
        F.titoli_s = +((Date.now() - tTitoli + 9000) / 1000).toFixed(1);
        F.titoli_come = "lasciati finire";
      } else {
        await attendi(6000);
        await foto(`posto-${posto}-titoli-b`);
        await valuta(ESC);
        await finche(`!document.querySelector(".finale")`, "l'uscita dai titoli con Esc", 15000);
        F.titoli_come = "saltati con Esc";
      }
      await attendi(1500);
      F.dopo = await valuta(VISTA);
      await foto(`posto-${posto}-dopo`);
      if (posto === 3) {
        F.pulsanti_fine = await valuta(`[...document.querySelectorAll(".gioco button")].filter((b) => b.getBoundingClientRect().width > 2).map((b) => (b.textContent ?? "").trim().replace(/\\s+/g, " ")).filter(Boolean).slice(0, 14)`);
      }
      // ---- il registro dei finali, su disco
      const reg = join(lavoro, "salvataggi", "registro-dei-finali.json");
      F.registro = existsSync(reg) ? JSON.parse(readFileSync(reg, "utf-8")).map((x) => `${x.finale}: ${x.riga ?? "—"}`) : [];
      // il finale è quello del posto; nel registro deve esserci (se c'era già resta la riga di prima, con la sua data)
      F.finale = FINALE_DEL_POSTO[posto] ?? null;
      F.nel_registro = existsSync(reg) && JSON.parse(readFileSync(reg, "utf-8")).some((x) => x.finale === F.finale);
      if (!F.nel_registro) throw new Error(`il finale «${F.finale}» non è nel registro dei finali`);
      F.esito = "ok";
    } catch (e) {
      F.errore = String(e?.message ?? e);
      F.esito = "FALLITO";
      await foto(`posto-${posto}-errore`);
      console.log(`[${ora()}] posto ${posto}: ${F.errore}`);
      // si prova a tornare al menu per il prossimo
      try {
        for (let i = 0; i < 8 && (await valuta(VISTA)) === "finale"; i++) {
          await valuta(ESC);
          await attendi(1500);
        }
      } catch {}
    }
    scrivi();
    // dal gioco (una scena fallita, o «Due lettere») non si prosegue: gli altri posti vanno da un menu pulito
    if ((await valuta(VISTA).catch(() => "")) !== "menu") break;
  }
  fine(rapporto.finali.every((f) => f.esito === "ok") && rapporto.finali.length === posti.length ? 0 : 1);
} catch (e) {
  rapporto.errore = String(e?.message ?? e);
  await foto("errore").catch(() => {});
  fine(1);
}
