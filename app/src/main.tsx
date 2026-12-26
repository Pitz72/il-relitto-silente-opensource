import { lazy, StrictMode, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { comando, dentroTauri, type InfoSistema } from "./lib/tauri";
import { pressioneRipetuta } from "./gioco/gesti";
import Riparo from "./riparo/Riparo";
import { seguiLaTastiera } from "./stile/fuoco";

// Il contorno del fuoco solo per chi usa la tastiera (stile/fuoco.ts).
seguiLaTastiera();

// Niente menu contestuale del browser e niente zoom col tasto Ctrl (§2.5 del 06).
addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("wheel", (e) => e.ctrlKey && e.preventDefault(), { passive: false });
// un tasto tenuto premuto preme un pulsante una volta sola (gioco/gesti.ts), in qualunque schermata
addEventListener("keydown", (e) => pressioneRipetuta(e) && e.preventDefault(), true);
addEventListener("keydown", (e) => {
  if (e.ctrlKey && ["+", "-", "=", "0"].includes(e.key)) e.preventDefault();
  if (!import.meta.env.DEV && tastoDelBrowser(e)) e.preventDefault();
});

/** I tasti del browser che in un gioco non hanno senso (revisione 25, M6): ricaricare la pagina
 *  (F5, Ctrl+R) perderebbe la partita in memoria; la stampa, la ricerca, il sorgente, la
 *  navigazione indietro e avanti. F5 nel gioco salva: lo prende Gioco.tsx, qui si toglie solo al
 *  browser. Nello sviluppo restano, per ricaricare. */
function tastoDelBrowser(e: KeyboardEvent): boolean {
  const ctrl = e.ctrlKey || e.metaKey;
  if (["F3", "F5", "F7", "BrowserBack", "BrowserForward", "BrowserRefresh"].includes(e.key)) return true;
  if (ctrl && ["r", "p", "f", "g", "u", "o", "s"].includes(e.key.toLowerCase())) return true;
  return e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight");
}

// Le pagine, ognuna con i suoi stili (si caricano solo quando servono):
//   (niente)          l'app: i loghi, la dichiarazione, il menu principale,
//                     l'intro, il gioco (Relitto.tsx)
//   ?gioco            il gioco, subito (lo sviluppo: window.__gioco)
//   ?prova=finali     la prova dei sei finali attraverso l'interfaccia (come
//                     RELITTO_PROVA=finali nell'eseguibile)
//   ?prova            la pagina di prova della fase 1: le misure tecniche (anche
//                     con RELITTO_PROVA impostata, per le prove automatiche;
//                     RELITTO_PROVA=salvataggi prova invece i salvataggi nel gioco)
//   ?intro            l'intro (con &revisione, la barra per rivedere l'animatic)
//   ?finale=vivi      la scena di un finale (documento 43), da sola (o prima-nota, o mani-vuote con &aria=14): con &revisione la barra per rivederla;
//                     &varianti=V5,V6,V13 sceglie le frasi che ci sono solo in certe partite (frasi.ts);
//                     &apertura=stiva e &chiusa=stelle provano le due proposte del documento 43, §14, e
//                     &scritte lascia le parole anche con la voce, com'è di base nel gioco;
//                     &titoli=40 mette sulla barra quaranta secondi dei titoli di coda che salgono sulle stelle
//   ?campionario      il campionario del sistema visivo: caratteri, atmosfere, contrasti
//                     (solo nello sviluppo: non entra nelle versioni da pubblicare;
//                     la pagina di prova sì, perché le prove girano nell'eseguibile)
//   ?scansioni        le scansioni delle stanze del relitto, con le varianti (solo
//                     nello sviluppo; ?scansioni=teche ne mostra una)
const Relitto = lazy(() => import("./Relitto"));
const Gioco = lazy(() => import("./gioco/Gioco"));
const Intro = lazy(() => import("./intro/Intro"));
const Finale = lazy(() => import("./finali/Finale"));
const Prova = lazy(() => import("./prova/Prova"));
const Campionario = import.meta.env.DEV ? lazy(() => import("./campionario/Campionario")) : null;
const Galleria = import.meta.env.DEV ? lazy(() => import("./gioco/visore/scansioni/Galleria")) : null;
// la console di regia (Ctrl+Maiusc+M): i livelli dei canali del suono, in qualunque schermata
const ConsoleMix = __REGIA__ ? lazy(() => import("./console/ConsoleMix")) : null;

const FineDemo = lazy(() => import("./riconoscimenti/FineDemo"));

/** ?gioco nella demo (vite --mode demo): il gioco subito e, sullo scafo, la fine della demo, come nell'app. */
function GiocoDemo() {
  const [finita, setFinita] = useState(false);
  return finita ? <FineDemo onFine={() => setFinita(false)} /> : <Gioco alFineDemo={() => setFinita(true)} />;
}

const parametri = new URLSearchParams(location.search);

async function pagina() {
  if (parametri.has("intro")) return <Intro revisione={parametri.has("revisione")} />;
  if (parametri.has("finale")) {
    const { battuteDi, haLaScena } = await import("./finali/frasi");
    const quale = parametri.get("finale") ?? "";
    const varianti = (parametri.get("varianti") ?? "").split(",").filter(Boolean);
    const ch = parametri.get("chiusa");
    return (
      <Finale
        battute={battuteDi(varianti, haLaScena(quale) ? quale : "vivi")}
        revisione={parametri.has("revisione")}
        voce={parametri.has("voce")}
        scritte={parametri.has("scritte")}
        apertura={parametri.get("apertura") === "stiva" ? "stiva" : "nero"}
        chiusa={ch === "stelle" || ch === "carta-stelle" ? ch : "carta"}
        titoliDiProva={Number(parametri.get("titoli")) || 0}
        aria={parametri.has("aria") ? Number(parametri.get("aria")) : undefined}
      />
    );
  }
  if (Campionario && parametri.has("campionario")) return <Campionario />;
  if (Galleria && parametri.has("scansioni")) return <Galleria />;
  if (parametri.get("prova") === "finali") return <Relitto prova="finali" />;
  if (parametri.has("prova")) return <Prova />;
  if (parametri.has("gioco")) return import.meta.env.MODE === "demo" ? <GiocoDemo /> : <Gioco />;
  // le prove automatiche: quella dei salvataggi sul gioco, le altre della fase 1 sulla pagina di prova
  if (dentroTauri()) {
    try {
      const prova = (await comando<InfoSistema>("info_sistema")).prova;
      if (prova === "salvataggi") return <Gioco prova="salvataggi" />;
      if (prova === "finali") return <Relitto prova="finali" />;
      if (prova) return <Prova />;
    } catch {
      /* senza le informazioni del sistema, il gioco */
    }
  }
  return <Relitto />;
}

pagina().then((p) =>
  createRoot(document.getElementById("radice")!).render(
    <StrictMode>
      <Riparo>
        <Suspense fallback={null}>{p}</Suspense>
      </Riparo>
      {ConsoleMix && (
        <Suspense fallback={null}>
          <ConsoleMix />
        </Suspense>
      )}
    </StrictMode>,
  ),
);
