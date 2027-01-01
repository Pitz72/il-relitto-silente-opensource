// tauri-finto.mjs — un processo Tauri per finta, per la pagina costruita (pagina.mjs): la pagina crede di stare nel
// programma, e fa quello che nel browser non farebbe: chiede a un disco che può essere pieno o muto, alla finestra se è a
// tutto schermo, alla rete se c'è una versione nuova. Niente suona, niente si scrive, niente si scarica davvero.
//
// Si comanda e si legge da window.__finto:
//   disco     null, "pieno" (non scrive) o "muto" (non risponde)
//   rete      { attesa, versione, note, errore, pezzi, ogni }: che cosa risponde il canale degli aggiornamenti, dopo quanti
//             millisecondi (null: quando lo dice risponde()), e in quanti pezzi, uno ogni quanto, arriva il pacchetto
//   schermo   a tutto schermo, sì o no
//   suono     { racconto, parlato }: se William parla, e se parla qualcuno; e comandi, quelli che la pagina ha mandato al motore audio
//   fatti     quante volte: cercate, scaricate, finite, installate, uscite, distrutta; e chiuse, le risorse lasciate
//   chiudi()  la X della finestra
// I salvataggi stanno nella memoria del browser, con le stesse chiavi dello sviluppo.

/** Lo script da mettere nella pagina prima che parta. `disco` e `rete`: come comincia. */
export const tauriFinto = ({ disco = null, rete = {} } = {}) => `
(() => {
  const POSTI = ["1", "2", "3", "4", "5", "6", "automatico", "prima", "prima2"];
  const K = (p) => "relitto.salvataggio." + p;
  const dopo = (ms) => new Promise((r) => setTimeout(r, ms));
  let id = 1;
  const richiami = new Map(), ascolti = new Map();
  const f = (window.__finto = {
    disco: ${JSON.stringify(disco)},
    rete: { attesa: 0, versione: null, note: "", errore: null, pezzi: 20, ogni: 50, ...${JSON.stringify(rete)} },
    schermo: true,
    suono: { racconto: false, parlato: false, comandi: [] },
    fatti: { cercate: 0, scaricate: 0, finite: 0, installate: 0, uscite: 0, distrutta: 0, chiuse: [] },
    ignoti: [],
    risponde() {},
    chiudi() { for (const [evento, h] of ascolti) if (evento === "tauri://close-requested") richiami.get(h)?.({ event: evento, id: 0, payload: null }); },
  });
  const legge = async () => { if (f.disco === "muto") await new Promise(() => {}); };
  const scrive = async () => { await legge(); if (f.disco === "pieno") throw "spazio insufficiente sul disco"; };
  const comandi = {
    info_sistema: () => ({ sistema: "windows", architettura: "x86_64", versione_app: "0", webview: "finta", grafica_compatibile: false, prova: null }),
    tempo_avvio: () => 1,
    audio_mondo_avvia: () => ({ avvio_ms: 1 }),
    audio_mondo_stato: () => ({ racconto: f.suono.racconto, parlato: f.suono.parlato, livello_db: -60 }),
    audio_mondo: (a) => { f.suono.comandi.push(a.comando); return null; },
    finale_voci: () => false,
    salvataggi_cartella: () => "una cartella finta",
    salvataggi_elenco: async () => {
      await legge();
      return POSTI.map((posto) => {
        const t = localStorage.getItem(K(posto));
        if (t === null) return { posto, presente: false, riassunto: null, creato: null, gioco: null, leggibile: true };
        const v = JSON.parse(t);
        return { posto, presente: true, riassunto: v.riassunto ?? null, creato: v.creato ?? null, gioco: v.gioco ?? null, leggibile: true };
      });
    },
    salvataggio_scrivi: async (a) => { await scrive(); localStorage.setItem(K(a.posto), a.testo); return null; },
    salvataggio_leggi: async (a) => { await legge(); const t = localStorage.getItem(K(a.posto)); if (t === null) throw "il posto è vuoto"; return t; },
    salvataggio_tieni: () => null,
    registro_finali_leggi: () => localStorage.getItem("relitto.registro-dei-finali") ?? "[]",
    registro_finali_scrivi: async (a) => { await scrive(); localStorage.setItem("relitto.registro-dei-finali", a.testo); return null; },
    finestra_ricorda: () => null,
    chiusura_sentita: () => null,
    esci: () => { f.fatti.uscite += 1; return null; },
    "plugin:window|is_fullscreen": () => f.schermo,
    "plugin:window|set_fullscreen": (a) => { f.schermo = a.value; return null; },
    "plugin:window|destroy": () => { f.fatti.distrutta += 1; return null; },
    "plugin:event|listen": (a) => { ascolti.set(a.event, a.handler); return id++; },
    "plugin:event|unlisten": () => null,
    "plugin:resources|close": (a) => { f.fatti.chiuse.push(a.rid); return null; },
    "plugin:updater|check": async () => {
      f.fatti.cercate += 1;
      await (f.rete.attesa === null ? new Promise((r) => (f.risponde = r)) : dopo(f.rete.attesa));
      const r = f.rete;
      if (r.errore) throw r.errore;
      return r.versione ? { rid: id++, currentVersion: "0", version: r.versione, date: null, body: r.note, rawJson: {} } : null;
    },
    "plugin:updater|download": async (a) => {
      f.fatti.scaricate += 1;
      const canale = richiami.get(a.onEvent.id ?? Number(String(a.onEvent).split(":")[1]));
      let n = 0;
      const dice = (message) => canale?.({ index: n++, message });
      const r = { ...f.rete }, peso = 60 * 1024 * 1024;
      dice({ event: "Started", data: { contentLength: peso } });
      for (let k = 0; k < r.pezzi; k++) {
        await dopo(r.ogni);
        dice({ event: "Progress", data: { chunkLength: peso / r.pezzi } });
      }
      dice({ event: "Finished" });
      f.fatti.finite += 1;
      return id++;
    },
    "plugin:updater|install": () => { f.fatti.installate += 1; return null; },
    "plugin:process|restart": () => null,
  };
  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main", windowLabel: "main" } },
    transformCallback: (c) => { richiami.set(++id, c); return id; },
    unregisterCallback: (n) => richiami.delete(n),
    convertFileSrc: (x) => x,
    invoke: async (nome, a = {}) => {
      if (comandi[nome]) return comandi[nome](a);
      f.ignoti.push(nome);
      return null;
    },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
})();`;
