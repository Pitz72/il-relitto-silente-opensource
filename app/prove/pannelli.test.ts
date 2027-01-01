// Le prove dei pannelli e di quello che sta intorno al gioco, per chi gioca con il mouse e per chi vede poco
// (revisione 37: M1–M6, M11, L4, L9, L15; il contorno del fuoco, 16 novembre 2026).
//   node --test prove/pannelli.test.ts        (da app/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { effettoSulContorno, TASTI_CHE_SPOSTANO } from "../src/stile/fuoco.ts";
import { durataAvviso } from "../src/gioco/pannelli/avviso.ts";
import { ANNULLATO, FERMO, sorveglia, TETTO_CONTROLLO, TETTO_SENZA_PEZZI, type Avanzamento } from "../src/menu/avanzamento.ts";
import { scarica, type Pacchetto } from "../src/menu/scaricamento.ts";
import { OPZIONI_DI_BASE, ripulisci } from "../src/stile/opzioni.ts";

const leggi = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
const senzaCommenti = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

test("il contorno del fuoco: lo accende un tasto che sposta il fuoco, lo spegne il mouse", () => {
  for (const key of ["Tab", "ArrowDown", "ArrowLeft", "Home", "PageDown"]) assert.equal(effettoSulContorno({ type: "keydown", key }), true, key);
  // Esc salta i loghi e l'intro, Invio e Spazio dicono «continua»: non sono un modo di spostarsi
  for (const key of ["Escape", "Enter", " ", "a", "F5", "Shift"]) assert.equal(effettoSulContorno({ type: "keydown", key }), null, key);
  assert.ok(!TASTI_CHE_SPOSTANO.has("Escape"));
  assert.equal(effettoSulContorno({ type: "pointerdown" }), false);
  assert.equal(effettoSulContorno({ type: "wheel" }), false);
  assert.equal(effettoSulContorno({ type: "pointermove", movementX: 3, movementY: 0 }), false);
  // la pagina che scorre sotto un mouse fermo non è un gesto
  assert.equal(effettoSulContorno({ type: "pointermove", movementX: 0, movementY: 0 }), null);
});

test("il contorno si disegna solo con la tastiera, e mai sulle voci del menu principale", () => {
  const base = senzaCommenti(leggi("stile/base.css"));
  // nessuna regola generale disegna il contorno senza `data-tastiera` sulla radice
  const regole = [...base.matchAll(/([^{}]+)\{[^}]*outline:\s*2px[^}]*\}/g)].map((m) => m[1].trim());
  assert.ok(regole.length > 0);
  for (const r of regole) assert.match(r, /^:root\[data-tastiera\] /, `la regola «${r}» disegna il contorno anche a chi usa il mouse`);
  assert.match(base, /\.tema :focus \{ outline: none; \}/);
  assert.match(leggi("main.tsx"), /seguiLaTastiera\(\)/);
  // il menu: il filo accanto alla voce è il suo segno; il contorno non c'è nemmeno dalla tastiera
  const menu = senzaCommenti(leggi("menu/menu.css"));
  assert.match(menu, /:root\[data-tastiera\] \.tema\[data-forma\] \.menu-voci button:focus-visible \{ outline: none; box-shadow: none; \}/);
});

test("la dichiarazione d'apertura non se ne va da sola", () => {
  const d = leggi("riconoscimenti/Dichiarazione.tsx");
  assert.doesNotMatch(d, /setTimeout\(prosegui/, "la dichiarazione ha ancora una scadenza");
  assert.match(d, /onClick=\{prosegui\}/);
});

test("un avviso resta il tempo di leggerlo", () => {
  assert.equal(durataAvviso("Salvato nel posto 3."), 3200);
  assert.equal(durataAvviso("Il caricamento non è riuscito.", true), 6000);
  // la frase della partita ricostruita: centocinquanta caratteri, almeno dieci secondi (ne restava 3,2)
  const lunga = "x".repeat(150);
  assert.ok(durataAvviso(lunga) >= 10_000, String(durataAvviso(lunga)));
  // e nel gioco non se ne va da sola: «ricostruita» e «diversa» restano finché non si chiudono
  assert.match(leggi("gioco/Gioco.tsx"), /mostraAvviso\(r\.messaggio, r\.esito === "diversa", true\)/);
  // (che il tempo conti da quando è a schermo, e non prima, lo misura collaudo/pagina.mjs, «salvataggi»)
  assert.match(leggi("gioco/pannelli/Pannelli.tsx"), /setAvviso\(\{ testo, grave, resta \}\);\s+if \(resta\) return;/);
});

test("«Carica» dentro la partita chiede conferma, dal pannello e scritto", () => {
  const g = leggi("gioco/Gioco.tsx");
  assert.match(g, /const caricaChiedendo = useCallback/);
  // il pannello e «carica 3» passano dalla conferma; il caricamento diretto resta solo all'avvio e dentro la conferma
  assert.equal([...g.matchAll(/caricaChiedendo\(/g)].length, 2);
  // tre: all'avvio, dopo la domanda, e «caricare lo stesso?» quando la partita di adesso non si è scritta
  assert.equal([...g.matchAll(/void caricaDa\(|await caricaDa\(/g)].length, 3);
});

test("la conferma: non prende S e N con Ctrl, e una domanda arrivata da sola ha il fuoco sul «no»", () => {
  const p = leggi("gioco/pannelli/Pannelli.tsx");
  assert.match(p, /if \(e\.ctrlKey \|\| e\.altKey \|\| e\.metaKey \|\| e\.repeat\) return;\s+const k = e\.key\.toLowerCase\(\);/);
  assert.match(p, /data-primo=\{domanda\.daSolo \? undefined : ""\}\s+data-risposta="si"/);
  assert.match(p, /data-primo=\{domanda\.daSolo \? "" : undefined\}\s+data-risposta="no"/);
});

test("il fuoco entra nel pannello anche quando il primo posto di «Carica» è vuoto", () => {
  const p = leggi("gioco/pannelli/Pannelli.tsx");
  // un pulsante spento non prende il fuoco: il segno del primo va sul primo posto che si può scegliere,
  // e la trappola non sceglie mai un `data-primo` spento (9 dicembre 2026: l'avviso «aria-hidden» su «Carica»)
  assert.match(p, /querySelector<HTMLElement>\("\[data-primo\]:not\(:disabled\)"\) \?\? el\.querySelector<HTMLElement>\("button:not\(:disabled\)/);
  assert.match(p, /const primoUsabile = ordinati\.findIndex\(\(p\) => !spento\(p\)\);/);
  assert.match(p, /data-primo=\{i === primoUsabile \? "" : undefined\}/);
  assert.doesNotMatch(p, /data-primo=\{i === 0 \? "" : undefined\}/);
});

test("nei pannelli il Tab si ferma anche sui cursori dei volumi", () => {
  const p = leggi("gioco/pannelli/Pannelli.tsx");
  assert.match(p, /TAPPE_DEL_TAB = "button:not\(:disabled\):not\(\[tabindex='-1'\]\), input:not\(:disabled\):not\(\[tabindex='-1'\]\), \[tabindex='0'\]"/);
  assert.match(p, /querySelectorAll<HTMLElement>\(TAPPE_DEL_TAB\)/);
});

test("lo scaricamento dell'aggiornamento: finisce, si ferma, si annulla", async () => {
  assert.ok(TETTO_CONTROLLO >= 10_000 && TETTO_SENZA_PEZZI >= 30_000);
  // arriva in fondo
  await sorveglia(new Promise<void>((r) => setTimeout(r, 30)), () => performance.now(), { annullato: false }, 1000, 5);
  // la rete cade in silenzio: nessun pezzo per più del tetto
  const fermo = performance.now();
  const segnale = { annullato: false };
  await assert.rejects(sorveglia(new Promise<void>(() => undefined), () => fermo, segnale, 40, 5), new RegExp(FERMO));
  assert.equal(segnale.annullato, true, "uno scaricamento fermo che poi finisse non deve installare niente");
  // chi gioca annulla
  const mio = { annullato: false };
  const attesa = sorveglia(new Promise<void>(() => undefined), () => performance.now(), mio, 10_000, 5);
  mio.annullato = true;
  await assert.rejects(attesa, new RegExp(ANNULLATO));
  // annullato un attimo prima che lo scaricamento finisca: non si installa
  await assert.rejects(sorveglia(Promise.resolve(), () => performance.now(), { annullato: true }, 10_000, 5), new RegExp(ANNULLATO));
  // un errore dello scaricamento passa com'è (la firma sbagliata)
  await assert.rejects(sorveglia(Promise.reject(new Error("signature mismatch")), () => performance.now(), { annullato: false }, 10_000, 5), /signature/);
  // il pannello ha «Annulla» finché scarica, e l'app scarica e installa in due tempi
  assert.match(leggi("menu/Aggiornamento.tsx"), /avanzamento\.fase !== "installa" && \([\s\S]{0,200}onClick=\{annulla\}/);
  const a = leggi("aggiornamenti.ts");
  assert.match(a, /check\(\{ timeout: TETTO_CONTROLLO \}\)/);
  assert.match(a, /const pronto = await scarica\(u, avanza, segnale\);[\s\S]{0,200}await pronto\.install\(\);/);
  assert.doesNotMatch(a, /downloadAndInstall/);
});

test("l'aggiornamento annullato e ripreso è uno scaricamento solo; lasciato, finisce e libera la memoria (revisione 44, PAG-10)", async () => {
  const fatti: string[] = [];
  /** un pacchetto da quattro pezzi, uno ogni `ms`; con `cade`, l'errore in fondo */
  const pacchetto = (nome: string, ms: number, cade?: Error): Pacchetto => ({
    version: nome.slice(0, 5),
    async download(dice) {
      fatti.push(`${nome} scarica`);
      dice({ event: "Started", data: { contentLength: 400 } });
      for (let k = 0; k < 4; k++) {
        await new Promise((r) => setTimeout(r, ms));
        dice({ event: "Progress", data: { chunkLength: 100 } });
      }
      if (cade) throw cade;
      fatti.push(`${nome} finito`);
    },
    install: async () => undefined,
    close: async () => void fatti.push(`${nome} chiuso`),
  });
  const barra: Avanzamento[] = [];
  const primo = pacchetto("9.9.9 primo", 400);
  const via = { annullato: false };
  const annullata = scarica(primo, () => undefined, via);
  setTimeout(() => (via.annullato = true), 450);
  await assert.rejects(annullata, new RegExp(ANNULLATO));
  // ci si ripensa: la stessa versione, trovata di nuovo; quella che scende è la prima, e la barra riparte da dov'era
  assert.equal(await scarica(pacchetto("9.9.9 secondo", 400), (a) => barra.push(a), { annullato: false }), primo);
  assert.ok(barra[0].fase === "scarica" && barra[0].scaricati >= 100 && barra[0].totale === 400, JSON.stringify(barra[0]));
  assert.deepEqual(fatti.splice(0), ["9.9.9 primo scarica", "9.9.9 secondo chiuso", "9.9.9 primo finito"], "quello da installare resta aperto");
  // annullato e lasciato: finisce da solo, e si chiude
  const lasciato = { annullato: false };
  const attesa = scarica(pacchetto("8.8.8", 250), () => undefined, lasciato);
  lasciato.annullato = true;
  await assert.rejects(attesa, new RegExp(ANNULLATO));
  await new Promise((r) => setTimeout(r, 900));
  assert.deepEqual(fatti.splice(0), ["8.8.8 scarica", "8.8.8 finito", "8.8.8 chiuso"]);
  // caduto: l'errore passa com'è, e il pacchetto si chiude
  await assert.rejects(scarica(pacchetto("7.7.7", 5, new Error("signature mismatch")), () => undefined, { annullato: false }), /signature/);
  assert.deepEqual(fatti.splice(0), ["7.7.7 scarica", "7.7.7 chiuso"]);
});

test("i loghi e l'intro: un clic li salta, ma non nel primo secondo; i loghi seguono volume e movimento del gioco", () => {
  const l = leggi("loghi/Loghi.tsx");
  assert.match(l, /onClick=\{\(\) => \{ if \(performance\.now\(\) - nato\.current > GUARDIA_DEL_CLIC\) chiudi\(\); \}\}/);
  assert.match(l, /if \(ridotto \?\? window\.matchMedia/);
  assert.match(l, /SuonoLoghi\.avvia\(livello\.current, sf\)/);
  assert.match(leggi("loghi/suono.ts"), /static avvia\(volume = 1, filmato\?: SuonoFilmato\): SuonoLoghi \| null \{\s+if \(volume <= 0\) return null;/);
  // il logo di Runtime Multimedia è il filmato dell'autore (25 novembre 2026), muto, con il suo suono nella partitura;
  // dove non si può suonare, il logo animato di prima
  assert.match(l, /const FILMATO = "\.\/loghi\/runtime-multimedia\.webm";/);
  assert.match(l, /<video ref=\{video\} src=\{FILMATO\} muted /);
  assert.match(l, /<LogoRuntime ref=\{runtime\} \/>/);
  for (const f of ["runtime-multimedia.webm", "runtime-multimedia.mp3"]) assert.ok(existsSync(new URL(`../public/loghi/${f}`, import.meta.url)), `manca public/loghi/${f}`);
  assert.match(leggi("Relitto.tsx"), /<Loghi [^>]*ridotto=\{ridotto\} volume=\{opzioni\.volume\}/);
  const i = leggi("intro/Intro.tsx");
  assert.match(i, /if \(revisione \|\| !pronta \|\| inAttesa\.current\) return;\s+if \(tempo\.current < GUARDIA_DEL_CLIC/);
  // il clic vale da tutta la finestra (le fasce nere di uno schermo 16:10), e lo schermo lo dice
  assert.match(i, /onClick=\{saltaColClic\}/);
  // l'invito è in tre pezzi, perché dove non ha posto su una riga va su due (documento 43, §28)
  assert.match(i, /<span>clic o Esc<\/span>\s*<span className="punto">\{" · "\}<\/span>\s*<span>salta<\/span>/);
});

test("i bersagli piccoli: «diario», «menu» e «continua ↓» sono alti almeno 36 px", () => {
  const gioco = senzaCommenti(leggi("gioco/gioco.css"));
  const alto = (css: string, selettore: string) => Number(new RegExp(`${selettore.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{[^}]*min-height: (\\d+)px`).exec(css)?.[1] ?? 0);
  assert.ok(alto(gioco, ".comandi-app button") >= 36);
  assert.ok(alto(senzaCommenti(leggi("gioco/pannelli/pannelli.css")), ".pannello .continua-opzioni") >= 36);
});

test("le opzioni lette dal disco: solo i valori del tipo giusto, i volumi fra 0 e 1", () => {
  // revisione 37, L7: un volume scritto come testo faceva rifiutare al motore audio tutto il mix
  const o = ripulisci({ volume: "0.5", volumeMusica: 0.4, volumeEffetti: 7, volumeParlato: Number.NaN, mono: "sì", carattere: "comic", movimento: "ridotto", grana: "ferma", voceWilliam: false, sconosciuta: 3 });
  assert.equal(o.volume, OPZIONI_DI_BASE.volume);
  assert.equal(o.volumeMusica, 0.4);
  assert.equal(o.volumeEffetti, 1);
  assert.equal(o.volumeParlato, OPZIONI_DI_BASE.volumeParlato);
  assert.equal(o.mono, OPZIONI_DI_BASE.mono);
  assert.equal(o.carattere, OPZIONI_DI_BASE.carattere);
  assert.equal(o.movimento, "ridotto");
  assert.equal(o.grana, "ferma");
  assert.equal(o.voceWilliam, false);
  assert.ok(!("sconosciuta" in o));
  assert.deepEqual(ripulisci(null), OPZIONI_DI_BASE);
  assert.deepEqual(ripulisci("rotto"), OPZIONI_DI_BASE);
  // quello che il gioco scrive si rilegge uguale
  assert.deepEqual(ripulisci(JSON.parse(JSON.stringify(OPZIONI_DI_BASE))), OPZIONI_DI_BASE);
});

test("le lievi della pagina: il cartello d'atto, il tasto tenuto premuto, l'intro sopra il gioco, i titoli, i testi piccoli", () => {
  // L3: la funzione che chiude il cartello è sempre la stessa, e una partita caricata non lo mostra
  const v = leggi("gioco/visore/Visore.tsx");
  assert.match(v, /const chiudi = useCallback\(\(\) => setMostra\(null\), \[\]\);/);
  assert.match(v, /if \(p\.partita !== partita\) setMostra\(null\);/);
  assert.match(leggi("gioco/Gioco.tsx"), /useCartelloAtto\(turno\?\.stato\.atto, partita\)/);
  // L11 e L13: sotto l'intro i tasti non sono del gioco; un tasto tenuto premuto vale una volta
  const t = leggi("gioco/tastiera.ts");
  assert.match(t, /if \(coperto\) return;/);
  assert.match(t, /if \(e\.repeat\) \{/);
  // (e sotto la scena del finale, documento 43)
  assert.match(leggi("Relitto.tsx"), /const giocoCoperto = introSopra \|\| scena !== null \|\| domandaDiUscita !== null;/);
  assert.match(leggi("Relitto.tsx"), /coperto=\{giocoCoperto\}/);
  // e quello che il gioco coperto non ascolta lo tiene la pagina: F11 (revisione 44, PAG-14)
  assert.match(leggi("Relitto.tsx"), /if \(schermata\.tipo === "gioco" && !giocoCoperto\) return;/);
  // L14: il motore grafico dell'intro si spegne quando l'intro se ne va
  assert.match(leggi("intro/Intro.tsx"), /motore\.current\?\.distruggi\(\);/);
  // L16: i pixel del marchio dove li mette il logo d'apertura
  assert.match(leggi("loghi/Marchi.tsx"), /<rect key=\{i\} x=\{p\.x\} y=\{p\.y\}/);
  // L19: «salta» taglia anche la sfumatura finale dei titoli
  assert.match(leggi("riconoscimenti/Titoli.tsx"), /if \(!lenta && lentaInCorso\.current\)/);
  // L1: nessun corpo in em sotto i 12 px nei turni passati, nei numeri delle risposte, nella scritta dell'apparecchio
  // (con «Testo: grande» il minimo cresce con il testo: 12 px per il fattore, che vale uno se il testo è normale)
  assert.match(senzaCommenti(leggi("gioco/lamina/lamina.css")), /\.turno\.passato \{ font-size: max\(calc\(12px \* var\(--grande, 1\)\), \.86em\)/);
  assert.match(leggi("gioco/dialogo/dialogo.css"), /\.dialogo \.semi \.numero \{[^}]*font-size: max\(calc\(12px \* var\(--grande, 1\)\), \.78em\)/);
  assert.match(leggi("intro/intro.css"), /\.intro \.blocco\.apparecchio \{[^}]*font-size: max\(12px, 1\.02cqw\)/);
});

test("«Testo: grande» ingrandisce anche il dialogo e il riquadro a destra, non i pulsanti in basso (revisione 37, L8)", () => {
  // il fattore sta in un posto solo, sul palco: uno con il testo normale
  const g = senzaCommenti(leggi("gioco/gioco.css"));
  assert.match(g, /\.palco \{[^}]*--grande: 1;/);
  assert.match(g, /\[data-testo="grande"\] \.palco \{ --corpo: max\(19px, 1\.32cqw\); --grande: 1\.2; \}/);
  // le battute, la narrazione e le risposte del dialogo; le scritte del visore
  const d = leggi("gioco/dialogo/dialogo.css");
  assert.match(d, /\.dialogo \.battuta \{[^}]*font-size: calc\(max\(18px, 1\.5cqw\) \* var\(--grande, 1\)\)/);
  assert.match(d, /\.dialogo \.semi button \{[^}]*font-size: calc\(max\(16px, 1\.15cqw\) \* var\(--grande, 1\)\)/);
  const v = leggi("gioco/visore/visore.css");
  assert.match(v, /\.lente figcaption \{[^}]*font-size: calc\(max\(12px, \.66cqw\) \* var\(--grande, 1\)\)/);
  assert.match(v, /\.satellite \.numero \{[^}]*font-size: calc\(max\(12px, \.86cqw\) \* var\(--grande, 1\)\)/);
  // i pulsanti del ramo restano della loro misura: più grandi, troppe cose finivano dietro «+N» e lo schermo si
  // riempiva (l'autore, 25 novembre 2026)
  const r = senzaCommenti(leggi("gioco/ramo/ramo.css"));
  assert.doesNotMatch(r, /--grande/);
  assert.match(r, /--corpo-ramo: max\(15px, \.9cqw\);/);
  // al loro posto, il pulsante e il petalo sotto il mouse si ingrandiscono di un terzo, lì dove sono; soltanto con
  // il testo grande (l'autore, 25 novembre 2026: «Solo testo grande»)
  assert.match(r, /\[data-testo="grande"\] \.baccello:is\(:hover, :focus-visible\) \{[^}]*scale\(1\.33\)/);
  assert.match(r, /\[data-testo="grande"\] \.fiore\.aperto \.petalo:is\(:hover, :focus-visible\) \{[^}]*scale\(1\.33\)/);
  for (const riga of r.split("\n").filter((x) => x.includes("scale(1.33)"))) assert.match(riga, /^\[data-testo="grande"\]/, `ingrandito anche senza il testo grande: ${riga}`);
});

test("l'intro: il tempo dell'orologio, i sottotitoli, la qualità della scheda Grafica, il carattere", () => {
  const i = leggi("intro/Intro.tsx");
  // M7: fuori dalla revisione il tempo dell'immagine non ha più il tetto di un decimo di secondo per fotogramma
  assert.match(i, /const dt = revisione \? Math\.min\(0\.1, passato\) : passato;/);
  const r = leggi("Relitto.tsx");
  // e i loghi prima dell'intro aspettano anche il motore del gioco, ma non per sempre
  assert.match(r, /parti=\{introPronta && \(motorePronto \|\| attesaFinita\)\}/);
  // di base i sottotitoli dicono le parole, non i suoni (l'autore, 7 dicembre 2026); spenti, compaiono se il suono non
  // c'è (M8). Il sì e il no di prima: il sì comprendeva i suoni, il no era la base
  assert.equal(OPZIONI_DI_BASE.sottotitoli, "parole");
  assert.equal(ripulisci({ sottotitoli: true }).sottotitoli, "suoni");
  assert.equal(ripulisci({ sottotitoli: false }).sottotitoli, "parole");
  assert.equal(ripulisci({ sottotitoli: "no" }).sottotitoli, "no");
  assert.match(r, /voce=\{dentroTauri\(\) && audioVivo && opzioni\.volume > 0 && opzioni\.volumeParlato > 0 && opzioni\.sottotitoli === "no"\}/);
  assert.match(leggi("gioco/pannelli/Pannelli.tsx"), /riga\("Sottotitoli delle cinematiche", "sottotitoli"/);
  // M9: «leggera» ed «essenziale» alleggeriscono lo spazio dell'intro
  assert.match(r, /return q === "leggera" \|\| q === "essenziale";/);
  assert.match(i, /ridotta: leggera, voce \}\)\);/);
  // L18: il carattere e il testo grande arrivano all'intro, e valgono per le parole che si leggono
  assert.match(i, /data-carattere=\{carattere\}\s+data-testo=\{testoGrande \? "grande" : undefined\}/);
  const css = senzaCommenti(leggi("intro/intro.css"));
  assert.match(css, /\.intro\[data-testo="grande"\] .blocco.detta/);
  assert.match(css, /\.intro\[data-carattere="atkinson"\] .blocco.detta[^{]*\{ font-family: "Atkinson Hyperlegible Next"/);
});

test("una conferma con un elenco: scorre l'elenco, e i due pulsanti restano fermi (revisione 44)", () => {
  const p = leggi("gioco/pannelli/Pannelli.tsx");
  const css = senzaCommenti(leggi("gioco/pannelli/pannelli.css"));
  // le barre di scorrimento nell'app sono nascoste: un pannello che scorre tutto intero porta i pulsanti sotto il bordo
  // senza dirlo. La domanda dell'aggiornamento, con molte novità, era un muro di testo senza un'uscita
  assert.match(p, /classe=\{elenco \? "conferma con-elenco" : "conferma"\}/);
  assert.match(css, /\.pannello\.con-elenco \{[^}]*flex-direction: column;[^}]*overflow: hidden;/);
  assert.match(css, /\.con-elenco > \* \{ flex: none; \}/, "la domanda e i pulsanti non si stringono");
  assert.match(css, /\.con-elenco > \.novita-foglio \{ flex: 0 1 auto; min-height: 0; \}/, "l'elenco sì, e scorre");
  assert.match(senzaCommenti(leggi("menu/menu.css")), /\.novita-foglio \{[^}]*overflow-y: auto;/);
  // l'elenco è fuori dalla riga dei pulsanti, e si raggiunge con Tab
  assert.ok(p.indexOf("<RigheNovita righe={elenco} />") < p.indexOf('className="scelte-conferma"'));
  assert.match(p, /novita-foglio[^\n]*tabIndex=\{0\}/);
  // nella finestra delle novità la data sta fuori dal foglio: dentro, il suo margine la portava oltre il bordo, tagliata
  const n = leggi("menu/FinestraNovita.tsx");
  assert.ok(n.indexOf('className="novita-data">{quando(una.data)}') < n.indexOf("novita-foglio${"), "la data sotto il titolo");
});
