// ============================================================================
//  La scena di un finale (43-le-scene-dei-finali.md): per ora «Vivi», con il risveglio comune.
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
//    il registro     la riga che William firma, scritta a mano mentre il computer di bordo la dice (registro.ts)
//  Si salta con Esc, Spazio o un clic: dalla scena alla riga del registro; ancora una volta, ai titoli di coda.
//  Con il movimento ridotto ogni inquadratura ha la sua versione ferma (§2 dello storyboard).
//  Due proposte dopo le note dell'autore sul filmato (§14), dietro due opzioni che di base sono spente:
//    apertura «stiva»   al posto dei primi secondi neri, la stiva della Santa Maria fuori fuoco, con gli occhi di lui
//    chiusa «stelle»    la nave è lontana verso il Sole, la camera si volta verso le stelle; la riga del registro si
//                       scrive sul cielo, e su quel cielo salgono i titoli di coda (riconoscimenti/Titoli.tsx), qui dentro
//  La voce, la musica e i suoni della nave li suona il motore audio (mondo/finale.rs), con i momenti di questa regia.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Pellicola, { type PellicolaViva } from "../pellicola/Pellicola";
import { mandaFinale } from "../gioco/suono";
import { BANDA, otticaOblo } from "../intro/plancia";
import { MUSO, PARTENZA, Scala, SOLA, SOLE_NAVE } from "../intro/scala";
import { tipografico, type Battuta } from "./frasi";
import { PlanciaDelFinale, posa, type Interno, type Stato } from "./plancia";
import { APERTURA, battito, datiPerIlSuono, formatoTempo, fra, giroA, luceDelTratto, morbido, opacitaDetta, regia, scrittaA, trattoA, VOLTA, type Apertura, type Chiusa, type Momenti, type Regia, type Ripresa } from "./regia";
import { disegnaRegistro, scriviSulCielo, type Area } from "./registro";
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
  /** il pugno che si apre: 121 fotogrammi, quattro secondi */
  pugno: HTMLImageElement[];
  manoSpenta: HTMLImageElement;
  manoAccesa: HTMLImageElement;
  ripianoSpento: HTMLImageElement;
  ripianoAcceso: HTMLImageElement;
  /** la stiva fuori fuoco (l'apertura «stiva»): due sfocature della stessa vista */
  stiva: Sfocate | null;
}
interface Sfocate {
  lieve: HTMLCanvasElement;
  forte: HTMLCanvasElement;
}

const FOTOGRAMMI = 121;
/** dove sta il seme nelle due immagini (0–1 del quadro): la camera si avvicina verso di lui */
const SEME_MANO = { x: 0.57, y: 0.65 };
const SEME_RIPIANO = { x: 0.62, y: 0.68 };
/** quanto si avvicina la camera al seme, al più: le immagini ferme sono larghe 2400 punti per un quadro di 1920 */
const VICINO_MANO = 1.22;
const VICINO_RIPIANO = 1.07;
/** la radio chiama: la sua luce sale e scende una volta ogni tanti secondi */
const RADIO_PERIODO = 2.6;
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
  registro: "#e6eae8",
};

const preferisceMenoMovimento = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const caso = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Un cammino a velocità costante che parte da fermo senza strappo: il primo tratto (`a`) accelera, poi va diritto. */
const avvio = (u: number, a = 0.12) => (u < a ? (u * u) / (2 * a) : u - a / 2) / (1 - a / 2);
const eInterno = (r: Ripresa): r is Interno => r === "risveglio" || r === "oblo" || r === "plancia" || r === "radio" || r === "comandi";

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
  /** le parole della voce compaiono anche scritte («Sottotitoli della cinematica» nelle Opzioni) */
  scritte?: boolean;
  /** l'effetto pellicola (scheda Grafica) */
  pellicola?: boolean;
  /** le didascalie dei suoni («Sottotitoli della cinematica» nelle Opzioni, o il suono che non c'è) */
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

  const [opzioni, setOpzioni] = useState<Opzioni>(() => ({ ridotto: ridotto ?? preferisceMenoMovimento(), sottotitoli: revisione || sottotitoli, ridotta: leggera, voce, computer: computer ?? voce, scritte }));
  const opz = useRef(opzioni);
  opz.current = opzioni;
  useEffect(() => {
    if (revisione) return;
    const pc = computer ?? voce;
    setOpzioni((o) => (o.voce === voce && o.computer === pc && o.scritte === scritte && o.sottotitoli === sottotitoli && o.ridotta === leggera ? o : { ...o, voce, computer: pc, scritte, sottotitoli, ridotta: leggera }));
  }, [revisione, voce, computer, scritte, sottotitoli, leggera]);

  // la regia: con la voce i tempi sono i suoi; senza, ogni frase resta quanto serve a leggerla
  const R = useMemo(() => regia(battute, { voce: opzioni.voce, computer: opzioni.computer, apertura, chiusa }), [battute, opzioni.voce, opzioni.computer, apertura, chiusa]);
  const reg = useRef<Regia>(R);
  reg.current = R;
  // oltre la fine della scena, con la chiusa sulle stelle: nel gioco i titoli di coda vanno con il loro orologio,
  // finché non finiscono; nella revisione sono tanti secondi in più sulla barra, e il tempo glielo dà la scena
  const coda = chiusa === "stelle" ? (revisione ? Math.max(0, titoliDiProva) : Infinity) : 0;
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

  // i fotogrammi del pugno decodificati poco prima che servano (decodificarli tutti terrebbe 750 MB), e lasciati dopo
  const pronti = useRef(new Map<number, ImageBitmap>());
  const inArrivo = useRef(new Set<number>());
  const finestra = useRef<[number, number]>([1, 0]);
  const tieni = useCallback((da: number, a: number) => {
    finestra.current = [da, a];
    for (const [i, b] of pronti.current) {
      if (i < da || i > a) {
        b.close();
        pronti.current.delete(i);
      }
    }
    const I = immagini.current;
    if (!I || typeof createImageBitmap !== "function") return;
    for (let i = da; i <= a; i++) {
      if (pronti.current.has(i) || inArrivo.current.has(i) || !I.pugno[i]) continue;
      inArrivo.current.add(i);
      createImageBitmap(I.pugno[i])
        .then((b) => {
          inArrivo.current.delete(i);
          if (i >= finestra.current[0] && i <= finestra.current[1] && !pronti.current.has(i)) pronti.current.set(i, b);
          else b.close();
        })
        .catch(() => void inArrivo.current.delete(i));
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
          new Promise<HTMLImageElement>((risolvi, rifiuta) => {
            const i = new Image();
            i.onload = () => risolvi(i);
            i.onerror = () => rifiuta(new Error(`Manca un'immagine del finale: ${indirizzo}`));
            i.src = indirizzo;
          });
        const intro = new URL("./intro/", location.href).href;
        const vivi = new URL("./finali/vivi/", location.href).href;
        // la vista della stiva è quella del gioco: se non si carica, la scena si apre nel nero com'era
        const vistaStiva = apertura === "stiva" ? immagine(new URL("./viste/stiva.webp", location.href).href).catch(() => null) : Promise.resolve(null);
        const [, hd, sfocata, manoSpenta, manoAccesa, ripianoSpento, ripianoAcceso, ...pugno] = await Promise.all([
          m.carica(`${intro}nave/`),
          immagine(`${intro}plancia-hd.webp`),
          immagine(`${intro}plancia-sfocata.webp`),
          immagine(`${vivi}mano-spenta.webp`),
          immagine(`${vivi}mano-accesa.webp`),
          immagine(`${vivi}ripiano-spento.webp`),
          immagine(`${vivi}ripiano-acceso.webp`),
          ...Array.from({ length: FOTOGRAMMI }, (_, i) => immagine(`${vivi}pugno/${String(i).padStart(3, "0")}.webp`)),
        ]);
        // le immagini grandi decodificate prima, perché al loro stacco non fermino un fotogramma; con la finestra
        // nascosta la decodifica aspetta che torni visibile: si va avanti lo stesso
        const attesa = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
        await Promise.all([hd, sfocata, manoSpenta, manoAccesa, ripianoSpento, ripianoAcceso, pugno[0]].map((i) => Promise.race([i.decode().catch(() => undefined), attesa(1500)])));
        await Promise.race([document.fonts?.load("italic 300 40px Newsreader").catch(() => null), attesa(1500)]);
        // i cieli e le ombre della nave si calcolano adesso, e non al primo fotogramma di ogni stacco
        m.prepara("plancia");
        m.prepara("muso");
        m.prepara("sola");
        m.prepara("partenza");
        const stiva = await vistaStiva;
        immagini.current = { plancia: new PlanciaDelFinale({ hd, sfocata }), pugno, manoSpenta, manoAccesa, ripianoSpento, ripianoAcceso, stiva: stiva ? fuoriFuoco(stiva) : null };
        // passano una volta nella scheda video adesso
        const g = tela.current?.getContext("2d");
        if (g) {
          for (const i of [hd, sfocata, manoSpenta, manoAccesa, ripianoSpento, ripianoAcceso]) g.drawImage(i, 0, 0, 2, 2);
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
      // la chiusa sulle stelle: sotto la riga del registro c'è ancora lo spazio della partenza, con la camera voltata
      const sulCielo = R.chiusa === "stelle" && rip === "registro";
      const partenza = rip === "partenza" ? tr : sulCielo ? R.tratti.find((x) => x.ripresa === "partenza") : undefined;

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
      } else if (m && partenza) {
        const da = partenza.inizio, qui = vero - da;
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
        gl = true;
      } else if (eInterno(rip)) {
        const k = fermo ? 0.5 : fra(t, tr.inizio, tr.fine);
        const ps = posa(rip, k);
        // il risveglio: la plancia viene a fuoco mentre sale dal nero
        const fuoco = rip === "risveglio" ? morbido(fra(dentro, 0.8, 4.8)) : 1;
        const acceso = (quando: number | null, in_: number) => (quando === null ? 0 : fra(t, quando, quando + in_));
        const chiama = rip === "radio" ? 0.5 - 0.5 * Math.cos((2 * Math.PI * Math.max(0, dentro - 0.4)) / RADIO_PERIODO) : 0;
        interno = {
          q: rip,
          posa: ps,
          stato: {
            t,
            fuoco,
            seme: battito(mo, t),
            mensola: battito(mo, t),
            radio: chiama * chiama * (3 - 2 * chiama),
            colonne: acceso(mo.sblocco, 0.9),
            grafici: acceso(mo.rimetto, 0.9),
            motore: acceso(mo.spinta, 1.3),
            asse: mo.rimetto === null ? -1 : t - mo.rimetto,
            ridotto: fermo,
          },
        };
        if (m) {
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

      // 2. la tela: la plancia, la mano, il ripiano, la pagina del registro
      const cv = tela.current;
      const stiva = rip === "nero" && I?.stiva ? mo.stiva : null;
      const sullaTela = !!interno || rip === "pugno" || rip === "ripiano" || (rip === "registro" && vero <= R.durata) || !!stiva;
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
          else if (rip === "pugno") {
            const verde = battito(mo, t);
            // la camera si avvicina al seme solo dopo, sulle frasi delle varianti; mai mentre il pugno si apre
            const vicino = mo.avvicina && !fermo ? 1 + (VICINO_MANO - 1) * avvio(fra(t, mo.avvicina[0], mo.avvicina[1])) : 1;
            const apre = mo.apre;
            if (!apre) posa2(I.pugno[0], 1920, 804, 1, SEME_MANO);
            else if (fermo) {
              // il pugno passa da chiuso ad aperto con una dissolvenza
              const k = morbido(fra(t, apre[0] + 0.6, apre[0] + 2.6));
              if (k < 1) posa2(I.pugno[0], 1920, 804, 1, SEME_MANO);
              posa2(I.manoSpenta, 2400, 1004, 1, SEME_MANO, k);
            } else {
              const n = Math.max(0, Math.min(FOTOGRAMMI - 1, Math.round(((t - apre[0]) / APERTURA) * (FOTOGRAMMI - 1))));
              const ferma = fra(t, apre[1], apre[1] + 0.4);
              if (ferma < 1) posa2(pronti.current.get(n) ?? I.pugno[n], 1920, 804, 1, SEME_MANO);
              posa2(I.manoSpenta, 2400, 1004, vicino, SEME_MANO, ferma);
            }
            posa2(I.manoAccesa, 2400, 1004, vicino, SEME_MANO, verde);
          } else if (rip === "ripiano") {
            // la camera si accosta pianissimo, a velocità costante, dal primo all'ultimo fotogramma
            const vicino = fermo ? 1 : 1 + (VICINO_RIPIANO - 1) * fra(t, tr.inizio, tr.fine);
            posa2(I.ripianoSpento, 2400, 1004, vicino, SEME_RIPIANO);
            posa2(I.ripianoAcceso, 2400, 1004, vicino, SEME_RIPIANO, battito(mo, t));
          } else if (sulCielo) scriviSulCielo(g, q, mo.righe, t, fermo, scrittaA(mo, t));
          else if (rip === "registro") disegnaRegistro(g, q, mo.righe, t, fermo);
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
        tieni(n, Math.min(FOTOGRAMMI - 1, n + 36));
      } else if (pronti.current.size || inArrivo.current.size) tieni(1, 0);

      // 3. la grana sopra le immagini della tela (la nave e il cielo hanno la loro, nel motore)
      const st = strato.current;
      if (st) {
        const vis = grana === "no" || !sullaTela || sulCielo ? 0 : 1;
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
      R.dette.forEach((d, i) => {
        const el = testi.current[i];
        if (!el) return;
        const op = d.sentita && !o.scritte ? 0 : opacitaDetta(d, t);
        if (op <= 0) {
          if (el.style.visibility !== "hidden") {
            el.style.opacity = "0";
            el.style.visibility = "hidden";
          }
          return;
        }
        const entra = morbido(fra(t, d.entra, d.pieno));
        const esce = t > d.esce ? morbido(fra(t, d.esce, d.via)) : 0;
        const sfocaTesto = fermo ? 0 : (1 - entra) * 5 + esce * 2.5;
        el.style.opacity = String(op);
        el.style.filter = sfocaTesto > 0.05 ? `blur(${((sfocaTesto * H) / 1080).toFixed(2)}px)` : "";
        el.style.transform = fermo ? "" : `translateY(${((1 - entra) * 0.45).toFixed(3)}cqw)`;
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
    if (reg.current.chiusa !== "stelle") {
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
    const registro = R.tratti.find((x) => x.ripresa === "registro");
    if (registro && tempo.current < registro.inizio - 0.05) {
      vai(registro.inizio);
      if (!revisione) void mandaFinale({ ...datiPerIlSuono(R), da: registro.inizio });
      return;
    }
    if (R.chiusa === "stelle") {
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
  const frase = (d: Regia["dette"][number], i: number) => (
    <div key={i} ref={(el) => void (testi.current[i] = el)} className={`detta di-${d.ripresa}`} aria-hidden="true">
      {tipografico(d.testo)}
    </div>
  );
  const ore = useMemo(() => Array.from({ length: Math.floor(totale / 30) + 1 }, (_, i) => i * 30), [totale]);

  return (
    <div
      className={`finale${revisione ? "" : " dal-gioco"}${!revisione && pronta && !inTitoli ? " in-corso" : ""}${R.momenti.stiva ? " con-la-stiva" : ""}`}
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
          {R.dette.map((d, i) => (d.ripresa === "registro" ? null : frase(d, i)))}
        </Pellicola>
        <div className="banda su" />
        <div className="banda giu" />
        {/* la riga del registro, stampata: sotto il quadro, sopra la banda nera */}
        {R.dette.map((d, i) => (d.ripresa === "registro" ? frase(d, i) : null))}
        <div className="suono" ref={suono} aria-hidden="true" />
        <div className="salta" ref={salta} aria-hidden="true">
          clic o Esc · salta
        </div>
        <div className="solo-lettori" ref={annuncio} aria-live="polite" />
        {/* la chiusa sulle stelle: i titoli di coda salgono sul cielo della scena */}
        {chiusa === "stelle" && (revisione ? coda > 0 : inTitoli) && <Titoli ref={nastro} sulCielo daFuori={revisione} ridotto={opzioni.ridotto} onFine={titoliFiniti} />}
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
