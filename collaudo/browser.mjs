// browser.mjs — un browser senza finestra, guidato con il protocollo di DevTools, per
// provare la pagina vera (pagina.mjs): apre un indirizzo, muove il mouse, preme tasti,
// legge lo schermo, fotografa. I clic sono quelli di chi gioca: il browser li riceve
// come dal mouse, con il numero del clic (il secondo di un doppio clic ha detail 2), e
// vanno a chi sta sopra in quel punto. Niente dipendenze: Node 22 ha già WebSocket.
//
// È Edge, il motore che il gioco usa su Windows (WebView2); se non c'è, Chrome o
// Chromium. RELITTO_EDGE dice quale usare. RELITTO_SENZA_SCHEDA=1 fa disegnare tutto al
// processore, e RELITTO_RIDOTTO=1 chiede meno movimento, come il Windows delle macchine di
// GitHub: le due insieme rifanno qui quello che succede là. RELITTO_LENTO=6 rallenta di sei
// volte il processore della pagina, per le prove che hanno un tempo dentro.

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const attendi = (ms) => new Promise((r) => setTimeout(r, ms));

const CANDIDATI = [
  process.env.RELITTO_EDGE,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/microsoft-edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

const TASTI = { Escape: 27, Enter: 13, " ": 32, Tab: 9, Home: 36, End: 35, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, F2: 113, F5: 116, F9: 120, F11: 122 };

export async function apri(W, H, url, { prima = "", sempre = "" } = {}) {
  const eseguibile = CANDIDATI.find((f) => existsSync(f));
  if (!eseguibile) throw new Error("nessun browser: serve Edge o Chrome (RELITTO_EDGE ne indica uno)");
  const profilo = mkdtempSync(path.join(os.tmpdir(), "relitto-pagina-"));
  const senzaScheda = process.env.RELITTO_SENZA_SCHEDA ? ["--disable-gpu", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [];
  const figlio = spawn(
    eseguibile,
    ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profilo}`, "--hide-scrollbars", "--force-device-scale-factor=1", `--window-size=${W},${H}`, "--mute-audio", "--no-first-run", "--no-default-browser-check", ...senzaScheda, "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  // la porta la sceglie il browser, e la scrive lui: due prove insieme non se la contendono
  const porta = await new Promise((si, no) => {
    let detto = "";
    const troppo = setTimeout(() => no(new Error(`il browser non parte:\n${detto.slice(-800)}`)), 40000);
    figlio.stderr.on("data", (d) => {
      detto += d;
      const m = /DevTools listening on ws:\/\/[^:]+:(\d+)\//.exec(detto);
      if (m) {
        clearTimeout(troppo);
        si(Number(m[1]));
      }
    });
    figlio.on("exit", (c) => no(new Error(`il browser si è chiuso (${c}):\n${detto.slice(-800)}`)));
  });
  let pagina;
  for (let i = 0; i < 80 && !pagina; i++) {
    try {
      pagina = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((x) => x.type === "page");
    } catch {}
    if (!pagina) await attendi(150);
  }
  if (!pagina) throw new Error("il browser non ha aperto nessuna pagina");
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));

  let id = 0;
  const attese = new Map();
  /** le eccezioni che nessuno ha raccolto, e i messaggi d'errore della console; e gli avvisi, per capire una prova caduta */
  const errori = [], avvisi = [];
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && attese.has(m.id)) {
      attese.get(m.id)(m);
      attese.delete(m.id);
    } else if (m.method === "Runtime.exceptionThrown") {
      const d = m.params.exceptionDetails;
      errori.push(d.exception?.description ?? d.text);
    } else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
      errori.push(`console: ${m.params.args.map((a) => a.value ?? a.description ?? "").join(" ")}`);
    } else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "warning") {
      avvisi.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
    }
  });
  const manda = (method, params = {}) =>
    new Promise((r) => {
      attese.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const misura = (w, h) => manda("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });

  await manda("Runtime.enable");
  await manda("Page.enable");
  await misura(W, H);
  if (process.env.RELITTO_LENTO) await manda("Emulation.setCPUThrottlingRate", { rate: Number(process.env.RELITTO_LENTO) });
  if (process.env.RELITTO_RIDOTTO) await manda("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  // quello che la pagina deve trovare già pronto (le opzioni, un salvataggio), una volta sola: ricaricandola, resta
  // com'era diventato
  if (prima) await manda("Page.addScriptToEvaluateOnNewDocument", { source: `if (!sessionStorage.__pronto) { sessionStorage.__pronto = "1"; ${prima} }` });
  // e quello che deve trovare ogni volta che si apre (il processo finto)
  if (sempre) await manda("Page.addScriptToEvaluateOnNewDocument", { source: sempre });
  await manda("Page.navigate", { url });

  const js = async (espressione) => {
    const r = await manda("Runtime.evaluate", { expression: espressione, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? "errore nella pagina");
    return r.result?.result?.value;
  };
  /** Aspetta che l'espressione dia qualcosa, e lo restituisce; se non arriva, dice che cosa aspettava. */
  const finche = async (espressione, che, ms = 15000) => {
    const fine = Date.now() + ms;
    for (;;) {
      const v = await js(espressione).catch(() => null);
      if (v) return v;
      if (Date.now() > fine) throw new Error(`tempo scaduto: ${che}`);
      await attendi(60);
    }
  };

  const mouse = (type, x, y, altro = {}) => manda("Input.dispatchMouseEvent", { type, x, y, ...altro });
  const muovi = (x, y) => mouse("mouseMoved", x, y);
  /** Un clic; con `volte` 2, un doppio clic: fra l'uno e l'altro passano `fra` millisecondi. */
  const clic = async (x, y, { volte = 1, fra = 120 } = {}) => {
    await muovi(x, y);
    for (let n = 1; n <= volte; n++) {
      if (n > 1) await attendi(fra);
      await mouse("mousePressed", x, y, { button: "left", clickCount: n });
      await mouse("mouseReleased", x, y, { button: "left", clickCount: n });
    }
  };
  const rotella = (x, y, dy) => mouse("mouseWheel", x, y, { deltaX: 0, deltaY: dy });
  /** Un tasto, come dalla tastiera; con `ripetizioni`, tenuto premuto. */
  const tasto = async (key, { ripetizioni = 0 } = {}) => {
    const windowsVirtualKeyCode = TASTI[key] ?? key.toUpperCase().charCodeAt(0);
    const testo = key.length === 1 ? { text: key } : key === "Enter" ? { text: "\r" } : {};
    for (let i = 0; i <= ripetizioni; i++) {
      await manda("Input.dispatchKeyEvent", { type: "keyDown", key, windowsVirtualKeyCode, autoRepeat: i > 0, ...testo });
      if (ripetizioni) await attendi(40);
    }
    await manda("Input.dispatchKeyEvent", { type: "keyUp", key, windowsVirtualKeyCode });
  };
  const foto = async (file) => {
    const r = await manda("Page.captureScreenshot", { format: "jpeg", quality: 85 });
    writeFileSync(file, Buffer.from(r.result.data, "base64"));
  };
  const chiudi = async () => {
    await Promise.race([manda("Browser.close").catch(() => {}), attendi(3000)]);
    try {
      ws.close();
    } catch {}
    figlio.kill();
    // il profilo resta occupato per un attimo dopo la chiusura
    for (let i = 0; i < 10; i++) {
      await attendi(300);
      try {
        rmSync(profilo, { recursive: true, force: true });
        break;
      } catch {}
    }
  };
  return { js, finche, manda, misura, muovi, clic, rotella, tasto, foto, errori, avvisi, chiudi };
}
