// ============================================================================
//  Il programma vero, provato di nascosto (revisione 44): quello che le prove della
//  pagina (collaudo/pagina.mjs) fanno fare a un processo finto, qui lo fa quello vero.
//    npm --prefix app run tauri build -- --no-bundle --config ../strumenti/programma/collaudo.conf.json
//    node strumenti/programma/prova.mjs [--exe <percorso>] [--foto <cartella>]
//  La finestra sta nello schermo, uscendo dallo schermo intero e nascendo già in
//  finestra; con la pagina bloccata la X chiude dopo tre secondi, e l'ultima mossa si
//  scrive; con la pagina sana la X scrive e chiude; il secondo avvio porta davanti il
//  primo; William parla, tace con «basta» e ricomincia con «ridici». Un minuto.
//  Il gioco si apre su una scrivania che non si vede (Scrivania.cs), con il volume a
//  zero: non compare niente, non suona niente, e chi sta usando il computer non perde
//  il fuoco. È una copia con un identificativo suo (collaudo.conf.json): il suo profilo,
//  la sua configurazione, la cartella dei salvataggi della demo; quelli di chi gioca non
//  li tocca. La pagina si guida dalla porta di WebView2, come in strumenti/finali/eseguibile.mjs.
//  La copia prende il posto dell'eseguibile normale in target/release (Tauri gli cambia nome): dopo la
//  prova lo si rifà con «npm --prefix app run tauri build -- --no-bundle».
//  Solo Windows.
// ============================================================================
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Ponte, RADICE, STORIA } from "../../collaudo/ponte.mjs";

const QUI = path.dirname(fileURLToPath(import.meta.url));
const argomenti = process.argv.slice(2);
const opzione = (nome) => (argomenti.includes(nome) ? argomenti[argomenti.indexOf(nome) + 1] : null);
const exe = path.resolve(opzione("--exe") ?? path.join(RADICE, "app", "src-tauri", "target", "release", "il-relitto-silente-collaudo.exe"));
const FOTO = opzione("--foto");
if (!existsSync(exe)) {
  console.log("Manca la copia di collaudo: npm --prefix app run tauri build -- --no-bundle --config ../strumenti/programma/collaudo.conf.json");
  process.exit(2);
}
const lavoro = mkdtempSync(path.join(os.tmpdir(), "relitto-programma-")), sal = path.join(lavoro, "salvataggi"), PORTA = 9377;
mkdirSync(sal);
/** Quello che la copia ricorda di suo (la finestra o lo schermo intero): ogni prova comincia da pulita, e non lascia niente. */
const RICORDI = path.join(process.env.APPDATA, JSON.parse(readFileSync(path.join(QUI, "collaudo.conf.json"), "utf8")).identifier);
const dimentica = () => rmSync(RICORDI, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
dimentica();
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
/** Un comando alla scrivania nascosta. */
const desk = (che, arg, env = process.env) => { const r = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(QUI, "scrivania.ps1"), che, String(arg)], { env, encoding: "utf8" }); return (r.stdout + (r.stderr ? " " + r.stderr.slice(0, 300) : "")).trim(); };
const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** Aspetta che un processo finisca: dopo quanti secondi, o null. */
const muore = async (pid, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (!vivo(pid)) return (Date.now() - t0) / 1000; await attendi(50); } return null; };
const avviati = [];
function avvia(isolato = true, porta = PORTA, profilo = "profilo") {
  const env = { ...process.env, WEBVIEW2_USER_DATA_FOLDER: path.join(lavoro, profilo), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${porta} --mute-audio --disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling` };
  delete env.RELITTO_PROVA; delete env.RELITTO_SALVATAGGI;
  if (isolato) env.RELITTO_SALVATAGGI = sal;
  const pid = Number(desk("avvia", exe, env));
  if (!pid) throw new Error("il programma non parte");
  avviati.push(pid); return pid;
}
async function cdp(porta = PORTA) {
  let pagina;
  // (la porta si apre prima della pagina del gioco: all'inizio c'è about:blank)
  for (let i = 0; i < 300 && !pagina; i++) { await attendi(200); try { pagina = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((x) => x.type === "page" && /tauri\.localhost/.test(x.url)); } catch {} }
  if (!pagina) throw new Error("la pagina non si apre");
  const ws = new WebSocket(pagina.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r));
  let id = 0; const attese = new Map(), errori = [];
  ws.addEventListener("message", (ev) => { const m = JSON.parse(ev.data); if (m.id) { attese.get(m.id)?.(m); attese.delete(m.id); } else if (m.method === "Runtime.exceptionThrown") errori.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
  const manda = (method, params = {}) => new Promise((r) => { const n = ++id; attese.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await manda("Runtime.enable"); await manda("Page.enable");
  const js = async (e) => { const r = await manda("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? "errore"); return r.result?.result?.value; };
  const finche = async (e, che, ms = 60000) => { const f = Date.now() + ms; for (;;) { const v = await js(e).catch(() => null); if (v) return v; if (Date.now() > f) throw new Error("tempo scaduto: " + che); await attendi(100); } };
  const foto = async (nome) => { if (!FOTO) return; mkdirSync(FOTO, { recursive: true }); const r = await manda("Page.captureScreenshot", { format: "jpeg", quality: 80 }); if (r.result?.data) writeFileSync(path.join(FOTO, nome + ".jpg"), Buffer.from(r.result.data, "base64")); };
  return { manda, js, finche, foto, errori, chiudi: () => ws.close() };
}
/** La pagina del gioco, non quella vuota che c'è mentre arriva (lì la memoria del browser non si tocca). */
const PRONTA = "location.host === 'tauri.localhost' && document.readyState === 'complete'";
async function alMenu(c) {
  await c.finche("!!document.querySelector('.cartello-avvio, .dichiarazione, .menu-voci')", "la prima schermata");
  for (let i = 0; i < 80; i++) { if (await c.js("!!document.querySelector('.menu-voci button')")) break; await c.js("(document.querySelector('.dichiarazione button') ?? document.querySelector('.cartello-avvio'))?.click()"); await attendi(300); }
  await c.finche("!!document.querySelector('.menu-voci button') && !document.querySelector('.menu-caricamento')", "il motore nel menu", 120000); await attendi(600);
  await c.js("document.querySelector('.pannello .novita-foglio') && document.querySelector('.pannello button.chiudi').click()"); await attendi(300);
}
const preme = (c, sel, testo) => c.finche(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => ${testo ? `/${testo}/i.test(x.textContent.trim())` : "true"}); if (!b || b.disabled) return false; b.click(); return true; })()`, `«${testo ?? sel}»`, 20000);
/** Il posto automatico, com'è su disco. */
const automatico = () => { const f = readdirSync(sal).find((x) => /^automatico.*json$/.test(x) && !/prima/.test(x)); return f ? JSON.parse(readFileSync(path.join(sal, f), "utf8")) : null; };
const esiti = [], dice = (ok, che) => { esiti.push(ok); console.log(`[${ok ? "OK" : "NO"}] ${che}`); };
const dentro = (f) => f.finestra[0] >= f.libero[0] - 1 && f.finestra[1] >= f.libero[1] - 1 && f.finestra[2] <= f.libero[2] + 1 && f.finestra[3] <= f.libero[3] + 1;
try {
  // un salvataggio di poche mosse, fatto dal motore
  const ponte = new Ponte();
  await ponte.chiama("rel_compila", STORIA);
  const { comandi } = await ponte.chiama("rel_percorso", path.join(RADICE, "collaudo", "vivi.txt"));
  await ponte.chiama("rel_avvia", 1);
  for (const x of comandi.slice(0, 3)) await ponte.chiama("rel_comando", x);
  writeFileSync(path.join(sal, "posto-3.json"), JSON.stringify(await ponte.chiama("rel_salva", "collaudo", new Date().toISOString())));
  ponte.chiudi();
  // 1. si apre; le opzioni: muto, in una finestra
  let pid = avvia(); let c = await cdp();
  await c.finche(PRONTA, "la pagina del gioco");
  const pieno = JSON.parse(desk("finestra", pid));
  await c.js(`localStorage.setItem("relitto.opzioni", JSON.stringify({ volume: 0, schermoIntero: false, cercaAggiornamenti: false }))`);
  await c.js("location.reload()"); await attendi(1500); await alMenu(c); await attendi(1500);
  let f = JSON.parse(desk("finestra", pid));
  dice(pieno.finestra.join() === pieno.schermo.join(), `nasce a schermo intero: finestra ${pieno.finestra}, schermo ${pieno.schermo}`);
  dice(dentro(f), `uscita dallo schermo intero, la finestra sta nello spazio libero: finestra ${f.finestra}, libero ${f.libero}, schermo ${f.schermo}`);
  // 2. una partita, due mosse, poi la pagina si blocca e arriva la X
  await preme(c, ".menu-voci button[data-voce='carica']"); await preme(c, ".salvataggi .posto", "^posto 3");
  await c.finche("!!document.querySelector('.gioco .ramo .baccello:not(.misura)') && !document.querySelector('.avvio')", "la partita"); await attendi(800);
  await c.foto("gioco");
  for (let i = 0; i < 2; i++) { await preme(c, ".ramo [data-comando='aspetta']"); await attendi(700); }
  dice(automatico() === null, "due mosse nella stessa stanza non sono ancora scritte su disco");
  void c.manda("Runtime.evaluate", { expression: "while (true) {}" }); await attendi(500);
  desk("chiudi", pid); let s = await muore(pid, 12000);
  let a = automatico();
  dice(s !== null && s < 5, `con la pagina bloccata la X chiude in ${s} s`);
  dice(a?.partita.comandi.slice(-2).join() === "aspetta,aspetta", `e l'ultima mossa è nel posto automatico (${a?.partita.comandi.slice(-3).join(", ")})`);
  if (s === null) process.kill(pid);
  await attendi(1500);
  // 3. di nuovo: nasce già in finestra; «Continua», una mossa, la X
  pid = avvia(); c = await cdp(); await alMenu(c); await attendi(800);
  f = JSON.parse(desk("finestra", pid));
  dice(dentro(f), `nata in finestra, sta nello spazio libero: finestra ${f.finestra}, libero ${f.libero}`);
  await preme(c, ".menu-voci button[data-voce='continua']");
  await c.finche("!!document.querySelector('.gioco .ramo .baccello:not(.misura)') && !document.querySelector('.avvio')", "la partita ripresa"); await attendi(800);
  const n = a.partita.comandi.length;
  // le voci, con il motore audio vero (a volume zero): William descrive la stanza, «basta» lo fa tacere, «ridici» ricomincia
  const voci = () => c.js("document.querySelector('.comandi-app [data-voci]')?.dataset.voci ?? null"), sentite = [await voci()];
  await preme(c, ".ramo [data-comando='guarda']");
  for (let i = 0; i < 2; i++) {
    await c.finche("document.querySelector('.comandi-app [data-voci]')?.dataset.voci === 'basta'", "William che descrive la stanza", 8000); await attendi(1500); sentite.push(await voci());
    await preme(c, ".comandi-app [data-voci]"); await attendi(1500); sentite.push(await voci());
    if (!i) await preme(c, ".comandi-app [data-voci]");
  }
  dice(sentite.join() === ",basta,ridici,basta,ridici", `le voci: «basta» fa tacere William, «ridici» lo fa ricominciare (${sentite.map((x) => x ?? "niente").join(", ")})`);
  await preme(c, ".ramo [data-comando='aspetta']"); await attendi(600);
  desk("chiudi", pid); s = await muore(pid, 8000); a = automatico();
  dice(s !== null && s < 3 && a.partita.comandi.length === n + 2, `con la pagina sana la X scrive la mossa e chiude in ${s} s`);
  dice(!c.errori.length, `nessun errore nella pagina ${c.errori.slice(0, 2).join(" | ").slice(0, 300)}`);
  await attendi(1500);
  // 4. il secondo avvio (senza cartella di prova: la copia ha un identificativo suo, e una cartella sua)
  pid = avvia(false, 9378, "profilo2"); c = await cdp(9378); await c.finche(PRONTA, "la pagina del gioco");
  await c.js(`localStorage.setItem("relitto.opzioni", JSON.stringify({ volume: 0, schermoIntero: false, cercaAggiornamenti: false }))`); await c.js("location.reload()"); await attendi(2500);
  desk("icona", pid); await attendi(500);
  const secondo = avvia(false, 9379, "profilo2"); s = await muore(secondo, 9000); await attendi(500);
  f = JSON.parse(desk("finestra", pid));
  dice(s !== null && vivo(pid) && !f.icona && f.visibile, `il secondo avvio finisce in ${s} s, il primo resta, e la sua finestra torna davanti (era a icona)`);
  desk("chiudi", pid); await muore(pid, 8000);
} catch (e) { dice(false, "la prova si è fermata: " + (e.stack ?? e)); }
for (const p of avviati) if (vivo(p)) process.kill(p);
await attendi(1200);
rmSync(lavoro, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
dimentica();
console.log(`${esiti.filter(Boolean).length} su ${esiti.length}.`);
process.exit(esiti.every(Boolean) ? 0 : 1);
