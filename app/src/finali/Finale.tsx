// ============================================================================
//  La scena di un finale (43-le-scene-dei-finali.md): «Vivi», «La prima nota», «Mani vuote», «La stiva piena»
//  e «Doppio fondo», con il risveglio comune; e «Due lettere», che non ce l'ha.
//  È fatta come l'intro (intro/Intro.tsx): un palco 16:9, il formato 2,39:1 con le bande, la pellicola; ogni
//  fotogramma si disegna dal tempo, fuori da React. Che cosa si vede a ogni secondo lo dice la regia (regia.ts),
//  che lo ricava dalle frasi che il motore ha stampato per quella partita e dai tempi della voce.
//    nel nero        il portello, il casco, il sonno: solo la voce (o le frasi)
//    il risveglio    la plancia che viene a fuoco; l'oblò con le sole stelle e il radar vuoto (plancia.ts)
//    fuori           il muso con il lanciarpioni chiuso, la nave sola: il motore dello spazio (intro/scala.ts)
//    il pugno        il guanto che si apre e il seme che si accende: fotogrammi resi in Blender
//                    (strumenti/finali/pugno.py); il battito verde è l'immagine accesa posata sulla spenta
//    la plancia, il ripiano, la radio, i comandi
//    la partenza     i reattori si accendono e la Santa Maria se ne va verso il Sole
//    «La prima nota» (§19) al posto della partenza: lo schermo del reattore, il seme e il reattore che si mettono a
//                    tempo, la plancia che si spegne e le due luci che restano
//    «Mani vuote»    (§24) al posto del pugno: i due guanti che si aprono vuoti, la memoria dello scanner, il radar, il
//                    casco con la cifra dell'aria di quella partita, il palmo, la radio muta, l'oblò. Niente musica
//    «La stiva piena» (§25) al posto del pugno: la stiva vuota con il risuonatore, le sue vene che si accendono, la radio, il
//                    quadrante del margine che torna verde, la stiva di notte con le casse intorno a lui, il cielo
//                    dove c'era il fuso
//    «Doppio fondo»  (§26) il pugno con il seme, che resta scuro; il risuonatore che si spegne, il margine, il cassetto della
//                    plancia che si chiude sul seme, la teca di notte con un poco di luce verde, ogni tanto
//    «Due lettere»   (§27) senza risveglio: con i suoi occhi la cifra dell'aria a zero e il visore che si spegne; lui seduto
//                    contro la parete della nave, o sullo scafo; il groviglio; la taglierina che incide le due lettere (un film
//                    reso in Blender, strumenti/finali/due_lettere.py), o le mani in grembo; la placca; e la chiusa: il fuso che se
//                    ne va con lui, o il faro di chi passerà fra centocinquant'anni; poi la camera si avvicina alle lettere
//    il registro     la riga che William firma, scritta a mano mentre lui la dice (registro.ts; l'autore, 6 dicembre
//                    2026: la scrive e la dice sempre William). «Due lettere» non ce l'ha
//  Si salta con Esc, Spazio o un clic: dalla scena alla riga del registro; ancora una volta, ai titoli di coda.
//  Con il movimento ridotto ogni inquadratura ha la sua versione ferma (§2 dello storyboard).
//  Due proposte dopo le note dell'autore sul filmato (§14), dietro due opzioni: di base sono spente, e la partita le
//  accende tutte e due (Relitto.tsx: apertura «stiva», chiusa «carta-stelle»):
//    apertura «stiva»   al posto dei primi secondi neri, la stiva della Santa Maria fuori fuoco, con gli occhi di lui
//    chiusa «stelle»    la nave è lontana verso il Sole, la camera si volta verso le stelle; la riga del registro si
//                       scrive sul cielo, e su quel cielo salgono i titoli di coda (riconoscimenti/Titoli.tsx), qui dentro
//    chiusa «carta-stelle»  la riga si scrive sulla pagina di carta, poi la carta diventa quel cielo (§17)
//  La voce, la musica e i suoni della nave li suona il motore audio (mondo/finale.rs), con i momenti di questa regia.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { riprova } from "../lib/riprova";
import { useSchermoAcceso } from "../lib/schermo";
import Pellicola, { type PellicolaViva } from "../pellicola/Pellicola";
import { mandaFinale } from "../gioco/suono";
import { BANDA, otticaOblo } from "../intro/plancia";
import { FUGA, MUSO, PARTENZA, Scala, SOLA, SOLE_NAVE } from "../intro/scala";
import { tipografico, type Battuta } from "./frasi";
import { PlanciaDelFinale, PIENO, posa, type Interno, type Stato } from "./plancia";
import { APERTURA, battito, CASSETTO, datiPerIlSuono, formatoTempo, fra, giroA, lancettaA, LETTERE, luceDelTratto, metamorfosiA, morbido, nomi, ondaA, opacitaDetta, radioA, regia, respiro, scrittaA, scritteInBasso, SPEGNE, tecaA, trattoA, VOLTA, type Apertura, type Chiusa, type Momenti, type Regia, type Scritta, type Ripresa } from "./regia";
import { disegnaRegistro, disegnaRegistroVersoCielo, scriviSulCielo, type Area } from "./registro";
import Titoli, { type TitoliVivi } from "../riconoscimenti/Titoli";
import "../stile/caratteri.css";
import "./finale.css";

export type Grana = "mossa" | "ferma" | "no";

interface Opzioni {
  ridotto: boolean;
  sottotitoli: boolean;
  ridotta: boolean;
  /** la voce di William si sente: allora le sue frasi non compaiono */
  voce: boolean;
  /** il computer di bordo si sente: dice la riga del registro */
  computer: boolean;
  /** …a meno che chi gioca le voglia anche scritte */
  scritte: boolean;
}

/** Le immagini della scena, oltre a quelle che disegna il motore dello spazio. */
interface Immagini {
  plancia: PlanciaDelFinale;
  /** «Vivi» e «La prima nota»: il pugno con il seme, e il seme sul ripiano */
  seme: ColSeme | null;
  /** «Mani vuote»: i guanti, il casco, il palmo */
  vuote: Vuote | null;
  /** «La stiva piena»: la stiva, il risuonatore, il quadrante del margine */
  piena: Piena | null;
  /** «Doppio fondo»: il risuonatore, il margine, il cassetto, la teca */
  fondo: Fondo | null;
  /** «Due lettere»: il visore, il luogo, la taglierina, la placca, le lettere */
  due: Due | null;
  /** «La prima nota»: la luce ambra del reattore sul ripiano, su fondo nero (si somma) */
  ripianoAmbra: HTMLImageElement | null;
  /** la stiva / airlock 3D in prima persona: immagine nitida, sfocatura per offuscamento e sequenza caduta POV */
  stiva: Sfocate | null;
  airlock: { base: HTMLImageElement; offuscata: HTMLCanvasElement; caduta: HTMLImageElement[] } | null;
}
interface ColSeme {
  /** il pugno che si apre: 121 fotogrammi, quattro secondi */
  pugno: HTMLImageElement[];
  manoSpenta: HTMLImageElement;
  /** il seme acceso nella mano, e sul ripiano («Vivi», «La prima nota») */
  luci: { manoAccesa: HTMLImageElement; ripianoSpento: HTMLImageElement; ripianoAcceso: HTMLImageElement } | null;
}
/** Le immagini di «Mani vuote» (strumenti/finali/mani_vuote.py). */
interface Vuote {
  /** i due guanti che si aprono: 48 fotogrammi (`MANI.dura`), e il loro ultimo istante, più grande */
  film: HTMLImageElement[];
  mani: HTMLImageElement;
  casco: HTMLImageElement;
  palmo: HTMLImageElement;
}
/** Le immagini di «La stiva piena» (strumenti/finali/stiva_piena.py, margine.py). Quelle delle voci sono luce su nero: si
 *  sommano alle altre. */
interface Piena {
  vuota: HTMLImageElement;
  vuotaVoci: HTMLImageElement;
  arnese: HTMLImageElement;
  vene: HTMLImageElement[];
  margine: HTMLImageElement;
  notte: HTMLImageElement;
  notteVoci: HTMLImageElement;
}
/** Le immagini di «Doppio fondo» (strumenti/finali/cassetto.py, teca.py); il risuonatore e il quadrante sono quelli di «La
 *  stiva piena». */
interface Fondo {
  arnese: HTMLImageElement;
  vene: HTMLImageElement[];
  margine: HTMLImageElement;
  cassetto: HTMLImageElement;
  film: HTMLImageElement[];
  tecaSpenta: HTMLImageElement;
  tecaAccesa: HTMLImageElement;
}
/** Le immagini di «Due lettere» (strumenti/finali/due_lettere.py, due_lettere_luoghi.py): quelle di questa partita, dentro la
 *  nave o sullo scafo. `voci` è la luce del risuonatore nella sua mano, da sola su nero (si somma). Le lettere, da vicino:
 *  con la luce della nave che se ne va (`nave`), con quella del faro (`faro`), e da sole su nero (`sole`). */
interface Due {
  visore: HTMLImageElement;
  luogo: HTMLImageElement;
  voci: HTMLImageElement | null;
  groviglio: HTMLImageElement[];
  film: HTMLImageElement[];
  fredda: HTMLImageElement | null;
  placca: HTMLImageElement | null;
  lettere: HTMLImageElement | null;
  sole: HTMLImageElement | null;
}
interface Sfocate {
  lieve: HTMLCanvasElement;
  forte: HTMLCanvasElement;
}

const FOTOGRAMMI = 121;
const CADUTA_FOTOGRAMMI = 60;
const MANI_FOTOGRAMMI = 48;
/** dove sta il seme nelle due immagini (0–1 del quadro): la camera si avvicina verso di lui */
const SEME_MANO = { x: 0.509, y: 0.668 };
const SEME_RIPIANO = { x: 0.508, y: 0.745 };
/** i 4 vertici dello schermo verde del radar (TL, TR, BR, BL in 0–1 dell'immagine sorgente, proiettati esattamente da Blender) */
type QuadNorm = readonly [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]];
const RADAR_MANO: QuadNorm = [[0.5227, 0.0086], [0.6472, 0.0076], [0.6610, 0.2632], [0.5384, 0.2898]];
const RADAR_MANI: QuadNorm = [[0.5768, -0.0918], [0.6991, -0.1075], [0.7140, 0.1830], [0.5962, 0.2362]];
const RADAR_RIPIANO: QuadNorm = [[0.3402, -0.5930], [0.7428, -0.4887], [0.7837, 0.2375], [0.3836, 0.2846]];
/** Dove il seme è acceso (la mano che si apre, il ripiano), lo schermo verde del radar che gli sta dietro resta a metà
 *  luce: a luce piena era acceso quanto il seme, e di verde acceso deve restare il seme (documento 43, §28). Dove il
 *  seme non c'è (le mani vuote, il palmo di «Mani vuote») lo schermo resta pieno. */
const RADAR_DIETRO_AL_SEME = 0.5;

/** Disegna dal vivo lo schermo verde del radar vuoto dentro la cornice del monitor sfocato in `ripiano` e `pugno`,
 *  così la spazzata del radar continua a girare allo stesso passo della plancia 3D (3 s/giro) senza mai fermarsi! */
function disegnaRadarSuFoto(
  g: CanvasRenderingContext2D,
  q: Area,
  vicino: number,
  c: { x: number; y: number },
  t: number,
  quad: QuadNorm,
  sfocaPx: number,
  fermo: boolean,
  luce = 1,
): void {
  // Mappa un punto normalizzato (nx, ny) dell'immagine sorgente nel rettangolo visibile `q` dopo il crop di `posa2`
  const sx0 = c.x * (1 - 1 / vicino);
  const sy0 = c.y * (1 - 1 / vicino);
  const mapPt = (nx: number, ny: number): [number, number] => [
    q.x + (nx - sx0) * vicino * q.w,
    q.y + (ny - sy0) * vicino * q.h,
  ];
  // Interpolazione bilineare esatta dentro i 4 vertici prospettici del monitor (u=0..1 sinistra->destra, v=0..1 alto->basso)
  const [tl, tr, br, bl] = quad;
  const P = (u: number, v: number): [number, number] => {
    const nx = (1 - u) * (1 - v) * tl[0] + u * (1 - v) * tr[0] + u * v * br[0] + (1 - u) * v * bl[0];
    const ny = (1 - u) * (1 - v) * tl[1] + u * (1 - v) * tr[1] + u * v * br[1] + (1 - u) * v * bl[1];
    return mapPt(nx, ny);
  };
  const scala = q.w / 1920;

  g.save();
  // Ritaglia esattamente dentro il vetro CRT (a filo della cornice nera)
  const ins = 0.006;
  const cTL = P(ins, ins), cTR = P(1 - ins, ins), cBR = P(1 - ins, 1 - ins), cBL = P(ins, 1 - ins);
  g.beginPath();
  g.moveTo(cTL[0], cTL[1]);
  g.lineTo(cTR[0], cTR[1]);
  g.lineTo(cBR[0], cBR[1]);
  g.lineTo(cBL[0], cBL[1]);
  g.closePath();
  g.clip();

  // Fondo vetro CRT scuro verde-fosforo (sostituisce pulitamente la spazzata statica cotta nel fotogramma!)
  const gBg = g.createLinearGradient(cTL[0], cTL[1], cBR[0], cBR[1]);
  gBg.addColorStop(0, "rgb(14,44,24)");
  gBg.addColorStop(0.55, "rgb(22,62,34)");
  gBg.addColorStop(1, "rgb(18,50,28)");
  g.fillStyle = gBg;
  g.fillRect(q.x, q.y, q.w, q.h);

  // Sfocatura ottica coordinata al bokeh Cycles del monitor sullo sfondo
  if (sfocaPx > 0.3) g.filter = `blur(${(sfocaPx * scala).toFixed(1)}px)`;

  // Geometria del radar vuoto identica a plancia3d.ts (centro a u=0.37, v=0.50; raggio R_u=0.275, R_v=0.39)
  const cu = 0.37, cv = 0.50, ru = 0.275, rv = 0.39;
  const cen = P(cu, cv);
  const pRad = (r: number, a: number) => P(cu + Math.cos(a) * ru * r, cv + Math.sin(a) * rv * r);

  // 1. Alone fosforo morbido al centro del cerchio radar
  const rim = P(cu + ru, cv);
  const rPx = Math.hypot(rim[0] - cen[0], rim[1] - cen[1]);
  const glRad = g.createRadialGradient(cen[0], cen[1], 0, cen[0], cen[1], rPx * 1.15);
  glRad.addColorStop(0, "rgba(70,210,110,0.26)");
  glRad.addColorStop(0.75, "rgba(42,155,74,0.14)");
  glRad.addColorStop(1, "rgba(20,70,35,0)");
  g.fillStyle = glRad;
  g.fillRect(q.x, q.y, q.w, q.h);

  // 2. Quattro cerchi concentrici + assi incrociati
  g.strokeStyle = "rgba(92,222,126,0.52)";
  g.lineWidth = Math.max(1.4, (sfocaPx > 3.5 ? 2.0 : 3.2) * scala);
  for (const f of [0.25, 0.50, 0.75, 1.0]) {
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const pt = pRad(f, a);
      if (i === 0) g.moveTo(pt[0], pt[1]);
      else g.lineTo(pt[0], pt[1]);
    }
    g.closePath();
    g.stroke();
  }
  g.strokeStyle = "rgba(82,195,112,0.28)";
  g.lineWidth = Math.max(1, 2.0 * scala);
  const axL = pRad(1, Math.PI), axR = pRad(1, 0), axT = pRad(1, -Math.PI / 2), axB = pRad(1, Math.PI / 2);
  g.beginPath();
  g.moveTo(axL[0], axL[1]); g.lineTo(axR[0], axR[1]);
  g.moveTo(axT[0], axT[1]); g.lineTo(axB[0], axB[1]);
  g.stroke();

  // 3. Settore di spazzata viva che ruota a 3 secondi/giro (esattamente come il radar WebGL2 della plancia!)
  const ang = ((fermo ? 1.1 : t) * Math.PI * 2) / 3.0;
  const codaPassi = 18;
  const codaArc = 1.25;
  for (let i = 0; i < codaPassi; i++) {
    const k0 = i / codaPassi, k1 = (i + 1) / codaPassi;
    const a0 = ang - k0 * codaArc, a1 = ang - k1 * codaArc;
    const p0 = pRad(1.0, a0), p1 = pRad(1.0, a1);
    const alfa = Math.pow(1 - k0, 2.1) * 0.42;
    g.fillStyle = `rgba(90,245,130,${alfa.toFixed(3)})`;
    g.beginPath();
    g.moveTo(cen[0], cen[1]);
    g.lineTo(p0[0], p0[1]);
    g.lineTo(p1[0], p1[1]);
    g.closePath();
    g.fill();
  }
  // Raggio brillante principale della spazzata
  const punta = pRad(1.0, ang);
  g.strokeStyle = "rgba(185,255,205,0.92)";
  g.lineWidth = Math.max(1.8, (sfocaPx > 3.5 ? 3.2 : 5.0) * scala);
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(cen[0], cen[1]);
  g.lineTo(punta[0], punta[1]);
  g.stroke();

  // 4. Piccole barre di telemetria a destra (coerenti con "NESSUN CONTATTO / ECO --" nel bokeh)
  g.fillStyle = "rgba(115,235,145,0.48)";
  for (const [v0, u0, u1] of [[0.31, 0.67, 0.87], [0.41, 0.66, 0.89], [0.55, 0.72, 0.82], [0.65, 0.73, 0.81]] as const) {
    const pA = P(u0, v0 - 0.014), pB = P(u1, v0 - 0.014), pC = P(u1, v0 + 0.014), pD = P(u0, v0 + 0.014);
    g.beginPath();
    g.moveTo(pA[0], pA[1]); g.lineTo(pB[0], pB[1]); g.lineTo(pC[0], pC[1]); g.lineTo(pD[0], pD[1]);
    g.closePath();
    g.fill();
  }

  // 5. Riflesso vetroso morbido del tubo CRT + lieve oscuramento sui bordi per fondersi con la cornice Blender
  g.filter = "none";
  const rimShadow = g.createLinearGradient(cTL[0], cBL[1], cTL[0], cTL[1]);
  rimShadow.addColorStop(0, "rgba(4,12,8,0.42)");
  rimShadow.addColorStop(0.10, "rgba(4,12,8,0)");
  rimShadow.addColorStop(1, "rgba(180,220,210,0.06)");
  g.fillStyle = rimShadow;
  g.fillRect(q.x, q.y, q.w, q.h);

  // 6. Lo schermo più basso (`luce` sotto 1): un velo nero su tutto il vetro, dentro lo stesso ritaglio
  if (luce < 1) {
    g.fillStyle = `rgba(0,0,0,${(1 - luce).toFixed(3)})`;
    g.fillRect(q.x, q.y, q.w, q.h);
  }
  g.restore();
}
/** «Mani vuote»: dove sta sulla visiera del casco la cifra dell'aria (i vertici in 0–1 dell'immagine, come qui sopra: la
 *  visiera è girata verso di noi e un poco inclinata, e la scritta con lei), e dove guarda la camera che si accosta */
const CIFRA: QuadNorm = [[0.3608, 0.7176], [0.5459, 0.6924], [0.5317, 0.7817], [0.3648, 0.8076]];
const CENTRO_CASCO = { x: 0.455, y: 0.72 };
const CENTRO_MANI = { x: 0.5, y: 0.62 };
const VICINO_MANI = 1.05;
const VICINO_CASCO = 1.09;
const VICINO_PALMO = 1.16;

/** La cifra dell'aria sulla visiera, come la scrive il visore del gioco: verde, ambra sotto sessanta, rossa sotto trenta
 *  (aria.fav). La scritta è luce: si somma all'immagine, con un alone corto e la sua copia più debole nello spessore
 *  del vetro. La prospettiva della visiera è quasi un parallelogramma: basta una trasformazione sola. */
function disegnaCifra(g: CanvasRenderingContext2D, q: Area, vicino: number, c: { x: number; y: number }, aria: number): void {
  const P = ([nx, ny]: readonly [number, number]): [number, number] => [q.x + (nx - c.x * (1 - 1 / vicino)) * vicino * q.w, q.y + (ny - c.y * (1 - 1 / vicino)) * vicino * q.h];
  const [tl, tr, , bl] = CIFRA.map(P);
  const n = Math.max(0, Math.min(100, Math.round(aria)));
  const colore = n > 60 ? "118,236,160" : n >= 30 ? "255,146,40" : "255,72,52";
  const w = 360, h = 80;
  g.save();
  g.transform((tr[0] - tl[0]) / w, (tr[1] - tl[1]) / w, (bl[0] - tl[0]) / h, (bl[1] - tl[1]) / h, tl[0], tl[1]);
  g.globalCompositeOperation = "lighter";
  g.textBaseline = "middle";
  g.textAlign = "center";
  const scritta = (alfa: number, dx: number, dy: number) => {
    g.fillStyle = `rgba(${colore},${alfa})`;
    g.font = '600 62px "IBM Plex Mono", Consolas, monospace';
    g.fillText(`ARIA ${n}%`, w / 2 + dx, (n < 30 ? 28 : 40) + dy);
    if (n < 30) {
      g.font = '500 26px "IBM Plex Mono", Consolas, monospace';
      g.fillText("PROTEZIONE VITALE", w / 2 + dx, 76 + dy);
    }
  };
  scritta(0.14, 4, 5);
  g.shadowColor = `rgba(${colore},0.65)`;
  g.shadowBlur = (14 * q.w) / 1920;
  scritta(0.92, 0, 0);
  g.restore();
}
/** «Due lettere»: dove guarda la camera che si accosta, e di quanto. Lui seduto (dentro e sullo scafo), le sue mani in
 *  grembo, la placca; le lettere riempiono lo schermo (i solchi sono larghi poco meno di metà del quadro). Sullo scafo i due
 *  punti sono il petto e le mani come li stampa `due_lettere_luoghi.py scafo` («nel quadro»): se la scena cambia, cambiano. */
const CENTRO_DUE = { dentro: { x: 0.4, y: 0.66 }, scafo: { x: 0.36, y: 0.76 } };
const MANI_DUE = { dentro: { x: 0.385, y: 0.8 }, scafo: { x: 0.41, y: 0.84 } };
const CENTRO_PLACCA = { x: 0.42, y: 0.62 };
const CENTRO_LETTERE = { x: 0.5, y: 0.5 };
const VICINO_DUE = 1.08;
const VICINO_GREMBO: [number, number] = [1.3, 1.46];
const VICINO_LETTERE = 2.05;
const GROVIGLIO = 24;
/** Con il movimento ridotto il film della taglierina passa in dissolvenza fra pochi fotogrammi: questi. */
const FILM_FERMO = [0, 100, 228, 320, 423];

/** «Due lettere»: con i suoi occhi, dentro il casco. Il bordo della visiera, un'ombra morbida; e in basso a
 *  sinistra, sul vetro, la cifra dell'aria come la scrive il visore del gioco (sotto trenta rossa, con «PROTEZIONE VITALE»):
 *  1 %, poi 0 %, poi si spegne (`resta`, da 1 a 0). Se ha il risuonatore, dal basso sale un poco della sua luce. */
function disegnaVisiera(g: CanvasRenderingContext2D, q: Area, n: number, resta: number, voci: number): void {
  g.save();
  if (voci > 0.002) {
    g.globalCompositeOperation = "lighter";
    const v = g.createRadialGradient(q.x + q.w * 0.5, q.y + q.h * 1.18, 0, q.x + q.w * 0.5, q.y + q.h * 1.18, q.h * 0.95);
    v.addColorStop(0, `rgba(40,190,255,${(0.26 * voci).toFixed(3)})`);
    v.addColorStop(1, "rgba(40,190,255,0)");
    g.fillStyle = v;
    g.fillRect(q.x, q.y, q.w, q.h);
    g.globalCompositeOperation = "source-over";
  }
  // il bordo della visiera: un'ellisse appena più larga del quadro, che scurisce gli angoli
  g.translate(q.x + q.w / 2, q.y + q.h / 2);
  g.scale(1, (q.h / q.w) * 1.55);
  const r = q.w * 0.5;
  const b = g.createRadialGradient(0, 0, r * 0.62, 0, 0, r * 1.05);
  b.addColorStop(0, "rgba(0,0,0,0)");
  b.addColorStop(0.72, "rgba(2,4,6,0.55)");
  b.addColorStop(1, "rgba(2,4,6,0.96)");
  g.fillStyle = b;
  g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
  g.restore();
  // la cifra, sul vetro, vicina all'occhio: un poco sfocata
  if (resta <= 0.002) return;
  g.save();
  g.globalCompositeOperation = "lighter";
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  const k = q.h / 804;
  const x = q.x + q.w * 0.12, y = q.y + q.h * 0.8;
  const scrivi = (alfa: number, dx: number, dy: number) => {
    g.fillStyle = `rgba(255,72,52,${(alfa * resta).toFixed(3)})`;
    g.font = `600 ${Math.round(46 * k)}px "IBM Plex Mono", Consolas, monospace`;
    g.fillText(`ARIA ${n}%`, x + dx, y + dy);
    g.font = `500 ${Math.round(19 * k)}px "IBM Plex Mono", Consolas, monospace`;
    g.fillText("PROTEZIONE VITALE", x + dx, y + 30 * k + dy);
  };
  g.filter = `blur(${(1.4 * k).toFixed(2)}px)`;
  scrivi(0.16, 3 * k, 4 * k);
  g.shadowColor = `rgba(255,72,52,${(0.6 * resta).toFixed(3)})`;
  g.shadowBlur = 12 * k;
  scrivi(0.82, 0, 0);
  g.restore();
}

/** «Due lettere»: un'immagine nel buio, e la luce di un faro che arriva da sinistra e ci si posa sopra (`u`, da 0 a 1). Il
 *  buio non è nero del tutto: si vede appena quello che c'è. Sulle lettere la luce si allarga (l'immagine è già resa con la
 *  luce calda del faro); su di lui, senza lettere, resta un cerchio (`largo`, in larghezze del quadro), e la luce fredda
 *  dell'immagine diventa calda (`tinta`). */
function disegnaAlFaro(g: CanvasRenderingContext2D, q: Area, tela: HTMLCanvasElement, disegna: (h: CanvasRenderingContext2D) => void, u: number, dove: { x: number; y: number }, largo = 0.72, tinta?: string): void {
  const w = Math.max(2, Math.round(q.w)), h = Math.max(2, Math.round(q.h));
  if (tela.width !== w || tela.height !== h) {
    tela.width = w;
    tela.height = h;
  }
  const o = tela.getContext("2d")!;
  o.globalCompositeOperation = "source-over";
  o.clearRect(0, 0, w, h);
  o.save();
  o.translate(-q.x, -q.y);
  disegna(o);
  o.restore();
  if (tinta) {
    // il colore della luce, e la luminosità dell'immagine
    o.globalCompositeOperation = "color";
    o.globalAlpha = 0.6;
    o.fillStyle = tinta;
    o.fillRect(0, 0, w, h);
    o.globalAlpha = 1;
    o.globalCompositeOperation = "source-over";
  }
  // il buio
  g.globalAlpha = 0.07;
  g.drawImage(tela, q.x, q.y, q.w, q.h);
  g.globalAlpha = 1;
  if (u <= 0.002) return;
  // la luce: un cerchio morbido che entra da fuori e si allarga sopra le lettere
  const cx = (-0.35 + (dove.x + 0.35) * morbido(u)) * w, cy = (dove.y + 0.18 * (1 - morbido(u))) * h;
  const raggio = w * (Math.min(0.22, largo * 0.6) + (largo - Math.min(0.22, largo * 0.6)) * morbido(u));
  o.globalCompositeOperation = "destination-in";
  const m = o.createRadialGradient(cx, cy, 0, cx, cy, raggio);
  m.addColorStop(0, "rgba(0,0,0,1)");
  m.addColorStop(0.55, `rgba(0,0,0,${(0.75 + 0.25 * u).toFixed(3)})`);
  m.addColorStop(1, "rgba(0,0,0,0)");
  o.fillStyle = m;
  o.fillRect(0, 0, w, h);
  o.globalCompositeOperation = "source-over";
  g.globalAlpha = Math.min(1, 0.35 + 0.65 * u);
  g.drawImage(tela, q.x, q.y, q.w, q.h);
  g.globalAlpha = 1;
}

/** «La stiva piena»: dove guarda la camera che si accosta, e di quanto */
const CENTRO_STIVA = { x: 0.49, y: 0.68 };
const CENTRO_ARNESE = { x: 0.42, y: 0.58 };
const CENTRO_MARGINE = { x: 0.505, y: 0.49 };
const CENTRO_NOTTE = { x: 0.487, y: 0.6 };
const VICINO_STIVA = 1.1;
const VICINO_ARNESE = 1.07;
const VICINO_MARGINE = 1.06;
const VICINO_NOTTE = 1.1;
/** il piano della lancetta del margine nell'immagine: i vertici del quadrato che contiene la scala (margine.py li stampa) */
const PIANO_LANCETTA: QuadNorm = [[0.352, 0.2467], [0.6034, 0.1727], [0.6568, 0.73], [0.3898, 0.821]];

/** La lancetta del margine, a una parte `u` della scala (0 in basso a sinistra, 1 in basso a destra): nera come quelle
 *  degli altri due quadranti, con la sua ombra sulla scala (la luce viene da sinistra, dall'alto). */
function disegnaLancetta(g: CanvasRenderingContext2D, q: Area, vicino: number, c: { x: number; y: number }, u: number): void {
  const P = ([nx, ny]: readonly [number, number]): [number, number] => [q.x + (nx - c.x * (1 - 1 / vicino)) * vicino * q.w, q.y + (ny - c.y * (1 - 1 / vicino)) * vicino * q.h];
  const [tl, tr, br, bl] = PIANO_LANCETTA.map(P);
  // il quadrato visto in prospettiva è quasi un parallelogramma: i suoi due assi, dal centro
  const cx = (tl[0] + tr[0] + br[0] + bl[0]) / 4, cy = (tl[1] + tr[1] + br[1] + bl[1]) / 4;
  const ax = (tr[0] + br[0] - tl[0] - bl[0]) / 4, ay = (tr[1] + br[1] - tl[1] - bl[1]) / 4;
  const bx = (bl[0] + br[0] - tl[0] - tr[0]) / 4, by = (bl[1] + br[1] - tl[1] - tr[1]) / 4;
  const giro = ((225 - 270 * u) * Math.PI) / 180;
  const forma = () => {
    g.beginPath();
    g.moveTo(-0.23, -0.032);
    g.lineTo(0.3, -0.024);
    g.lineTo(0.765, -0.008);
    g.lineTo(0.765, 0.008);
    g.lineTo(0.3, 0.024);
    g.lineTo(-0.23, 0.032);
    g.closePath();
  };
  g.save();
  g.transform(ax, ay, bx, by, cx, cy);
  // l'ombra: la stessa forma, spostata, ripetuta un poco più larga e più chiara
  for (let i = 0; i < 5; i++) {
    g.save();
    g.translate(0.026 + i * 0.004, 0.024 + i * 0.004);
    g.rotate(-giro);
    forma();
    g.lineJoin = "round";
    g.strokeStyle = g.fillStyle = "rgba(22,20,18,0.085)";
    g.fill();
    if (i) {
      g.lineWidth = i * 0.012;
      g.stroke();
    }
    g.restore();
  }
  g.save();
  g.rotate(-giro);
  forma();
  g.fillStyle = "#121315";
  g.fill();
  // la costa che prende la luce
  g.strokeStyle = "rgba(190,196,204,0.30)";
  g.lineWidth = 0.007;
  g.beginPath();
  g.moveTo(-0.2, 0);
  g.lineTo(0.74, 0);
  g.stroke();
  g.restore();
  // il perno
  const perno = g.createRadialGradient(-0.03, -0.035, 0.005, 0, 0, 0.085);
  perno.addColorStop(0, "#4a4d52");
  perno.addColorStop(0.6, "#1d1f22");
  perno.addColorStop(1, "#0d0e10");
  g.fillStyle = perno;
  g.beginPath();
  g.arc(0, 0, 0.085, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
/** «Doppio fondo»: dove guarda la camera che si accosta, e di quanto */
const CENTRO_CASSETTO = { x: 0.47, y: 0.74 };
const CENTRO_TECA = { x: 0.503, y: 0.36 };
const VICINO_CASSETTO = 1.06;
const VICINO_TECA = 1.12;
const VICINO_SCURO = 1.1;
/** quanto si avvicina la camera al seme, al più: le immagini ferme sono larghe 2400 punti per un quadro di 1920 */
const VICINO_MANO = 1.22;
const VICINO_RIPIANO = 1.07;
const VICINO_ACCORDO = 1.14;
/** con il movimento ridotto la nave che parte resta ferma a questa parte del suo viaggio */
const META_DEL_VIAGGIO = 0.55;
const GUARDIA_DEL_CLIC = 1.0;
/** quanto resta aperto l'otturatore, in secondi: mentre la camera si volta le stelle lasciano una scia corta */
const POSA = 1 / 48;
/** con il movimento ridotto la camera non si volta: il cielo dall'altra parte arriva in dissolvenza, in tanti secondi */
const VOLTA_FERMA = 4;

/** L'apertura con la stiva (43, §14): la vista della stiva che il gioco ha già (viste/stiva.webp), abbassata e
 *  fuori fuoco. `larga` e `bordo`: la tela su cui la si sfoca (tanti punti di immagine, e tanti di orlo ripetuto
 *  tutto intorno, perché possa inclinarsi e avvicinarsi senza scoprire il nero); `sfoca`: le due sfocature, in punti
 *  di quella tela (dodici e ventidue su un quadro largo 1920); `colore`: quanto colore resta. Poi la luce: dietro
 *  la visiera, senza il casco, e quando lui è quasi a terra. `vicino`: l'ingrandimento da fermo (la vista ha ai
 *  lati due fasce scure, le pareti: restano fuori dal quadro); `cade`: dove arriva il quadro su «Il pavimento si
 *  avvicina» (si avvicina, si inclina di tanti gradi, sale di tanti punti su 1920); `spinta`: la caduta parte piano
 *  e prende velocità. */
const STIVA = { larga: 480, bordo: 72, sfoca: [3.0, 5.5], colore: 0.8, visiera: 0.56, luce: 0.72, giu: 0.42, vicino: 1.18, cade: { vicino: 1.64, ruota: 11, sale: 150 }, spinta: 1.6 };

/** La vista della stiva fuori fuoco: due sfocature gaussiane fatte qui, punto per punto (il `filter` del canvas in
 *  WebKitGTK non c'è), con il colore un poco spento. Si fa una volta, alla preparazione. */
function fuoriFuoco(img: HTMLImageElement): Sfocate | null {
  const S = STIVA;
  const w = S.larga, h = Math.round((img.naturalHeight / img.naturalWidth) * w), b = S.bordo;
  const piccola = document.createElement("canvas");
  piccola.width = w;
  piccola.height = h;
  const gp = piccola.getContext("2d", { willReadFrequently: true });
  if (!gp) return null;
  gp.drawImage(img, 0, 0, w, h);
  const d = gp.getImageData(0, 0, w, h).data;
  // con il suo orlo: i punti di fuori ripetono quelli del bordo
  const W = w + 2 * b, H = h + 2 * b;
  const base = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) {
    const sy = Math.min(h - 1, Math.max(0, y - b));
    for (let x = 0; x < W; x++) {
      const i = (sy * w + Math.min(w - 1, Math.max(0, x - b))) * 4, o = (y * W + x) * 3;
      const grigio = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      for (let c = 0; c < 3; c++) base[o + c] = grigio + (d[i + c] - grigio) * S.colore;
    }
  }
  const sfoca = (sigma: number): HTMLCanvasElement => {
    const r = Math.ceil(sigma * 3);
    const pesi = new Float32Array(2 * r + 1);
    let somma = 0;
    for (let k = -r; k <= r; k++) somma += pesi[k + r] = Math.exp(-(k * k) / (2 * sigma * sigma));
    for (let k = 0; k < pesi.length; k++) pesi[k] /= somma;
    const passata = (da: Float32Array, a: Float32Array, dx: number, dy: number) => {
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          let v0 = 0, v1 = 0, v2 = 0;
          for (let k = -r; k <= r; k++) {
            const i = (Math.min(H - 1, Math.max(0, y + k * dy)) * W + Math.min(W - 1, Math.max(0, x + k * dx))) * 3, p = pesi[k + r];
            v0 += da[i] * p;
            v1 += da[i + 1] * p;
            v2 += da[i + 2] * p;
          }
          const o = (y * W + x) * 3;
          a[o] = v0;
          a[o + 1] = v1;
          a[o + 2] = v2;
        }
      }
    };
    const uno = new Float32Array(base.length), due = new Float32Array(base.length);
    passata(base, uno, 1, 0);
    passata(uno, due, 0, 1);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const fuori = g.createImageData(W, H);
    for (let i = 0, j = 0; i < due.length; i += 3, j += 4) {
      fuori.data[j] = due[i];
      fuori.data[j + 1] = due[i + 1];
      fuori.data[j + 2] = due[i + 2];
      fuori.data[j + 3] = 255;
    }
    g.putImageData(fuori, 0, 0);
    return c;
  };
  return { lieve: sfoca(S.sfoca[0]), forte: sfoca(S.sfoca[1]) };
}

/** La stiva con gli occhi di lui, all'istante t: sale dal nero; dietro la visiera è più buia, e si alza quando il
 *  casco viene via; lui sta in piedi a fatica, e il quadro dondola appena; su «Il pavimento si avvicina» si
 *  inclina e scende verso la griglia, più buio e più sfocato; su «Dormo» si spegne. Con il movimento ridotto resta
 *  ferma, e si spegne soltanto. */
function disegnaStiva(g: CanvasRenderingContext2D, q: Area, img: Sfocate, mo: NonNullable<Momenti["stiva"]>, casco: number | null, t: number, fermo: boolean): void {
  const S = STIVA;
  const senzaCasco = casco === null ? 1 : morbido(fra(t, casco, casco + 0.7));
  const cala = mo.cade ? morbido(fra(t, mo.cade[0], mo.cade[1])) : 0;
  const buio = mo.buio ? morbido(fra(t, mo.buio[0], mo.buio[1])) : 0;
  const luce = morbido(fra(t, mo.sale[0], mo.sale[1])) * (S.visiera + (S.luce - S.visiera) * senzaCasco + (S.giu - S.luce) * cala) * (1 - buio);
  g.fillStyle = "#000";
  g.fillRect(q.x, q.y, q.w, q.h);
  if (luce <= 0.003) return;
  // la caduta: parte piano, prende velocità, e non si ferma su «Dormo»: continua nel buio
  let k = 0;
  if (mo.cade && !fermo) {
    const u = (t - mo.cade[0]) / (mo.cade[1] - mo.cade[0]);
    k = u <= 0 ? 0 : u < 1 ? Math.pow(u, S.spinta) : 1 + (u - 1) * S.spinta;
  }
  const punto = q.w / 1920;
  let dx = 0, dy = 0, ruota = 0;
  if (!fermo) {
    dx = (Math.sin(t * 0.83) * 9 + Math.sin(t * 0.37 + 1.3) * 6) * punto;
    dy = (Math.sin(t * 0.61 + 0.7) * 5 + Math.sin(t * 1.9) * 1.6) * punto;
    ruota = (Math.sin(t * 0.47 + 2.1) * 0.45 * Math.PI) / 180;
    // il capo che si muove quando il casco viene via
    if (casco !== null) {
      const c = fra(t, casco - 0.15, casco + 1.2);
      dy -= Math.sin(Math.PI * c) * (1 - c) * 26 * punto;
    }
  }
  const vicino = S.vicino + (S.cade.vicino - S.vicino) * k;
  const f = q.w / S.larga;
  const lw = img.lieve.width * f, lh = img.lieve.height * f;
  const forte = Math.max(0, Math.min(1, k));
  g.save();
  g.beginPath();
  g.rect(q.x, q.y, q.w, q.h);
  g.clip();
  g.translate(q.x + q.w / 2 + dx, q.y + q.h / 2 + dy - S.cade.sale * k * punto);
  g.rotate(ruota + (S.cade.ruota * k * Math.PI) / 180);
  g.scale(vicino, vicino);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  if (forte < 1) g.drawImage(img.lieve, -lw / 2, -lh / 2, lw, lh);
  if (forte > 0) {
    g.globalAlpha = forte;
    g.drawImage(img.forte, -lw / 2, -lh / 2, lw, lh);
    g.globalAlpha = 1;
  }
  g.restore();
  // la vignetta: un'ellisse larga quanto il quadro, più buia verso i bordi
  g.save();
  g.beginPath();
  g.rect(q.x, q.y, q.w, q.h);
  g.clip();
  g.translate(q.x + q.w / 2, q.y + q.h / 2);
  g.scale(q.w / 2, q.h / 2);
  const ombra = g.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2);
  for (const [dove, quanto] of [[0, 1], [0.48, 1], [0.6, 0.948], [0.75, 0.868], [0.9, 0.773], [1, 0.7], [1.15, 0.578], [1.3, 0.441], [Math.SQRT2, 0.38]]) {
    const v = Math.round(255 * quanto);
    ombra.addColorStop(dove / Math.SQRT2, `rgb(${v},${v},${v})`);
  }
  g.globalCompositeOperation = "multiply";
  g.fillStyle = ombra;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
  // la luce
  g.fillStyle = `rgba(0,0,0,${(1 - luce).toFixed(3)})`;
  g.fillRect(q.x, q.y, q.w, q.h);
}

/** L'airlock 3D in prima persona (una sola tuta rimasta): dietro la visiera del casco con respiro appannato,
 *  doppio scatto sui fermi, sfilamento fisico del casco verso l'alto con sbuffo d'aria fredda su «Mi strappo il
 *  casco», e caduta 3D POV verso la griglia metallica del pavimento con offuscamento e palpebre pesanti su
 *  «Il pavimento si avvicina. Dormo.». */
function disegnaAirlock(
  g: CanvasRenderingContext2D,
  q: Area,
  air: NonNullable<Immagini["airlock"]>,
  mo: NonNullable<Momenti["stiva"]>,
  fermi: readonly number[],
  casco: number | null,
  t: number,
  fermo: boolean,
): void {
  const sfila = casco === null ? 1 : morbido(fra(t, casco, casco + 0.88));
  const cala = mo.cade ? fra(t, mo.cade[0], mo.cade[1]) : 0;
  const calaM = morbido(cala);
  const buio = mo.buio ? morbido(fra(t, mo.buio[0], mo.buio[1])) : 0;
  const entra = morbido(fra(t, mo.sale[0], mo.sale[1]));
  // Dietro la visiera è appena più scuro e chiuso; sfilato il casco l'airlock si apre limpido, poi cala nel buio
  const visieraBuio = 0.72 + 0.28 * sfila;
  const luce = entra * visieraBuio * (1 - 0.55 * calaM) * (1 - buio);

  g.fillStyle = "#000";
  g.fillRect(q.x, q.y, q.w, q.h);
  if (luce <= 0.003) return;

  const punto = q.w / 1920;
  // Micro-respiro in piedi + sussulto sui due fermi + strappo verso l'alto quando toglie il casco
  // (si attenua dolcemente all'inizio della caduta così non c'è mai uno scatto nel passaggio alla sequenza 3D!)
  const attResp = 1 - morbido(fra(cala, 0, 0.22));
  let dx = 0, dy = 0, ruota = 0;
  const zoom = 1 + 0.03 * attResp;
  if (!fermo && attResp > 0.002) {
    dx = (Math.sin(t * 0.9) * 5.5 + Math.sin(t * 0.42 + 1.1) * 4) * punto * attResp;
    dy = (Math.sin(t * 0.65 + 0.5) * 4.5 + Math.sin(t * 2.1) * 1.4) * punto * attResp;
    ruota = ((Math.sin(t * 0.52 + 1.7) * 0.35 * Math.PI) / 180) * attResp;
    // Doppio scatto fisico sui due fermi del casco
    for (let i = 0; i < fermi.length; i++) {
      const f = fra(t, fermi[i], fermi[i] + 0.28);
      if (f > 0 && f < 1) {
        const scatto = Math.sin(Math.PI * f) * (1 - f);
        dx += (i === 0 ? -10 : 10) * scatto * punto * attResp;
        ruota += (((i === 0 ? -0.9 : 0.9) * scatto * Math.PI) / 180) * attResp;
      }
    }
    // Strappo deciso verso l'alto quando toglie il casco + leggero respiro di sollievo
    if (casco !== null) {
      const c = fra(t, casco - 0.08, casco + 1.15);
      if (c > 0 && c < 1) {
        dy -= Math.sin(Math.PI * c) * Math.pow(1 - c, 0.7) * 34 * punto * attResp;
        ruota += ((Math.sin(Math.PI * c * 1.4) * 1.4 * (1 - c) * Math.PI) / 180) * attResp;
      }
    }
  }

  g.save();
  g.beginPath();
  g.rect(q.x, q.y, q.w, q.h);
  g.clip();

  // 1. Immagine base 3D o sequenza 3D POV della caduta verso la griglia metallica
  const haCaduta = air.caduta.length > 0;
  if (cala > 0.001 && !fermo && haCaduta) {
    const posF = cala * (air.caduta.length - 1);
    const i0 = Math.min(air.caduta.length - 1, Math.max(0, Math.floor(posF)));
    const i1 = Math.min(air.caduta.length - 1, i0 + 1);
    const frac = posF - i0;
    const disegnaCaduta = (x: number, y: number, w: number, h: number) => {
      g.drawImage(air.caduta[i0], x, y, w, h);
      if (i1 !== i0 && frac > 0.01) {
        const prev = g.globalAlpha;
        g.globalAlpha = prev * frac;
        g.drawImage(air.caduta[i1], x, y, w, h);
        g.globalAlpha = prev;
      }
    };
    g.save();
    g.translate(q.x + q.w / 2 + dx, q.y + q.h / 2 + dy);
    g.rotate(ruota);
    g.scale(zoom, zoom);
    disegnaCaduta(-q.w / 2, -q.h / 2, q.w, q.h);
    g.restore();
    // Offuscamento visivo crescente man mano che William sviene sulla griglia
    const off = morbido(fra(cala, 0.12, 0.95));
    if (off > 0.01) {
      g.save();
      g.globalAlpha = Math.min(0.88, off * 0.85);
      g.filter = `blur(${(off * 10 * punto).toFixed(1)}px)`;
      disegnaCaduta(q.x - 16 * punto, q.y - 10 * punto, q.w + 32 * punto, q.h + 20 * punto);
      g.restore();
    }
  } else {
    // In piedi nell'airlock (o caduta di ripiego con zoom/rotazione se la sequenza non è ancora presente)
    const kC = fermo ? 0 : Math.pow(cala, 1.6);
    const sc = zoom + kC * 0.42;
    g.save();
    g.translate(q.x + q.w / 2 + dx, q.y + q.h / 2 + dy - kC * 120 * punto);
    g.rotate(ruota + (kC * 16 * Math.PI) / 180);
    g.scale(sc, sc);
    g.drawImage(air.base, -q.w / 2, -q.h / 2, q.w, q.h);
    // Lieve sfocatura da fatica dietro la visiera che si schiarisce quando toglie il casco, poi torna forte nella caduta
    const sf = Math.max((1 - sfila) * 0.24, kC * 0.92);
    if (sf > 0.005) {
      g.globalAlpha = sf;
      g.drawImage(air.offuscata, -q.w / 2, -q.h / 2, q.w, q.h);
      g.globalAlpha = 1;
    }
    g.restore();
  }

  // 2. Effetto visiera e sfilamento fisico del casco verso l'alto (Punto 2!)
  if (sfila < 0.998) {
    const al = 1 - sfila;
    // Il casco si solleva appena sui due fermi, poi viene strappato via verso l'alto fuori dal quadro
    let solleva = 0;
    for (const f0 of fermi) solleva += morbido(fra(t, f0, f0 + 0.25)) * 0.022;
    const offY = -(solleva + Math.pow(sfila, 1.45) * 1.18) * q.h;

    g.save();
    g.translate(0, offY);

    // Ritaglia tinta, riflesso, condensa e guarnizione interna SOPRA il profilo curvo della ghiera inferiore del casco,
    // così mentre il casco si sfila verso l'alto sotto il bordo curvo emerge subito l'aria limpida della stiva (zero bande!)
    g.save();
    g.beginPath();
    g.moveTo(q.x - 40, q.y - q.h * 0.5);
    g.lineTo(q.x + q.w + 40, q.y - q.h * 0.5);
    g.lineTo(q.x + q.w + 40, q.y + q.h * 0.88);
    g.quadraticCurveTo(q.x + q.w * 0.5, q.y + q.h * 1.01, q.x - 40, q.y + q.h * 0.88);
    g.closePath();
    g.clip();

    // Leggera tinta fredda del policarbonato + riflesso curvo alto a sinistra della visiera
    g.fillStyle = `rgba(10,20,28,${(0.24 * al).toFixed(3)})`;
    g.fillRect(q.x, q.y - q.h * 0.2, q.w, q.h * 1.3);
    const rif = g.createRadialGradient(q.x + q.w * 0.24, q.y + q.h * 0.16, q.h * 0.05, q.x + q.w * 0.28, q.y + q.h * 0.22, q.w * 0.42);
    rif.addColorStop(0, `rgba(180,218,245,${(0.12 * al).toFixed(3)})`);
    rif.addColorStop(0.55, `rgba(140,190,220,${(0.03 * al).toFixed(3)})`);
    rif.addColorStop(1, "rgba(140,190,220,0)");
    g.fillStyle = rif;
    g.fillRect(q.x, q.y, q.w, q.h * 1.1);

    // Condensa del respiro affannoso in basso sulla visiera (pulsa con il respiro prima dello strappo!)
    const resp = 0.55 + 0.45 * Math.sin(t * 2.7);
    const neb = g.createRadialGradient(q.x + q.w * 0.5, q.y + q.h * 1.02, q.h * 0.06, q.x + q.w * 0.5, q.y + q.h * 0.96, q.w * 0.34);
    neb.addColorStop(0, `rgba(205,222,235,${(0.24 * resp * al).toFixed(3)})`);
    neb.addColorStop(0.55, `rgba(185,206,222,${(0.08 * resp * al).toFixed(3)})`);
    neb.addColorStop(1, "rgba(185,206,222,0)");
    g.fillStyle = neb;
    g.fillRect(q.x, q.y, q.w, q.h * 1.1);

    // Cornice sagomata interna del casco (guarnizione scura sfocata: fronte e guance!)
    const cx = q.x + q.w * 0.5, cy = q.y + q.h * 0.47;
    g.save();
    g.translate(cx, cy);
    g.scale(q.w * 0.52, q.h * 0.54);
    const bordo = g.createRadialGradient(0, 0.03, 0.72, 0, 0.03, 1.08);
    bordo.addColorStop(0, "rgba(2,4,7,0)");
    bordo.addColorStop(0.62, `rgba(3,5,8,${(0.24 * al).toFixed(3)})`);
    bordo.addColorStop(0.84, `rgba(2,4,6,${(0.86 * al).toFixed(3)})`);
    bordo.addColorStop(1, `rgba(1,2,4,${(0.98 * al).toFixed(3)})`);
    g.fillStyle = bordo;
    g.fillRect(-1.2, -1.2, 2.4, 2.4);
    g.restore();
    g.restore();

    // Collare / mentoniera fisica del casco: resta opaco e solido mentre sale via dal campo visivo!
    const alSolido = Math.min(1, 1 - Math.pow(sfila, 3.2));
    const collare = g.createLinearGradient(0, q.y + q.h * 0.83, 0, q.y + q.h * 1.12);
    collare.addColorStop(0, `rgba(5,8,12,${(0.98 * alSolido).toFixed(3)})`);
    collare.addColorStop(0.65, `rgba(12,16,22,${(0.99 * alSolido).toFixed(3)})`);
    collare.addColorStop(1, `rgba(3,5,8,${(0.96 * alSolido).toFixed(3)})`);
    g.fillStyle = collare;
    g.beginPath();
    g.moveTo(q.x - 30, q.y + q.h * 0.835);
    g.quadraticCurveTo(q.x + q.w * 0.5, q.y + q.h * 0.96, q.x + q.w + 30, q.y + q.h * 0.835);
    g.lineTo(q.x + q.w + 30, q.y + q.h * 1.02);
    g.quadraticCurveTo(q.x + q.w * 0.5, q.y + q.h * 1.15, q.x - 30, q.y + q.h * 1.02);
    g.closePath();
    g.fill();
    // Riflesso metallico sottile sul bordo interno della guarnizione della visiera e sull'anello del collo
    g.strokeStyle = `rgba(130,158,180,${(0.36 * alSolido).toFixed(3)})`;
    g.lineWidth = Math.max(2, 4.5 * punto);
    g.beginPath();
    g.moveTo(q.x - 10, q.y + q.h * 0.848);
    g.quadraticCurveTo(q.x + q.w * 0.5, q.y + q.h * 0.965, q.x + q.w + 10, q.y + q.h * 0.848);
    g.stroke();
    g.strokeStyle = `rgba(95,118,136,${(0.28 * alSolido).toFixed(3)})`;
    g.lineWidth = Math.max(2, 3.5 * punto);
    g.beginPath();
    g.moveTo(q.x - 10, q.y + q.h * 1.01);
    g.quadraticCurveTo(q.x + q.w * 0.5, q.y + q.h * 1.135, q.x + q.w + 10, q.y + q.h * 1.01);
    g.stroke();

    g.restore();
  }

  // 2b. Breve sbuffo d'aria fredda / condensa che si dirada appena strappato il casco
  if (casco !== null) {
    const p = fra(t, casco + 0.05, casco + 1.05);
    if (p > 0 && p < 1) {
      const puff = Math.sin(Math.PI * p) * (1 - p * 0.45);
      const gr = g.createRadialGradient(q.x + q.w * 0.5, q.y + q.h * 0.6, q.h * 0.05, q.x + q.w * 0.5, q.y + q.h * 0.5, q.w * 0.58);
      gr.addColorStop(0, `rgba(210,232,248,${(0.16 * puff).toFixed(3)})`);
      gr.addColorStop(1, "rgba(210,232,248,0)");
      g.fillStyle = gr;
      g.fillRect(q.x, q.y, q.w, q.h);
    }
  }

  // 3. Visione a tunnel / palpebre pesanti che si chiudono durante la caduta su «Il pavimento si avvicina. Dormo.»
  const tun = morbido(fra(cala, 0.08, 0.96));
  const vGr = g.createRadialGradient(
    q.x + q.w * 0.5,
    q.y + q.h * 0.5,
    q.h * (0.34 - 0.24 * tun),
    q.x + q.w * 0.5,
    q.y + q.h * 0.5,
    q.w * (0.62 - 0.22 * tun),
  );
  vGr.addColorStop(0, "rgba(0,0,0,0)");
  vGr.addColorStop(0.68, `rgba(0,0,0,${(0.28 + 0.48 * tun).toFixed(3)})`);
  vGr.addColorStop(1, `rgba(0,0,0,${(0.68 + 0.30 * tun).toFixed(3)})`);
  g.fillStyle = vGr;
  g.fillRect(q.x, q.y, q.w, q.h);

  g.restore();

  // Oscuramento generale (entrata dal nero e spegnimento su «Dormo.»)
  if (luce < 0.999) {
    g.fillStyle = `rgba(0,0,0,${(1 - luce).toFixed(3)})`;
    g.fillRect(q.x, q.y, q.w, q.h);
  }
}

const NOMI: Record<Ripresa, string> = {
  nero: "nel nero",
  risveglio: "il risveglio",
  oblo: "l’oblò vuoto",
  muso: "il muso",
  sola: "la nave sola",
  pugno: "il pugno e il seme",
  plancia: "la plancia",
  ripiano: "il ripiano",
  radio: "la radio",
  comandi: "i comandi",
  partenza: "la partenza",
  reattore: "il reattore",
  accordo: "a tempo",
  luci: "le due luci",
  mani: "le mani",
  scanner: "lo scanner",
  radar: "il radar",
  visore: "il visore",
  palmo: "il palmo",
  finestra: "l’aria",
  vuota: "la stiva",
  arnese: "il risuonatore",
  margine: "il margine",
  notte: "la notte",
  assente: "il cielo vuoto",
  vendute: "le voci vendute",
  affare: "l’affare",
  cassetto: "il cassetto",
  teca: "la teca",
  zero: "l’aria a zero",
  siede: "seduto",
  groviglio: "il groviglio",
  incide: "le due lettere",
  grembo: "le mani in grembo",
  placca: "la placca",
  fuga: "la fuga",
  faro: "il faro",
  lettere: "le lettere",
  registro: "il registro",
};
const COLORI: Record<Ripresa, string> = {
  nero: "#7d8a8c",
  risveglio: "#9fb6d9",
  oblo: "#5fd4dc",
  muso: "#f2c46d",
  sola: "#f2a03d",
  pugno: "#6be38a",
  plancia: "#9fb6d9",
  ripiano: "#8bf0a2",
  radio: "#f2c46d",
  comandi: "#5fd4dc",
  partenza: "#f2a03d",
  reattore: "#f2a03d",
  accordo: "#8bf0a2",
  luci: "#f2c46d",
  mani: "#9fb6d9",
  scanner: "#e6eae8",
  radar: "#6be38a",
  visore: "#f2a03d",
  palmo: "#9fb6d9",
  finestra: "#5fd4dc",
  vuota: "#f2c46d",
  arnese: "#5fd4dc",
  margine: "#6be38a",
  notte: "#5fd4dc",
  assente: "#9fb6d9",
  vendute: "#5fd4dc",
  affare: "#6be38a",
  cassetto: "#f2c46d",
  teca: "#8bf0a2",
  zero: "#ff6a52",
  siede: "#9fb6d9",
  groviglio: "#5fd4dc",
  incide: "#f2c46d",
  grembo: "#9fb6d9",
  placca: "#e6eae8",
  fuga: "#9fb6d9",
  faro: "#f2a03d",
  lettere: "#e6eae8",
  registro: "#e6eae8",
};

const preferisceMenoMovimento = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const caso = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Un cammino a velocità costante che parte da fermo senza strappo: il primo tratto (`a`) accelera, poi va diritto. */
const avvio = (u: number, a = 0.12) => (u < a ? (u * u) / (2 * a) : u - a / 2) / (1 - a / 2);
/** le inquadrature dentro la plancia 3D; senza di lei quelle che la plancia dipinta non ha si vedono da un'altra */
const INTERNI = { risveglio: "risveglio", oblo: "oblo", plancia: "plancia", radio: "radio", comandi: "comandi", reattore: "comandi", luci: "plancia", scanner: "oblo", radar: "oblo", finestra: "plancia" } as const satisfies Partial<Record<Ripresa, Interno>>;
const eInterno = (r: Ripresa): r is keyof typeof INTERNI => r in INTERNI;
const dipinta = (r: keyof typeof INTERNI): Interno => INTERNI[r];
/** «La prima nota»: quanto è abbassata la luce della stanza quando il seme e il reattore si mettono a tempo */
const PENOMBRA = 0.2;
/** «Due lettere»: le inquadrature che stanno sulla tela (la fuga è del motore dello spazio) */
const DUE_SULLA_TELA: readonly Ripresa[] = ["zero", "siede", "groviglio", "incide", "grembo", "placca", "faro", "lettere"];

export default function Finale({
  battute,
  revisione = false,
  onFine,
  onRinuncia,
  ridotto,
  grana = "mossa",
  voce = false,
  computer,
  scritte = false,
  pellicola = true,
  sottotitoli = false,
  leggera = false,
  carattere,
  testoGrande = false,
  apertura = "nero",
  chiusa = "carta",
  titoliDiProva = 0,
  aria = 34,
}: {
  /** le frasi del finale di questa partita, come il motore le ha stampate (frasi.ts, `battuteDelTesto`) */
  battute: readonly Battuta[];
  revisione?: boolean;
  /** la scena è finita (o è stata saltata fino in fondo): i titoli di coda */
  onFine?: () => void;
  /** la scena non si può vedere (niente WebGL2, un'immagine che manca, la scheda video che si perde): chi l'ha
   *  aperta la toglie, e il finale resta com'è sempre stato, nel diario. Se non c'è, vale `onFine` */
  onRinuncia?: () => void;
  ridotto?: boolean;
  grana?: Grana;
  /** la voce si sente (il suono c'è e il parlato non è a zero): allora le frasi non compaiono. Senza voce (la
   *  revisione nel browser, il parlato a zero) le frasi ci sono, e restano il tempo che serve a leggerle */
  voce?: boolean;
  /** il computer di bordo si sente (il suono c'è e il parlato non è a zero): dice la riga del registro, come nel
   *  gioco, anche dove la voce di William non c'è. Se non è detto, va con la voce */
  computer?: boolean;
  /** le parole della voce compaiono anche scritte («Sottotitoli delle cinematiche» nelle Opzioni) */
  scritte?: boolean;
  /** l'effetto pellicola (scheda Grafica) */
  pellicola?: boolean;
  /** le didascalie dei suoni («Sottotitoli delle cinematiche» nelle Opzioni, o il suono che non c'è) */
  sottotitoli?: boolean;
  /** la scheda «Grafica» è su «leggera» o «essenziale»: lo spazio si disegna a metà risoluzione */
  leggera?: boolean;
  /** il carattere e il testo grande delle Opzioni, per le frasi che si leggono */
  carattere?: string;
  testoGrande?: boolean;
  /** come si apre: nel nero (di base), o con la stiva fuori fuoco */
  apertura?: Apertura;
  /** come si chiude: sulla pagina del registro (di base), poi `onFine` porta ai titoli di coda; o sulle stelle,
   *  e allora i titoli salgono qui dentro, sul cielo della scena, e `onFine` arriva quando sono finiti anche loro */
  chiusa?: Chiusa;
  /** nella revisione, con la chiusa sulle stelle: quanti secondi di titoli di coda stanno sulla barra, dopo la scena */
  titoliDiProva?: number;
  /** «Mani vuote»: l'aria che restava nella tuta alla fine di questa partita (0–100), per la cifra sul visore */
  aria?: number;
}) {
  const film = useRef<PellicolaViva>(null);
  const schermo = useRef<HTMLDivElement>(null);
  const spazio = useRef<HTMLCanvasElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const strato = useRef<HTMLDivElement>(null);
  const motore = useRef<Scala | null>(null);
  const immagini = useRef<Immagini | null>(null);
  const testi = useRef<(HTMLDivElement | null)[]>([]);
  const suono = useRef<HTMLDivElement>(null);
  const salta = useRef<HTMLDivElement>(null);
  const annuncio = useRef<HTMLDivElement>(null);
  const nastro = useRef<TitoliVivi>(null);
  /** «Due lettere»: una tela di lavoro, per la luce del faro */
  const buio = useRef<HTMLCanvasElement | null>(null);
  const alBuio = () => (buio.current ??= document.createElement("canvas"));

  const [opzioni, setOpzioni] = useState<Opzioni>(() => ({ ridotto: ridotto ?? preferisceMenoMovimento(), sottotitoli: revisione || sottotitoli, ridotta: leggera, voce, computer: computer ?? voce, scritte }));
  const ariaRef = useRef(aria);
  ariaRef.current = aria;
  const opz = useRef(opzioni);
  opz.current = opzioni;
  useSchermoAcceso();
  useEffect(() => {
    if (revisione) return;
    const pc = computer ?? voce;
    setOpzioni((o) => (o.voce === voce && o.computer === pc && o.scritte === scritte && o.sottotitoli === sottotitoli && o.ridotta === leggera ? o : { ...o, voce, computer: pc, scritte, sottotitoli, ridotta: leggera }));
  }, [revisione, voce, computer, scritte, sottotitoli, leggera]);

  // la regia: con la voce i tempi sono i suoi; senza, ogni frase resta quanto serve a leggerla
  const R = useMemo(() => regia(battute, { voce: opzioni.voce, computer: opzioni.computer, apertura, chiusa }), [battute, opzioni.voce, opzioni.computer, apertura, chiusa]);
  const reg = useRef<Regia>(R);
  reg.current = R;
  // le scritte della banda in basso: una per frase; la riga del registro, una per pezzo (una frase per volta, con la penna)
  const inBasso = useMemo(() => scritteInBasso(R), [R]);
  const basso = useRef<Scritta[]>(inBasso);
  basso.current = inBasso;
  // oltre la fine della scena, con la chiusa sulle stelle (o carta-stelle): nel gioco i titoli di coda vanno con il
  // loro orologio, finché non finiscono; nella revisione sono tanti secondi in più sulla barra
  const titoliSulCielo = chiusa === "stelle" || chiusa === "carta-stelle";
  const coda = titoliSulCielo ? (revisione ? Math.max(0, titoliDiProva) : Infinity) : 0;
  const oltre = useRef(coda);
  oltre.current = coda;
  const totale = R.durata + (Number.isFinite(coda) ? coda : 0);
  const [inTitoli, setInTitoli] = useState(false);
  const neiTitoli = useRef(false);

  // nello sviluppo, &da=150 la fa partire da quel secondo
  const tempo = useRef(import.meta.env.DEV ? Math.max(0, Math.min(totale, Number(new URLSearchParams(location.search).get("da")) || 0)) : 0);
  const pausa = useRef(false);
  const finita = useRef(false);
  const [pronta, setPronta] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [mostrato, setMostrato] = useState(0);
  const [inPausa, setInPausa] = useState(false);
  const [fps, setFps] = useState<string>("");

  // i fotogrammi del pugno (in «Mani vuote», dei due guanti; in «Doppio fondo», anche del cassetto) decodificati poco prima che servano (decodificarli tutti
  // terrebbe 750 MB, e allungherebbe il nero prima della scena), e lasciati dopo
  const pronti = useRef(new Map<number, ImageBitmap>());
  const inArrivo = useRef(new Set<number>());
  /** i fotogrammi che non si sono lasciati decodificare: non si chiedono più, si disegnano dall'immagine */
  const guasti = useRef(new WeakSet<HTMLImageElement>());
  const finestra = useRef<[number, number]>([1, 0]);
  const tieni = useCallback((da: number, a: number, film?: HTMLImageElement[]) => {
    finestra.current = [da, a];
    for (const [i, b] of pronti.current) {
      if (i < da || i > a) {
        b.close();
        pronti.current.delete(i);
      }
    }
    if (!film || typeof createImageBitmap !== "function") return;
    // uno nuovo per fotogramma dello schermo, il più vicino per primo: chiesti tutti insieme quando la finestra si
    // apre (37 per il pugno) fermavano l'immagine per quasi due decimi di secondo, una volta per scena (misurato
    // nell'eseguibile: documento 43, §28). La finestra si apre con secondi di anticipo, e il film più svelto (il
    // pugno, 30 fotogrammi al secondo) ne chiede uno ogni due fotogrammi dello schermo: uno alla volta basta
    for (let i = da; i <= a; i++) {
      const quadro = film[i];
      if (pronti.current.has(i) || inArrivo.current.has(i) || !quadro || guasti.current.has(quadro)) continue;
      inArrivo.current.add(i);
      createImageBitmap(quadro)
        .then((b) => {
          inArrivo.current.delete(i);
          if (i >= finestra.current[0] && i <= finestra.current[1] && !pronti.current.has(i)) pronti.current.set(i, b);
          else b.close();
        })
        .catch(() => {
          // uno che non riesce non deve fermare la fila dietro di sé
          inArrivo.current.delete(i);
          guasti.current.add(quadro);
        });
      break;
    }
  }, []);

  // Il motore grafico si spegne quando la scena se ne va davvero (come l'intro: un attimo dopo lo smontaggio, perché
  // nello sviluppo React smonta e rimonta subito, e il motore deve restare quello).
  const montata = useRef(false);
  useEffect(() => {
    montata.current = true;
    return () => {
      montata.current = false;
      setTimeout(() => {
        if (montata.current) return;
        motore.current?.distruggi();
        motore.current = null;
        tieni(1, 0);
      }, 0);
    };
  }, [tieni]);

  // ---- la preparazione: il motore, la nave, i cieli, le immagini ---------------------------
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const m = motore.current ?? new Scala(spazio.current!);
        motore.current = m;
        const immagine = (indirizzo: string) =>
          riprova(
            () =>
              new Promise<HTMLImageElement>((risolvi, rifiuta) => {
                const i = new Image();
                i.onload = () => risolvi(i);
                i.onerror = () => rifiuta(new Error(`Manca un'immagine del finale: ${indirizzo}`));
                i.src = indirizzo;
              }),
          );
        const intro = new URL("./intro/", location.href).href;
        const vivi = new URL("./finali/vivi/", location.href).href;
        // «Due lettere» non ha il risveglio: niente stiva, niente plancia
        const haDue = !!reg.current.momenti.due;
        const conStiva = apertura === "stiva" && !haDue;
        // l'airlock 3D con una sola tuta (e sequenza caduta POV); ripiego automatico sulla vecchia stiva 2D se manca
        const vistaAirlock = conStiva ? immagine(`${vivi}airlock-base.webp`).catch(() => null) : Promise.resolve(null);
        const vistaStiva = conStiva ? immagine(new URL("./viste/stiva.webp", location.href).href).catch(() => null) : Promise.resolve(null);
        const caricaCaduta = async (): Promise<HTMLImageElement[]> => {
          if (!conStiva) return [];
          try {
            const primo = await immagine(`${vivi}airlock-caduta/000.webp`);
            const rest = await Promise.all(
              Array.from({ length: CADUTA_FOTOGRAMMI - 1 }, (_, i) => immagine(`${vivi}airlock-caduta/${String(i + 1).padStart(3, "0")}.webp`)),
            );
            return [primo, ...rest];
          } catch {
            return [];
          }
        };
        // la luce del reattore sul ripiano serve solo alla «Prima nota»; se manca, il ripiano resta com'è
        const ambra = reg.current.momenti.reattore ? immagine(new URL("./finali/prima-nota/ripiano-ambra.webp", location.href).href).catch(() => null) : Promise.resolve(null);
        // in «Doppio fondo» il seme resta scuro: le immagini accese e il ripiano non servono
        const colSemeScuro = async (): Promise<ColSeme> => {
          const [manoSpenta, ...pugno] = await Promise.all([
            immagine(`${vivi}mano-spenta.webp`),
            ...Array.from({ length: FOTOGRAMMI }, (_, i) => immagine(`${vivi}pugno/${String(i).padStart(3, "0")}.webp`)),
          ]);
          return { manoSpenta, pugno, luci: null };
        };
        const colFondo = async (): Promise<Fondo> => {
          const qui = new URL("./finali/doppio-fondo/", location.href).href, piena = new URL("./finali/stiva-piena/", location.href).href;
          const [cassetto, tecaSpenta, tecaAccesa, arnese, margine, v1, v2, v3, ...film] = await Promise.all([
            ...["cassetto", "teca-spenta", "teca-accesa"].map((n) => immagine(`${qui}${n}.webp`)),
            ...["arnese", "margine", "arnese-1", "arnese-2", "arnese-3"].map((n) => immagine(`${piena}${n}.webp`)),
            ...Array.from({ length: CASSETTO.fotogrammi }, (_, i) => immagine(`${qui}cassetto/${String(i).padStart(3, "0")}.webp`)),
          ]);
          return { cassetto, tecaSpenta, tecaAccesa, arnese, margine, vene: [v1, v2, v3], film };
        };
        const colSeme = async (): Promise<ColSeme> => {
          const [manoSpenta, manoAccesa, ripianoSpento, ripianoAcceso, ...pugno] = await Promise.all([
            immagine(`${vivi}mano-spenta.webp`),
            immagine(`${vivi}mano-accesa.webp`),
            immagine(`${vivi}ripiano-spento.webp`),
            immagine(`${vivi}ripiano-acceso.webp`),
            ...Array.from({ length: FOTOGRAMMI }, (_, i) => immagine(`${vivi}pugno/${String(i).padStart(3, "0")}.webp`)),
          ]);
          return { manoSpenta, pugno, luci: { manoAccesa, ripianoSpento, ripianoAcceso } };
        };
        const aManiVuote = async (): Promise<Vuote> => {
          const qui = new URL("./finali/mani-vuote/", location.href).href;
          const [mani, casco, palmo, ...film] = await Promise.all([
            immagine(`${qui}mani.webp`),
            immagine(`${qui}casco.webp`),
            immagine(`${qui}palmo.webp`),
            ...Array.from({ length: MANI_FOTOGRAMMI }, (_, i) => immagine(`${qui}mani/${String(i).padStart(3, "0")}.webp`)),
          ]);
          return { mani, casco, palmo, film };
        };
        const conLaStivaPiena = async (): Promise<Piena> => {
          const qui = new URL("./finali/stiva-piena/", location.href).href;
          const [vuota, vuotaVoci, arnese, margine, notte, notteVoci, ...vene] = await Promise.all(
            ["vuota", "vuota-voci", "arnese", "margine", "piena", "piena-voci", "arnese-1", "arnese-2", "arnese-3"].map((n) => immagine(`${qui}${n}.webp`)),
          );
          return { vuota, vuotaVoci, arnese, margine, notte, notteVoci, vene };
        };
        const conDue = async (): Promise<Due> => {
          const R = reg.current, d = R.momenti.due!, qui = new URL("./finali/due-lettere/", location.href).href;
          const c = new Set(R.dette.map((x) => x.id));
          const S = d.scafo ? "-scafo" : "", luogo = d.scafo ? "scafo" : "dentro";
          const tre = (i: number) => String(i).padStart(3, "0");
          const [visore, posto, voci, placca, fredda, lettere, sole, groviglio, film] = await Promise.all([
            immagine(`${qui}visore${S}.webp`),
            immagine(`${qui}${luogo}.webp`),
            c.has("L2") ? immagine(`${qui}${luogo}-voci.webp`) : null,
            c.has("L12") ? immagine(`${qui}placca.webp`) : null,
            d.incise ? immagine(`${qui}fredda${S}.webp`) : null,
            d.incise ? immagine(`${qui}lettere-${c.has("L13") ? "nave" : "faro"}${S}.webp`) : null,
            d.incise ? immagine(`${qui}lettere-sole.webp`) : null,
            c.has("L5") ? Promise.all(Array.from({ length: GROVIGLIO }, (_, i) => immagine(`${qui}groviglio/${String(i).padStart(2, "0")}.webp`))) : [],
            d.incise ? Promise.all(Array.from({ length: LETTERE.fotogrammi }, (_, i) => immagine(`${qui}film${S}/${tre(i)}.webp`))) : [],
          ]);
          return { visore, luogo: posto, voci, placca, fredda, lettere, sole, groviglio, film };
        };
        // ogni finale carica solo le sue
        const haVuote = !!reg.current.momenti.mani, haPiena = !!reg.current.momenti.voci, haFondo = !!reg.current.momenti.fondo;
        const [, , hd, sfocata, seme, vuote, piena, fondo, due] = await Promise.all([
          m.carica(`${intro}nave/`),
          haDue ? undefined : m.caricaPlancia(`${intro}plancia/`).catch(() => undefined),
          immagine(`${intro}plancia-hd.webp`),
          immagine(`${intro}plancia-sfocata.webp`),
          haVuote || haPiena || haDue ? null : haFondo ? colSemeScuro() : colSeme(),
          haVuote ? aManiVuote() : null,
          haPiena ? conLaStivaPiena() : null,
          haFondo ? colFondo() : null,
          haDue ? conDue() : null,
        ]);
        const grandi = [
          hd,
          sfocata,
          ...(seme ? [seme.manoSpenta, ...(seme.luci ? [seme.luci.manoAccesa, seme.luci.ripianoSpento, seme.luci.ripianoAcceso] : [])] : []),
          ...(vuote ? [vuote.mani, vuote.casco, vuote.palmo] : []),
          ...(piena ? [piena.vuota, piena.vuotaVoci, piena.arnese, ...piena.vene, piena.margine, piena.notte, piena.notteVoci] : []),
          ...(fondo ? [fondo.arnese, ...fondo.vene, fondo.margine, fondo.cassetto, fondo.tecaSpenta, fondo.tecaAccesa] : []),
          ...(due ? [due.visore, due.luogo, due.voci, due.placca, due.fredda, due.lettere, due.sole].filter((x): x is HTMLImageElement => !!x) : []),
        ];
        // le immagini grandi decodificate prima, perché al loro stacco non fermino un fotogramma; con la finestra
        // nascosta la decodifica aspetta che torni visibile: si va avanti lo stesso
        const attesa = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
        await Promise.all(
          [...grandi, ...(seme ? [seme.pugno[0]] : []), ...(vuote ? [vuote.film[0]] : []), ...(fondo ? [fondo.film[0]] : []), ...(due?.film.length ? [due.film[0]] : []), ...(due?.groviglio.length ? [due.groviglio[0]] : [])].map((i) =>
            Promise.race([i.decode().catch(() => undefined), attesa(1500)]),
          ),
        );
        await Promise.race([Promise.all([document.fonts?.load("italic 300 40px Newsreader"), document.fonts?.load('600 40px "IBM Plex Mono"')]).catch(() => null), attesa(1500)]);
        // i cieli e le ombre della nave si calcolano adesso, e non al primo fotogramma di ogni stacco
        if (haDue) {
          if (reg.current.momenti.due?.fuso) m.prepara("fuga");
        } else {
          m.prepara("plancia");
          m.prepara("muso");
          m.prepara("sola");
          m.prepara("partenza");
        }
        const [airBase, stiva, caduta] = await Promise.all([vistaAirlock, vistaStiva, caricaCaduta()]);
        const ripianoAmbra = await ambra;
        if (ripianoAmbra) await Promise.race([ripianoAmbra.decode().catch(() => undefined), attesa(1500)]);
        const airOff = airBase ? fuoriFuoco(airBase)?.forte ?? null : null;
        immagini.current = {
          plancia: new PlanciaDelFinale({ hd, sfocata }),
          seme,
          vuote,
          piena,
          fondo,
          due,
          ripianoAmbra,
          stiva: stiva ? fuoriFuoco(stiva) : null,
          airlock: airBase && airOff ? { base: airBase, offuscata: airOff, caduta } : null,
        };
        // passano una volta nella scheda video adesso
        const g = tela.current?.getContext("2d");
        if (g) {
          for (const i of grandi) g.drawImage(i, 0, 0, 2, 2);
          g.clearRect(0, 0, 4, 4);
        }
        // nello sviluppo, per guardarci dentro dalla console e per ritoccare le inquadrature della nave
        if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__finale = { motore: m, regia: () => reg.current, MUSO, SOLA, PARTENZA, SOLE_NAVE };
        if (vivo) setPronta(true);
      } catch (e) {
        if (!vivo) return;
        setErrore(String(e instanceof Error ? e.message : e));
        // senza WebGL2 (o con le immagini che non si caricano) la scena non si può vedere: si rinuncia, e il
        // finale resta nel diario com'è sempre stato. Nella revisione resta il messaggio
        console.warn("[finale] si rinuncia:", e);
        if (!revisione) (onRinuncia ?? onFine)?.();
      }
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (motore.current) motore.current.riflessi = pellicola;
  }, [pellicola, pronta]);

  // il contesto WebGL perso a metà: la scena non si può più vedere. Si rinuncia: sotto c'è il finale scritto
  useEffect(() => {
    const c = spazio.current;
    if (!c || revisione) return;
    const perso = () => {
      if (finita.current) return;
      finita.current = true;
      console.warn("[finale] contesto WebGL perso: si rinuncia");
      (onRinuncia ?? onFine)?.();
    };
    c.addEventListener("webglcontextlost", perso);
    return () => c.removeEventListener("webglcontextlost", perso);
  }, [revisione, onFine, onRinuncia]);

  // ---- un fotogramma ------------------------------------------------------------------
  const fotogramma = useCallback(
    (vero: number) => {
      const o = opz.current;
      const R = reg.current;
      const p = schermo.current;
      if (!p || !R.tratti.length) return;
      // oltre la fine (la chiusa sulle stelle) la scena resta al suo ultimo istante: va avanti solo il cielo, con
      // la sua grana, e sopra salgono i titoli di coda
      const t = Math.min(vero, R.durata);
      const W = p.clientWidth, H = p.clientHeight;
      const fermo = o.ridotto;
      const tr = trattoA(R, t);
      const rip = tr.ripresa;
      const mo = R.momenti;
      const luce = luceDelTratto(tr, t);
      const dentro = t - tr.inizio;
      const m = motore.current;
      const I = immagini.current;
      // la chiusa sulle stelle (o carta-stelle): sotto la riga del registro c'è lo spazio profondo a 130° con la galassia
      const sulCielo = R.chiusa === "stelle" && rip === "registro";
      const cartaStelle = R.chiusa === "carta-stelle" && rip === "registro";
      const meta = cartaStelle ? metamorfosiA(mo, t) : 0;
      // (in «La prima nota» la partenza non si vede: il cielo della chiusa è lo stesso)
      const partenza = rip === "partenza" ? tr : sulCielo || cartaStelle ? (R.tratti.find((x) => x.ripresa === "partenza") ?? tr) : undefined;

      // 1. lo spazio (WebGL): fuori, la nave; dentro, quello che si vede dall'oblò (solo le stelle)
      let gl = false;
      let sfoca = 0;
      let interno: { q: Interno; stato: Stato; posa: ReturnType<typeof posa> } | null = null;
      if (m && rip === "muso") {
        m.quadro("muso", fermo ? 0 : dentro, { ridotta: o.ridotta, luce });
        gl = true;
      } else if (m && rip === "sola") {
        m.quadro("sola", fermo ? SOLA.in / 2 : dentro, { ridotta: o.ridotta, luce });
        gl = true;
      } else if (m && rip === "fuga" && mo.due) {
        // «Due lettere»: il fuso se ne va, sempre più in fretta; con il movimento ridotto passa in dissolvenza a dove arriva
        const f = mo.due.fuso;
        const u = f ? fra(t, f[0], f[1]) : 0;
        if (fermo && f) m.dissolvenza("fuga", 0, 0, morbido(fra(t, f[0], f[0] + 5)), { ridotta: o.ridotta, luce, fuso: 0 }, { ridotta: o.ridotta, luce, fuso: FUGA.fino * 0.6 });
        else m.quadro("fuga", dentro, { ridotta: o.ridotta, luce, fuso: FUGA.fino * Math.pow(u, 2.2) });
        gl = true;
      } else if (m && rip === "assente") {
        // «La stiva piena»: il cielo che si vedeva dietro il fuso nell'intro, senza il fuso
        m.quadro("plancia", fermo ? 0 : dentro, { ridotta: o.ridotta, luce, senzaFuso: true });
        gl = true;
      } else if (m && partenza) {
        const da = partenza.inizio, qui = vero - da;
        if (cartaStelle) {
          // Lo spazio profondo con il braccio della Via Lattea a 130° (dove finisce il giro di camera): la nave è già
          // lontana e fuori dal quadro, così la carta si dissolve direttamente sulle stelle e sulla galassia
          const tempi = { accende: 0, parte: 0, quieta: true, giro: VOLTA.gradi, scia: 0 };
          m.quadro("partenza", PARTENZA.dura + 25, { ridotta: o.ridotta, luce: 1, tempi });
        } else {
          // la camera che si volta: di quanto ha girato, e di quanto gira mentre l'otturatore è aperto
          const giro = fermo ? 0 : giroA(mo, t);
          const scia = fermo ? 0 : giroA(mo, t + POSA / 2) - giroA(mo, t - POSA / 2);
          const tempi = { accende: (mo.braci ?? da + PARTENZA.accende) - da, parte: (mo.parte ?? da + PARTENZA.parte) - da, quieta: fermo, giro, scia };
          // con il movimento ridotto i reattori si accendono lo stesso (è una luce); poi la nave, invece di andare,
          // passa in dissolvenza a metà del suo viaggio, ferma; e la camera, invece di voltarsi, passa in dissolvenza
          // al cielo dall'altra parte
          if (fermo && qui >= tempi.parte) {
            const ferma = tempi.parte + PARTENZA.dura * META_DEL_VIAGGIO;
            const voltata = mo.volta ? morbido(fra(t, mo.volta[0], mo.volta[0] + VOLTA_FERMA)) : 0;
            const alle = { ridotta: o.ridotta, luce, tempi: { ...tempi, giro: VOLTA.gradi } };
            if (voltata >= 1) m.quadro("partenza", ferma, alle);
            else if (voltata > 0) m.dissolvenza("partenza", ferma, ferma, voltata, { ridotta: o.ridotta, luce, tempi }, alle);
            else m.dissolvenza("partenza", tempi.parte, ferma, morbido(fra(qui, tempi.parte, tempi.parte + 5)), { ridotta: o.ridotta, luce, tempi });
          } else m.quadro("partenza", qui, { ridotta: o.ridotta, luce, tempi });
        }
        gl = true;
      } else if (eInterno(rip)) {
        const k = fermo ? 0.5 : fra(t, tr.inizio, tr.fine);
        const ps = posa(dipinta(rip), k);
        // il risveglio: la plancia viene a fuoco mentre sale dal nero
        const fuoco = rip === "risveglio" ? morbido(fra(dentro, 0.8, 4.8)) : 1;
        const acceso = (quando: number | null, in_: number) => (quando === null ? 0 : fra(t, quando, quando + in_));
        // «La prima nota»: le luci della plancia che si spengono
        const spente = rip === "luci" ? mo.spengono.map((x) => fra(t, x, x + SPEGNE.dura)) : undefined;
        interno = {
          q: dipinta(rip),
          posa: ps,
          stato: {
            t,
            fuoco,
            seme: battito(mo, t),
            mensola: battito(mo, t),
            radio: radioA(mo, t),
            colonne: acceso(mo.sblocco, 0.9),
            grafici: acceso(mo.rimetto, 0.9),
            motore: acceso(mo.spinta, 1.3),
            asse: mo.rimetto === null ? -1 : t - mo.rimetto,
            ridotto: fermo,
          },
        };
        if (m?.haPlancia3D) {
          m.quadroPlancia3DFinale(
            {
              ripresa: rip,
              k,
              t,
              fuoco,
              seme: interno.stato.seme,
              mensola: interno.stato.mensola,
              radio: interno.stato.radio,
              colonne: interno.stato.colonne,
              bio: acceso(mo.sblocco !== null ? mo.sblocco + 0.75 : null, 0.85),
              grafici: interno.stato.grafici,
              motore: interno.stato.motore,
              asse: interno.stato.asse,
              onda: ondaA(mo, t),
              spente,
              memoria: !!mo.mani && t >= mo.mani[0],
              ridotta: o.ridotta,
              ridotto: fermo,
            },
            PIENO,
            { ridotta: o.ridotta, luce, grana: true, vignetta: true },
          );
          gl = true;
          interno = null; // la plancia 3D disegna tutto su WebGL2, la tela 2D resta nascosta
        } else if (m) {
          const ottica = otticaOblo(ps, W, H);
          if (ottica.ritaglio && ottica.ritaglio[2] > 0.002 && ottica.ritaglio[3] > 0.002) {
            // il nero delle dissolvenze lo mette la tela, sopra: qui la vista è piena
            m.quadro("plancia", dentro, { ridotta: o.ridotta, ottica, senzaFuso: true, grana: false, vignetta: false, riflessi: false });
            gl = true;
            sfoca = (1 - fuoco) * 8 * (H / 1080);
          }
        }
      }
      const sp = spazio.current;
      if (sp) {
        sp.style.visibility = gl ? "visible" : "hidden";
        const filtro = sfoca > 0.2 ? `blur(${sfoca.toFixed(1)}px)` : "";
        if (sp.style.filter !== filtro) sp.style.filter = filtro;
      }

      // 2. la tela: la plancia (solo se ripiego 2D), la mano, il ripiano, la pagina del registro, l'airlock 3D
      const cv = tela.current;
      const stiva = rip === "nero" && (I?.airlock || I?.stiva) ? mo.stiva : null;
      const sullaTela = !!interno || rip === "pugno" || rip === "ripiano" || rip === "accordo" || rip === "mani" || rip === "visore" || rip === "palmo" || rip === "vuota" || rip === "arnese" || rip === "margine" || rip === "notte" || rip === "vendute" || rip === "affare" || rip === "cassetto" || rip === "teca" || (rip === "registro" && vero <= R.durata) || !!stiva || (!!I?.due && DUE_SULLA_TELA.includes(rip));
      if (cv) {
        cv.style.visibility = sullaTela && I ? "visible" : "hidden";
        if (sullaTela && I) {
          const dpr = Math.min(devicePixelRatio || 1, 2);
          if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
            cv.width = Math.round(W * dpr);
            cv.height = Math.round(H * dpr);
          }
          const g = cv.getContext("2d")!;
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          g.clearRect(0, 0, W, H);
          const q = { x: 0, y: BANDA * H, w: W, h: (1 - 2 * BANDA) * H };
          /** un'immagine nel quadro, ingrandita di `vicino` intorno al punto `c` (che resta dov'è) */
          const posa2 = (img: CanvasImageSource, iw: number, ih: number, vicino: number, c: { x: number; y: number }, alfa = 1) => {
            if (alfa <= 0.002) return;
            const lw = iw / vicino, lh = ih / vicino;
            g.globalAlpha = Math.min(1, alfa);
            g.drawImage(img, c.x * (iw - lw), c.y * (ih - lh), lw, lh, q.x, q.y, q.w, q.h);
            g.globalAlpha = 1;
          };
          if (interno) I.plancia.disegna(g, interno.q, interno.posa, W, H, interno.stato);
          else if (I.seme && rip === "pugno") {
            const verde = battito(mo, t);
            // la camera si avvicina al seme solo dopo, sulle frasi delle varianti; mai mentre il pugno si apre
            const vicino = mo.avvicina && !fermo ? 1 + ((mo.fondo ? VICINO_SCURO : VICINO_MANO) - 1) * avvio(fra(t, mo.avvicina[0], mo.avvicina[1])) : 1;
            const apre = mo.apre;
            if (!apre) posa2(I.seme.pugno[0], 1920, 804, 1, SEME_MANO);
            else if (fermo) {
              // il pugno passa da chiuso ad aperto con una dissolvenza
              const k = morbido(fra(t, apre[0] + 0.6, apre[0] + 2.6));
              if (k < 1) posa2(I.seme.pugno[0], 1920, 804, 1, SEME_MANO);
              posa2(I.seme.manoSpenta, 2400, 1004, 1, SEME_MANO, k);
            } else {
              const n = Math.max(0, Math.min(FOTOGRAMMI - 1, Math.round(((t - apre[0]) / APERTURA) * (FOTOGRAMMI - 1))));
              const ferma = fra(t, apre[1], apre[1] + 0.4);
              if (ferma < 1) posa2(pronti.current.get(n) ?? I.seme.pugno[n], 1920, 804, 1, SEME_MANO);
              posa2(I.seme.manoSpenta, 2400, 1004, vicino, SEME_MANO, ferma);
            }
            if (I.seme.luci) posa2(I.seme.luci.manoAccesa, 2400, 1004, vicino, SEME_MANO, verde);
            disegnaRadarSuFoto(g, q, vicino, SEME_MANO, t, RADAR_MANO, 4.6, fermo, RADAR_DIETRO_AL_SEME);
          } else if (I.seme?.luci && rip === "ripiano") {
            // la camera si accosta pianissimo, a velocità costante, dal primo all'ultimo fotogramma
            const vicino = fermo ? 1 : 1 + (VICINO_RIPIANO - 1) * fra(t, tr.inizio, tr.fine);
            posa2(I.seme.luci.ripianoSpento, 2400, 1004, vicino, SEME_RIPIANO);
            posa2(I.seme.luci.ripianoAcceso, 2400, 1004, vicino, SEME_RIPIANO, battito(mo, t));
            disegnaRadarSuFoto(g, q, vicino, SEME_RIPIANO, t, RADAR_RIPIANO, 3.0, fermo, RADAR_DIETRO_AL_SEME);
          } else if (I.seme?.luci && rip === "accordo") {
            // «La prima nota»: la stessa inquadratura, più in penombra; il verde del seme e l'ambra del reattore, che
            // arriva da destra, battono ognuno per conto suo, e poi insieme
            const vicino = fermo ? VICINO_RIPIANO : VICINO_RIPIANO + (VICINO_ACCORDO - VICINO_RIPIANO) * fra(t, tr.inizio, tr.fine);
            posa2(I.seme.luci.ripianoSpento, 2400, 1004, vicino, SEME_RIPIANO);
            posa2(I.seme.luci.ripianoAcceso, 2400, 1004, vicino, SEME_RIPIANO, battito(mo, t));
            disegnaRadarSuFoto(g, q, vicino, SEME_RIPIANO, t, RADAR_RIPIANO, 3.0, fermo, RADAR_DIETRO_AL_SEME);
            g.fillStyle = `rgba(0,0,0,${PENOMBRA})`;
            g.fillRect(q.x, q.y, q.w, q.h);
            if (I.ripianoAmbra) {
              g.globalCompositeOperation = "lighter";
              // un terzo in più di quella resa, perché il respiro si veda anche da lontano
              posa2(I.ripianoAmbra, 2400, 1004, vicino, SEME_RIPIANO, respiro(mo, t));
              posa2(I.ripianoAmbra, 2400, 1004, vicino, SEME_RIPIANO, 0.35 * respiro(mo, t));
              g.globalCompositeOperation = "source-over";
            }
          } else if (I.vuote && rip === "mani" && mo.mani) {
            // «Mani vuote»: i due guanti si aprono su «Sono vuote.»; fra un fotogramma e l'altro si sfuma, perché sono pochi
            const V = I.vuote, u = fra(t, mo.mani[0], mo.mani[1]);
            const aperte = fermo ? morbido(fra(t, mo.mani[0], mo.mani[0] + 2)) : fra(t, mo.mani[1], mo.mani[1] + 0.5);
            const vicino = fermo ? 1 : 1 + (VICINO_MANI - 1) * fra(t, tr.inizio, tr.fine);
            if (aperte < 1) {
              const x = fermo ? 0 : u * (MANI_FOTOGRAMMI - 1), n = Math.min(MANI_FOTOGRAMMI - 1, Math.floor(x));
              posa2(pronti.current.get(n) ?? V.film[n], 1920, 804, vicino, CENTRO_MANI);
              if (n + 1 < MANI_FOTOGRAMMI) posa2(pronti.current.get(n + 1) ?? V.film[n + 1], 1920, 804, vicino, CENTRO_MANI, x - n);
            }
            posa2(V.mani, 2400, 1004, vicino, CENTRO_MANI, aperte);
            disegnaRadarSuFoto(g, q, vicino, CENTRO_MANI, t, RADAR_MANI, 4.6, fermo);
          } else if (I.vuote && rip === "visore") {
            const vicino = fermo ? 1 : 1 + (VICINO_CASCO - 1) * fra(t, tr.inizio, tr.fine);
            posa2(I.vuote.casco, 2400, 1004, vicino, CENTRO_CASCO);
            disegnaCifra(g, q, vicino, CENTRO_CASCO, ariaRef.current);
          } else if (I.vuote && rip === "palmo") {
            // la mano di «Vivi», nello stesso posto, senza il seme
            const vicino = fermo ? 1 : 1 + (VICINO_PALMO - 1) * fra(t, tr.inizio, tr.fine);
            posa2(I.vuote.palmo, 2400, 1004, vicino, SEME_MANO);
            disegnaRadarSuFoto(g, q, vicino, SEME_MANO, t, RADAR_MANO, 4.6, fermo);
          } else if (I.piena && mo.voci && rip === "vuota") {
            // «La stiva piena»: la luce del risuonatore comincia con il brusio, piano
            const vicino = fermo ? 1 : 1 + (VICINO_STIVA - 1) * fra(t, tr.inizio, tr.fine);
            const lume = morbido(fra(t, mo.voci.lume, mo.voci.lume + 3.5));
            posa2(I.piena.vuota, 2400, 1004, vicino, CENTRO_STIVA);
            g.globalCompositeOperation = "lighter";
            posa2(I.piena.vuotaVoci, 2400, 1004, vicino, CENTRO_STIVA, lume * (fermo ? 0.6 : 0.35 + 0.4 * nomi(t)));
            g.globalCompositeOperation = "source-over";
          } else if (I.piena && mo.voci && rip === "arnese") {
            // una vena, alcune, e su «tutte insieme» tutte
            const vicino = fermo ? 1 : 1 + (VICINO_ARNESE - 1) * fra(t, tr.inizio, tr.fine);
            posa2(I.piena.arnese, 2400, 1004, vicino, CENTRO_ARNESE);
            g.globalCompositeOperation = "lighter";
            const V = mo.voci.vene;
            I.piena.vene.forEach((v, i) => posa2(v, 2400, 1004, vicino, CENTRO_ARNESE, morbido(fra(t, V[i], V[i] + (i === 2 ? 1.8 : 1.4))) * (fermo ? 0.85 : 0.6 + 0.35 * nomi(t + i * 0.7))));
            g.globalCompositeOperation = "source-over";
          } else if (I.piena && rip === "margine") {
            const vicino = fermo ? 1 : 1 + (VICINO_MARGINE - 1) * fra(t, tr.inizio, tr.fine);
            posa2(I.piena.margine, 2400, 1004, vicino, CENTRO_MARGINE);
            disegnaLancetta(g, q, vicino, CENTRO_MARGINE, lancettaA(mo, t));
          } else if (I.piena && rip === "notte") {
            // la stessa inquadratura della stiva vuota: la luce esce fra una cassa e l'altra, un nome dopo l'altro
            const vicino = fermo ? 1 : 1 + (VICINO_NOTTE - 1) * fra(t, tr.inizio, tr.fine);
            posa2(I.piena.notte, 2400, 1004, vicino, CENTRO_NOTTE);
            g.globalCompositeOperation = "lighter";
            posa2(I.piena.notteVoci, 2400, 1004, vicino, CENTRO_NOTTE, fermo ? 0.7 : nomi(t));
            g.globalCompositeOperation = "source-over";
          } else if (I.fondo && mo.fondo && rip === "vendute") {
            // «Doppio fondo»: tutte le voci accese, e su «vendo» si spengono
            const vicino = fermo ? 1 : 1 + (VICINO_ARNESE - 1) * fra(t, tr.inizio, tr.fine);
            const restano = 1 - morbido(fra(t, mo.fondo.spegne[0], mo.fondo.spegne[1]));
            posa2(I.fondo.arnese, 2400, 1004, vicino, CENTRO_ARNESE);
            g.globalCompositeOperation = "lighter";
            I.fondo.vene.forEach((v, i) => posa2(v, 2400, 1004, vicino, CENTRO_ARNESE, restano * (fermo ? 0.85 : 0.6 + 0.35 * nomi(t + i * 0.7))));
            g.globalCompositeOperation = "source-over";
          } else if (I.fondo && rip === "affare") {
            const vicino = fermo ? 1 : 1 + (VICINO_MARGINE - 1) * fra(t, tr.inizio, tr.fine);
            posa2(I.fondo.margine, 2400, 1004, vicino, CENTRO_MARGINE);
            disegnaLancetta(g, q, vicino, CENTRO_MARGINE, lancettaA(mo, t));
          } else if (I.fondo && mo.fondo && rip === "cassetto") {
            // da sopra, come lo vede lui; poi da dentro, accanto al seme, finché non c'è più luce
            const [dentroIl, scorre, chiuso] = mo.fondo.cassetto;
            g.fillStyle = "#000";
            g.fillRect(q.x, q.y, q.w, q.h);
            if (t < dentroIl) posa2(I.fondo.cassetto, 2400, 1004, fermo ? 1 : 1 + (VICINO_CASSETTO - 1) * fra(t, tr.inizio, dentroIl), CENTRO_CASSETTO);
            else if (fermo) posa2(I.fondo.film[0], 1920, 804, 1, CENTRO_CASSETTO, 1 - morbido(fra(t, scorre, chiuso)));
            else if (t < chiuso) {
              const n = Math.round(fra(t, scorre, chiuso) * (CASSETTO.fotogrammi - 1));
              // l'ultima lama di luce sparisce mentre il cassetto arriva in fondo
              posa2(pronti.current.get(n) ?? I.fondo.film[n], 1920, 804, 1, CENTRO_CASSETTO, 1 - morbido(fra(t, chiuso - 0.5, chiuso)));
            }
          } else if (I.fondo && rip === "teca") {
            // di notte, solo la luce degli strumenti; ogni tanto il seme
            const vicino = fermo ? 1 : 1 + (VICINO_TECA - 1) * fra(t, tr.inizio, tr.fine);
            posa2(I.fondo.tecaSpenta, 2400, 1004, vicino, CENTRO_TECA);
            posa2(I.fondo.tecaAccesa, 2400, 1004, vicino, CENTRO_TECA, tecaA(mo, t));
          } else if (I.due && mo.due) {
            const D = I.due, d = mo.due, dove = d.scafo ? "scafo" : "dentro";
            const k = fermo ? 0.5 : fra(t, tr.inizio, tr.fine);
            /** la luce del risuonatore nella sua mano: si somma, e va con i nomi */
            const voci = (vicino: number, c: { x: number; y: number }) => {
              if (!D.voci || !d.voci) return;
              const l = morbido(fra(t, d.voci[0], d.voci[0] + 2.5)) * (1 - morbido(fra(t, d.voci[1] - 2.6, d.voci[1])));
              g.globalCompositeOperation = "lighter";
              posa2(D.voci, 2400, 1004, vicino, c, l * (fermo ? 0.6 : 0.3 + 0.5 * nomi(t)));
              g.globalCompositeOperation = "source-over";
            };
            /** il groviglio, all'istante t: ventiquattro passi, sfumati l'uno nell'altro */
            const groviglio = (vicino: number, c: { x: number; y: number }, u: number) => {
              const x = u * (GROVIGLIO - 1), n = Math.min(GROVIGLIO - 1, Math.floor(x));
              posa2(pronti.current.get(n) ?? D.groviglio[n], 1920, 804, vicino, c);
              if (n + 1 < GROVIGLIO) posa2(pronti.current.get(n + 1) ?? D.groviglio[n + 1], 1920, 804, vicino, c, x - n);
            };
            if (rip === "zero") {
              posa2(D.visore, 2400, 1004, fermo ? 1 : 1 + 0.03 * k, { x: 0.5, y: 0.5 });
              const v = d.voci ? morbido(fra(t, d.voci[0], d.voci[0] + 3)) * (fermo ? 0.7 : 0.45 + 0.55 * nomi(t)) : 0;
              disegnaVisiera(g, q, t < d.zero ? 1 : 0, 1 - morbido(fra(t, d.spegne[0], d.spegne[1])), v);
            } else if (rip === "siede") {
              const vicino = fermo ? 1 : 1 + (VICINO_DUE - 1) * k;
              posa2(D.luogo, 2400, 1004, vicino, CENTRO_DUE[dove]);
              voci(vicino, CENTRO_DUE[dove]);
            } else if (rip === "groviglio" && D.groviglio.length) {
              const vicino = fermo ? VICINO_DUE : VICINO_DUE + 0.04 * k;
              groviglio(vicino, CENTRO_DUE[dove], fermo ? 0 : k);
              if (fermo) posa2(D.groviglio[GROVIGLIO - 1], 1920, 804, vicino, CENTRO_DUE[dove], morbido(fra(t, tr.inizio + 1, tr.fine - 1)));
              voci(vicino, CENTRO_DUE[dove]);
            } else if (rip === "incide" && D.film.length && d.film !== null) {
              const c = { x: 0.5, y: 0.5 };
              const u = (t - d.film) * 24;
              if (fermo) {
                // poche immagini, in dissolvenza l'una nell'altra
                const i = FILM_FERMO.findIndex((_, j) => j === FILM_FERMO.length - 1 || u < FILM_FERMO[j + 1]);
                const a = FILM_FERMO[Math.max(0, i)], b = FILM_FERMO[Math.min(FILM_FERMO.length - 1, i + 1)];
                posa2(D.film[a], 1920, 804, 1, c);
                if (b > a) posa2(D.film[b], 1920, 804, 1, c, morbido(fra(u, b - 30, b)));
              } else {
                const n = Math.max(0, Math.min(LETTERE.fotogrammi - 1, Math.round(u)));
                posa2(pronti.current.get(n) ?? D.film[n], 1920, 804, 1, c);
              }
              if (D.fredda && d.fredda) posa2(D.fredda, 1920, 804, 1, c, morbido(fra(t, d.fredda[0], d.fredda[1])));
            } else if (rip === "grembo") {
              const vicino = fermo ? VICINO_GREMBO[0] : VICINO_GREMBO[0] + (VICINO_GREMBO[1] - VICINO_GREMBO[0]) * k;
              if (D.groviglio.length) posa2(D.groviglio[GROVIGLIO - 1], 1920, 804, vicino, MANI_DUE[dove]);
              else posa2(D.luogo, 2400, 1004, vicino, MANI_DUE[dove]);
              voci(vicino, MANI_DUE[dove]);
            } else if (rip === "placca" && D.placca) {
              posa2(D.placca, 2400, 1004, fermo ? 1 : 1 + 0.06 * k, CENTRO_PLACCA);
            } else if (rip === "faro") {
              const u = d.faro ? fra(t, d.faro[0], d.faro[1]) : 0;
              const L = D.lettere;
              if (L) disegnaAlFaro(g, q, alBuio(), (h) => h.drawImage(L, q.x, q.y, q.w, q.h), fermo ? morbido(u) : u, CENTRO_LETTERE);
              else disegnaAlFaro(g, q, alBuio(), (h) => h.drawImage(D.luogo, q.x, q.y, q.w, q.h), fermo ? morbido(u) : u, CENTRO_DUE[dove], 0.3, "rgb(255,168,92)");
            } else if (rip === "lettere" && D.lettere) {
              const a = d.avvicina;
              const vicino = fermo || !a ? 1 : 1 + (VICINO_LETTERE - 1) * avvio(fra(t, a[0], a[1]), 0.2);
              const iw = D.lettere.naturalWidth, ih = D.lettere.naturalHeight;
              posa2(D.lettere, iw, ih, vicino, CENTRO_LETTERE);
              if (D.sole && d.sole) posa2(D.sole, D.sole.naturalWidth, D.sole.naturalHeight, vicino, CENTRO_LETTERE, morbido(fra(t, d.sole[0], d.sole[1])));
            }
          } else if (sulCielo) scriviSulCielo(g, q, mo.righe, t, fermo, scrittaA(mo, t));
          else if (cartaStelle) disegnaRegistroVersoCielo(g, q, mo.righe, t, fermo, meta, scrittaA(mo, t));
          else if (rip === "registro") disegnaRegistro(g, q, mo.righe, t, fermo);
          else if (stiva && I.airlock) disegnaAirlock(g, q, I.airlock, stiva, mo.fermi, mo.casco, t, fermo);
          else if (stiva && I.stiva) disegnaStiva(g, q, I.stiva, stiva, mo.casco, t, fermo);
          // il nero da cui sale e in cui torna
          if (luce < 0.999) {
            g.fillStyle = `rgba(0,0,0,${(1 - luce).toFixed(3)})`;
            g.fillRect(0, 0, W, H);
          }
        }
      }
      // i fotogrammi del pugno si preparano da qualche secondo prima di «Lo apro.»
      if (I && mo.apre && !fermo && t > mo.apre[0] - 4 && t < mo.apre[1] + 0.5) {
        const n = Math.max(0, Math.min(FOTOGRAMMI - 1, Math.round(((t - mo.apre[0]) / APERTURA) * (FOTOGRAMMI - 1))));
        tieni(n, Math.min(FOTOGRAMMI - 1, n + 36), I.seme?.pugno);
      } else if (I?.vuote && mo.mani && !fermo && t > mo.mani[0] - 4 && t < mo.mani[1] + 0.5) {
        // e quelli dei guanti, da qualche secondo prima di «Sono vuote.»
        const n = Math.floor(fra(t, mo.mani[0], mo.mani[1]) * (MANI_FOTOGRAMMI - 1));
        tieni(n, Math.min(MANI_FOTOGRAMMI - 1, n + 16), I.vuote.film);
      } else if (I?.fondo && mo.fondo && !fermo && t > mo.fondo.cassetto[0] - 3 && t < mo.fondo.cassetto[2] + 0.2) {
        // e quelli del cassetto
        const n = Math.floor(fra(t, mo.fondo.cassetto[1], mo.fondo.cassetto[2]) * (CASSETTO.fotogrammi - 1));
        tieni(n, Math.min(CASSETTO.fotogrammi - 1, n + 20), I.fondo.film);
      } else if (I?.due && mo.due?.film != null && rip === "incide" && !fermo) {
        // e quelli della taglierina, un secondo avanti
        const n = Math.max(0, Math.min(LETTERE.fotogrammi - 1, Math.round((t - mo.due.film) * 24)));
        tieni(n, Math.min(LETTERE.fotogrammi - 1, n + 24), I.due.film);
      } else if (I?.due?.groviglio.length && (rip === "groviglio" || (rip === "siede" && tr.fine - t < 3)) && !fermo) {
        const n = rip === "groviglio" ? Math.floor(fra(t, tr.inizio, tr.fine) * (GROVIGLIO - 1)) : 0;
        tieni(n, Math.min(GROVIGLIO - 1, n + 3), I.due.groviglio);
      } else if (I?.due?.film.length && mo.due?.film != null && rip !== "incide" && t > mo.due.film - 4 && t < mo.due.film) {
        tieni(0, 24, I.due.film);
      } else if (pronti.current.size || inArrivo.current.size) tieni(1, 0);

      // 3. la grana sopra le immagini della tela (la nave e il cielo hanno la loro, nel motore)
      const st = strato.current;
      if (st) {
        const vis = grana === "no" || !sullaTela || sulCielo ? 0 : cartaStelle ? 1 - meta : 1;
        st.style.opacity = String(0.42 * vis);
        st.style.visibility = vis > 0 ? "visible" : "hidden";
        if (vis > 0 && grana === "mossa" && !fermo) {
          const f = Math.floor(t * 24);
          st.style.backgroundPosition = `${Math.floor(caso(f, 1) * 256)}px ${Math.floor(caso(f, 2) * 256)}px`;
        }
      }

      // 4. le frasi: solo se la voce non si sente, o se chi gioca le vuole anche scritte; e una frase che la voce
      // non ha (un testo cambiato dopo le registrazioni) si legge comunque
      let parla = "";
      basso.current.forEach((d, i) => {
        const el = testi.current[i];
        if (!el) return;
        const op = d.detta.sentita && !o.scritte ? 0 : opacitaDetta(d, t);
        if (op <= 0) {
          if (el.style.visibility !== "hidden") {
            el.style.opacity = "0";
            el.style.visibility = "hidden";
          }
          return;
        }
        const entra = morbido(fra(t, d.entra, d.pieno));
        const esce = t > d.esce ? morbido(fra(t, d.esce, d.via)) : 0;
        // un pezzo della riga del registro che dà il cambio a quello di prima non sale e si sfoca meno: resta una riga sola
        const sfocaTesto = fermo ? 0 : (1 - entra) * (d.sale ? 5 : 2.5) + esce * 2.5;
        el.style.opacity = String(op);
        el.style.filter = sfocaTesto > 0.05 ? `blur(${((sfocaTesto * H) / 1080).toFixed(2)}px)` : "";
        el.style.transform = fermo || !d.sale ? "" : `translateY(${((1 - entra) * 0.45).toFixed(3)}cqw)`;
        el.style.visibility = "visible";
        if (op > 0.5) parla = d.testo;
      });
      if (annuncio.current && annuncio.current.textContent !== parla) annuncio.current.textContent = parla;

      // 5. i sottotitoli dei suoni, il salto
      const su = suono.current;
      if (su) {
        const s = o.sottotitoli ? R.sottotitoli.find((x) => t >= x.inizio && t < x.fine) : undefined;
        if (s) {
          if (su.textContent !== s.testo) su.textContent = s.testo;
          su.style.opacity = String(Math.min(fra(t, s.inizio, s.inizio + 0.3), 1 - fra(t, s.fine - 0.3, s.fine)));
        } else su.style.opacity = "0";
      }
      if (salta.current) salta.current.style.opacity = String(0.9 * fra(t, 1.5, 2.5) * (1 - fra(t, R.durata - 4, R.durata - 3)));

      // 6. la pellicola, sopra tutto il quadro e sotto le bande
      film.current?.aggiorna(vero, 1);

      // 7. nella revisione i titoli di coda sul cielo vanno con il tempo della scena
      if (revisione) nastro.current?.vai(vero - R.durata);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // ---- il suono: lo suona il motore audio, con i momenti di questa regia ----
  useEffect(() => {
    if (!pronta || revisione) return;
    void mandaFinale({ ...datiPerIlSuono(R), da: tempo.current });
    return () => void mandaFinale(null);
  }, [pronta, revisione, R]);

  // ---- la fine della scena: i titoli di coda. Sulla carta li apre chi ha aperto la scena (`onFine`); sulle stelle
  // salgono qui, sul cielo, con la loro canzone (il suono della scena è già uscito), e `onFine` arriva dopo di loro
  const fineDellaScena = useCallback(() => {
    if (reg.current.chiusa !== "stelle" && reg.current.chiusa !== "carta-stelle") {
      finita.current = true;
      onFine?.();
    } else if (!revisione && !neiTitoli.current) {
      neiTitoli.current = true;
      void mandaFinale(null);
      setInTitoli(true);
    }
  }, [onFine, revisione]);
  const titoliFiniti = useCallback(() => {
    if (finita.current) return;
    finita.current = true;
    onFine?.();
  }, [onFine]);

  // ---- il tempo ----------------------------------------------------------------------------
  useEffect(() => {
    if (!pronta) return;
    let ultimo: number | null = null;
    let id = 0;
    let campioni: number[] = [];
    let ultimoAggiornamento = 0;
    const ciclo = (ora: number) => {
      const durata = reg.current.durata, tetto = durata + oltre.current;
      if (ultimo !== null && !pausa.current && !finita.current) {
        // il tempo dell'immagine è quello dell'orologio, come nell'intro: il suono parte una volta e va con
        // l'orologio del motore audio. Il tetto di un decimo resta soltanto nella revisione, che non ha suono
        const passato = (ora - ultimo) / 1000;
        const dt = revisione ? Math.min(0.1, passato) : passato;
        const prima = tempo.current;
        tempo.current = Math.min(tetto, tempo.current + dt);
        campioni.push(dt);
        if (campioni.length > 90) campioni = campioni.slice(-90);
        if (prima < durata && tempo.current >= durata) fineDellaScena();
        if (tempo.current >= tetto) finita.current = true;
      }
      ultimo = ora;
      fotogramma(tempo.current);
      // la barra della revisione (nel gioco non c'è niente da aggiornare: il fotogramma si disegna fuori da React)
      if (revisione && ora - ultimoAggiornamento > 100) {
        ultimoAggiornamento = ora;
        setMostrato(tempo.current);
        if (campioni.length > 20) setFps(`${(campioni.length / campioni.reduce((a, b) => a + b, 0)).toFixed(0)} fps`);
      }
      id = requestAnimationFrame(ciclo);
    };
    id = requestAnimationFrame(ciclo);
    return () => cancelAnimationFrame(id);
  }, [pronta, fotogramma, fineDellaScena, revisione]);

  const vai = useCallback(
    (t: number) => {
      const tetto = reg.current.durata + (Number.isFinite(oltre.current) ? oltre.current : 0);
      tempo.current = Math.max(0, Math.min(tetto, t));
      finita.current = Number.isFinite(oltre.current) && tempo.current >= tetto;
      fotogramma(tempo.current);
      setMostrato(tempo.current);
    },
    [fotogramma],
  );
  /** Il salto: dalla scena alla riga del registro; dalla riga del registro ai titoli (che poi hanno il loro «salta»). */
  const saltaAvanti = useCallback(() => {
    if (neiTitoli.current || (finita.current && !revisione)) return;
    const R = reg.current;
    const registro = R.tratti.find((x) => x.ripresa === "registro") ?? (R.momenti.due ? R.tratti.find((x) => x.ripresa === "fuga" || x.ripresa === "faro") : undefined);
    if (registro && tempo.current < registro.inizio - 0.05) {
      vai(registro.inizio);
      if (!revisione) void mandaFinale({ ...datiPerIlSuono(R), da: registro.inizio });
      return;
    }
    if (R.chiusa === "stelle" || R.chiusa === "carta-stelle") {
      // sulle stelle: alla fine della scena cominciano i titoli; nella revisione, un salto ancora e sono in fondo
      if (revisione) vai(tempo.current < R.durata - 0.05 ? R.durata : R.durata + oltre.current);
      else {
        tempo.current = R.durata;
        fineDellaScena();
      }
      return;
    }
    vai(R.durata);
    finita.current = true;
    onFine?.();
  }, [vai, onFine, revisione, fineDellaScena]);
  // un clic salta, ma non nel primo secondo e non il clic che riporta davanti la finestra (come nell'intro)
  const tornataDavanti = useRef(-Infinity);
  useEffect(() => {
    const fuoco = () => void (tornataDavanti.current = performance.now());
    addEventListener("focus", fuoco);
    return () => removeEventListener("focus", fuoco);
  }, []);
  const saltaColClic = useCallback(() => {
    if (revisione || !pronta || neiTitoli.current) return;
    if (tempo.current < GUARDIA_DEL_CLIC || performance.now() - tornataDavanti.current < 400) return;
    saltaAvanti();
  }, [revisione, pronta, saltaAvanti]);
  const alterna = useCallback(() => {
    if (finita.current) vai(0);
    pausa.current = !pausa.current;
    setInPausa(pausa.current);
  }, [vai]);

  // la tastiera: Esc e Spazio saltano; nella revisione Spazio mette in pausa e le frecce spostano. La scena
  // ascolta per prima: sotto c'è il gioco, e Esc non deve aprire il suo menu
  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      if (neiTitoli.current) {
        // i titoli sul cielo: Esc e Invio li chiudono (sotto c'è il gioco, che non deve sentirli)
        if (e.key === "Escape" || e.key === "Enter") {
          e.preventDefault();
          e.stopImmediatePropagation();
          nastro.current?.chiudi();
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        saltaAvanti();
      } else if (e.key === " ") {
        if ((e.target as HTMLElement).tagName === "BUTTON") return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (revisione) alterna();
        else saltaAvanti();
      } else if (revisione && e.key === "ArrowLeft") vai(tempo.current - 5);
      else if (revisione && e.key === "ArrowRight") vai(tempo.current + 5);
      else if (revisione && e.key === "Home") vai(0);
    };
    addEventListener("keydown", tasto, true);
    return () => removeEventListener("keydown", tasto, true);
  }, [revisione, alterna, saltaAvanti, vai]);

  useEffect(() => {
    if (pronta) fotogramma(Math.min(tempo.current, R.durata + oltre.current));
  }, [opzioni, pronta, fotogramma, R, coda]);

  // la grana sopra le immagini della tela: una tessera di rumore, fatta una volta (come nell'intro)
  const tessera = useMemo(() => {
    if (typeof document === "undefined") return "";
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    if (!g) return "";
    const d = g.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = 128 + (caso(i, 7) + caso(i, 13) - 1) * 46;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c.toDataURL("image/png");
  }, []);

  const adesso = R.tratti.length ? trattoA(R, mostrato) : null;
  const frase = (d: Scritta, i: number) => (
    <div key={i} ref={(el) => void (testi.current[i] = el)} className="detta" aria-hidden="true">
      <span>{tipografico(d.testo)}</span>
    </div>
  );
  const ore = useMemo(() => Array.from({ length: Math.floor(totale / 30) + 1 }, (_, i) => i * 30), [totale]);

  return (
    <div
      className={`finale${revisione ? "" : " dal-gioco"}${!revisione && pronta && !inTitoli ? " in-corso" : ""}`}
      data-carattere={carattere}
      data-testo={testoGrande ? "grande" : undefined}
      style={{ ["--barra" as string]: revisione ? "112px" : "0px" }}
      onClick={saltaColClic}
    >
      <div className="schermo" ref={schermo} aria-label="La scena del finale">
        <Pellicola ref={film} grana={grana} spenta={!pellicola} ridotto={opzioni.ridotto} banda={BANDA}>
          <canvas ref={spazio} aria-hidden="true" />
          <canvas ref={tela} className="tela" aria-hidden="true" />
          <div className="grana-finale" ref={strato} aria-hidden="true" style={{ backgroundImage: tessera ? `url(${tessera})` : undefined }} />
        </Pellicola>
        <div className="banda su" />
        <div className="banda giu" />
        {/* le frasi scritte, come sottotitoli: sotto il quadro, sopra la banda nera */}
        {inBasso.map(frase)}
        <div className="suono" ref={suono} aria-hidden="true" />
        <div className="salta" ref={salta} aria-hidden="true">
          <span>clic o Esc</span>
          <span className="punto">{" · "}</span>
          <span>salta</span>
        </div>
        <div className="solo-lettori" ref={annuncio} aria-live="polite" />
        {/* la chiusa sulle stelle (o carta-stelle): i titoli di coda salgono sul cielo della scena */}
        {titoliSulCielo && (revisione ? coda > 0 : inTitoli) && <Titoli ref={nastro} sulCielo daFuori={revisione} ridotto={opzioni.ridotto} onFine={titoliFiniti} />}
        {/* nel gioco la preparazione è un nero: dura un attimo, e sotto c'è la pagina che sfuma */}
        {!pronta && revisione && <div className={`preparazione${errore ? " errore" : ""}`}>{errore ?? "Preparazione…"}</div>}
      </div>

      {revisione && (
        <div className="revisione" role="group" aria-label="Revisione della scena del finale">
          <div className="linea">
            {R.tratti.map((x, i) => (
              <div
                key={i}
                className="segmento"
                style={{ left: `${(x.inizio / totale) * 100}%`, width: `calc(${((x.fine - x.inizio) / totale) * 100}% - 2px)`, background: COLORI[x.ripresa] }}
              >
                {NOMI[x.ripresa]}
              </div>
            ))}
            {totale > R.durata && (
              <div className="segmento" style={{ left: `${(R.durata / totale) * 100}%`, width: `calc(${((totale - R.durata) / totale) * 100}% - 2px)`, background: "#b9b3a2" }}>
                i titoli di coda
              </div>
            )}
            {R.dette.map((d, i) => (
              <div key={i} className="testo" style={{ left: `${(d.inizio / totale) * 100}%`, width: `${((d.fine - d.inizio) / totale) * 100}%` }} />
            ))}
            {ore.map((s) => (
              <div key={s} className="ora" style={{ left: `${(s / totale) * 100}%` }}>
                {formatoTempo(s).slice(0, -2)}
              </div>
            ))}
            <div className="testina" style={{ left: `${(mostrato / totale) * 100}%` }} />
            <input
              type="range"
              min={0}
              max={totale}
              step={0.05}
              value={mostrato}
              aria-label="Tempo della scena"
              aria-valuetext={formatoTempo(mostrato)}
              onChange={(e) => {
                pausa.current = true;
                setInPausa(true);
                vai(Number(e.target.value));
              }}
            />
          </div>
          <div className="comandi">
            <button onClick={alterna}>{inPausa ? "Riproduci" : "Pausa"}</button>
            <button onClick={() => vai(0)}>Da capo</button>
            <button onClick={() => vai(tempo.current - 5)} aria-label="Indietro di cinque secondi">
              −5 s
            </button>
            <button onClick={() => vai(tempo.current + 5)} aria-label="Avanti di cinque secondi">
              +5 s
            </button>
            <button onClick={saltaAvanti}>Salta (Esc)</button>
            <span className="tempo">
              {formatoTempo(mostrato)} / {formatoTempo(totale)}
            </span>
            <span className="scena">{mostrato > R.durata ? "i titoli di coda" : adesso ? NOMI[adesso.ripresa] : ""}</span>
            <label>
              <input type="checkbox" checked={opzioni.ridotto} onChange={(e) => setOpzioni({ ...opzioni, ridotto: e.target.checked })} />
              movimento ridotto
            </label>
            <label>
              <input type="checkbox" checked={opzioni.sottotitoli} onChange={(e) => setOpzioni({ ...opzioni, sottotitoli: e.target.checked })} />
              sottotitoli dei suoni
            </label>
            <label>
              <input type="checkbox" checked={opzioni.ridotta} onChange={(e) => setOpzioni({ ...opzioni, ridotta: e.target.checked })} />
              qualità ridotta
            </label>
            <label>
              <input type="checkbox" checked={opzioni.voce} onChange={(e) => setOpzioni({ ...opzioni, voce: e.target.checked, computer: e.target.checked })} />
              con le voci (senza i loro testi)
            </label>
            <span className="misura">{fps}</span>
          </div>
        </div>
      )}
    </div>
  );
}
