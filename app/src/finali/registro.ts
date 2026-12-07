// ============================================================================
//  La pagina del registro di bordo (43-le-scene-dei-finali.md, §6): carta un poco ingiallita, le righe, la luce
//  della plancia che la sfiora, e la riga del finale che si scrive a mano, tratto dopo tratto, mentre il computer
//  di bordo la dice (non William: il suo nome lui non lo dice mai). Si vede la penna che scrive, non una scritta che compare: ogni glifo è una fila di spezzate (penna.ts, un
//  carattere a tratto unico di quelli fatti per i plotter) e la penna le percorre a velocità costante.
//  Tutto disegnato qui, in un canvas: nessuna immagine.
// ============================================================================
import { PENNA } from "./penna";
import type { RigaScritta } from "./regia";

/** Un rettangolo del quadro, in punti. */
export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Tratto {
  /** i punti, in unità del carattere, dall'inizio della riga (la y in su) */
  p: number[];
  /** quanta strada ha fatto la penna quando comincia questo tratto, e quanto è lungo */
  da: number;
  lungo: number;
}
interface Riga {
  tratti: Tratto[];
  /** tutta la strada della penna: i tratti, più i salti da un tratto all'altro (che costano la metà) */
  strada: number;
  larga: number;
}

const ricordate = new Map<string, Riga>();

/** I tratti di una riga, con la strada che la penna fa per scriverla. */
export function rigaDi(testo: string): Riga {
  const fatta = ricordate.get(testo);
  if (fatta) return fatta;
  const tratti: Tratto[] = [];
  let x = 0, strada = 0;
  let ultimo: [number, number] | null = null;
  for (const c of testo) {
    const g = PENNA[c] ?? PENNA["?"];
    for (const t of g.t) {
      const p = t.map((v, i) => (i % 2 === 0 ? v + x : v));
      if (ultimo) strada += Math.hypot(p[0] - ultimo[0], p[1] - ultimo[1]) * 0.5;
      let lungo = 0;
      for (let i = 2; i < p.length; i += 2) lungo += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      tratti.push({ p, da: strada, lungo });
      strada += lungo;
      ultimo = [p[p.length - 2], p[p.length - 1]];
    }
    x += g.a;
  }
  const riga = { tratti, strada, larga: x };
  ricordate.set(testo, riga);
  return riga;
}

const caso = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** La carta: fatta una volta, in una tela sua (le fibre, le macchie leggere, le righe stampate). */
let carta: HTMLCanvasElement | null = null;
const CARTA = { w: 1600, h: 670 };
function laCarta(): HTMLCanvasElement {
  if (carta) return carta;
  const c = document.createElement("canvas");
  c.width = CARTA.w;
  c.height = CARTA.h;
  const g = c.getContext("2d")!;
  // il fondo: avorio un poco ingiallito, più scuro verso i bordi
  g.fillStyle = "#cbc3a8";
  g.fillRect(0, 0, c.width, c.height);
  // le nuvole della carta vecchia: macchie larghe, appena più calde o più grigie
  for (let i = 0; i < 90; i++) {
    const x = caso(i, 1) * c.width, y = caso(i, 2) * c.height, r = 60 + caso(i, 3) * 260;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const calda = caso(i, 4) > 0.5;
    gr.addColorStop(0, calda ? "rgba(176,150,96,0.10)" : "rgba(120,124,118,0.09)");
    gr.addColorStop(1, calda ? "rgba(176,150,96,0)" : "rgba(120,124,118,0)");
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // le fibre: tratti corti e chiari, tratti corti e scuri
  for (let i = 0; i < 5200; i++) {
    const x = caso(i, 5) * c.width, y = caso(i, 6) * c.height, a = caso(i, 7) * Math.PI, l = 3 + caso(i, 8) * 12;
    g.strokeStyle = caso(i, 9) > 0.5 ? "rgba(255,250,235,0.11)" : "rgba(70,62,44,0.07)";
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.35);
    g.stroke();
  }
  // la grana fine
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = (caso(i, 11) + caso(i, 17) - 1) * 9;
    d.data[i] += v;
    d.data[i + 1] += v;
    d.data[i + 2] += v;
  }
  g.putImageData(d, 0, 0);
  carta = c;
  return c;
}

/** Dove stanno le righe sulla pagina, in frazioni dell'area: il margine a sinistra, la prima riga, il passo, e
 *  quanto è larga al più una riga scritta. */
const PAGINA = { margine: 0.17, prima: 0.3, passo: 0.172, larga: 0.66, storta: -0.012 };

/** Il cammino della penna su una riga, fino a `fin` della sua strada: da (x0, y0), alla misura `s`. */
function cammino(g: CanvasRenderingContext2D, m: Riga, fin: number, x0: number, y0: number, s: number): void {
  g.beginPath();
  for (const tr of m.tratti) {
    if (tr.da >= fin) break;
    let resta = fin - tr.da;
    g.moveTo(x0 + tr.p[0] * s, y0 - tr.p[1] * s);
    for (let q = 2; q < tr.p.length; q += 2) {
      const dx = tr.p[q] - tr.p[q - 2], dy = tr.p[q + 1] - tr.p[q - 1];
      const l = Math.hypot(dx, dy);
      if (l <= resta) {
        g.lineTo(x0 + tr.p[q] * s, y0 - tr.p[q + 1] * s);
        resta -= l;
      } else {
        const f = l > 0 ? resta / l : 0;
        g.lineTo(x0 + (tr.p[q - 2] + dx * f) * s, y0 - (tr.p[q - 1] + dy * f) * s);
        break;
      }
    }
  }
  g.stroke();
}

/** Disegna la pagina con quello che la penna ha scritto fino all'istante t. `ridotto`: le righe compaiono intere,
 *  in dissolvenza, invece di scriversi. */
export function disegnaRegistro(g: CanvasRenderingContext2D, area: Area, righe: readonly RigaScritta[], t: number, ridotto: boolean): void {
  const { x, y, w, h } = area;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  // la pagina sta appena storta, come un registro posato su una console; è più grande del quadro
  g.translate(x + w / 2, y + h / 2);
  g.rotate(PAGINA.storta);
  g.translate(-w / 2, -h / 2);
  const k = 1.04;
  g.drawImage(laCarta(), -(k - 1) * w * 0.5, -(k - 1) * h * 0.5, w * k, h * k);
  // le righe stampate (grigio azzurro, tenue) e il filo del margine (rosso spento)
  g.lineWidth = Math.max(1, h * 0.0016);
  g.strokeStyle = "rgba(70,96,120,0.34)";
  for (let i = -1; i < 6; i++) {
    const yy = (PAGINA.prima + i * PAGINA.passo) * h + h * 0.012;
    g.beginPath();
    g.moveTo(-w * 0.05, yy);
    g.lineTo(w * 1.05, yy);
    g.stroke();
  }
  g.strokeStyle = "rgba(150,70,60,0.36)";
  g.beginPath();
  g.moveTo(w * (PAGINA.margine - 0.035), -h * 0.05);
  g.lineTo(w * (PAGINA.margine - 0.035), h * 1.05);
  g.stroke();

  // la scrittura: tutte le righe alla stessa misura, quella che fa stare la più larga nella pagina
  const misurate = righe.map((r) => rigaDi(r.testo));
  const piuLarga = Math.max(1, ...misurate.map((m) => m.larga));
  const s = (PAGINA.larga * w) / piuLarga;
  g.lineCap = "round";
  g.lineJoin = "round";
  righe.forEach((r, i) => {
    const m = misurate[i];
    const u = ridotto ? 1 : Math.max(0, Math.min(1, (t - r.da) / (r.a - r.da)));
    const alfa = ridotto ? Math.max(0, Math.min(1, (t - r.da) / 1.2)) : 1;
    if (u <= 0 || alfa <= 0) return;
    const fin = u * m.strada;
    const x0 = PAGINA.margine * w, y0 = (PAGINA.prima + i * PAGINA.passo) * h;
    const traccia = () => cammino(g, m, fin, x0, y0, s);
    // l'inchiostro: un blu nero; sotto, un alone appena più largo, come sulla carta che beve
    g.globalAlpha = 0.16 * alfa;
    g.strokeStyle = "#1c2a44";
    g.lineWidth = Math.max(1.6, s * 46);
    traccia();
    g.globalAlpha = 0.92 * alfa;
    g.strokeStyle = "#141c2c";
    g.lineWidth = Math.max(1.1, s * 21);
    traccia();
    g.globalAlpha = 1;
  });
  g.restore();

  // la luce della plancia che sfiora la pagina: fredda dall'alto a sinistra, e l'ombra che chiude gli angoli
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.globalCompositeOperation = "multiply";
  const luce = g.createRadialGradient(x + w * 0.34, y + h * 0.3, h * 0.1, x + w * 0.42, y + h * 0.42, w * 0.78);
  luce.addColorStop(0, "rgb(236,240,244)");
  luce.addColorStop(0.45, "rgb(170,178,186)");
  luce.addColorStop(1, "rgb(34,40,50)");
  g.fillStyle = luce;
  g.fillRect(x, y, w, h);
  g.globalCompositeOperation = "source-over";
  g.restore();
}

/** La riga del finale scritta sul cielo (la chiusa sulle stelle: 43, §14): la stessa mano e la stessa impaginazione
 *  della pagina, ma senza carta. Il tratto è un avorio chiaro con un alone morbido; sotto, un'ombra larga del colore
 *  del cielo spegne le stelle che passerebbero dentro le lettere. La tela resta trasparente: dietro c'è lo spazio.
 *  `alfa`: quanto si vede (la riga se ne va prima che salgano i titoli). */
export function scriviSulCielo(g: CanvasRenderingContext2D, area: Area, righe: readonly RigaScritta[], t: number, ridotto: boolean, alfa = 1): void {
  if (alfa <= 0.002) return;
  const { x, y, w, h } = area;
  const misurate = righe.map((r) => rigaDi(r.testo));
  const piuLarga = Math.max(1, ...misurate.map((m) => m.larga));
  const s = (PAGINA.larga * w) / piuLarga;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.lineCap = "round";
  g.lineJoin = "round";
  righe.forEach((r, i) => {
    const m = misurate[i];
    const u = ridotto ? 1 : Math.max(0, Math.min(1, (t - r.da) / (r.a - r.da)));
    const a = alfa * (ridotto ? Math.max(0, Math.min(1, (t - r.da) / 1.2)) : 1);
    if (u <= 0 || a <= 0) return;
    const fin = u * m.strada;
    const x0 = x + PAGINA.margine * w, y0 = y + (PAGINA.prima + i * PAGINA.passo) * h;
    const passata = (colore: string, larga: number, quanto: number) => {
      g.globalAlpha = quanto * a;
      g.strokeStyle = colore;
      g.lineWidth = larga;
      cammino(g, m, fin, x0, y0, s);
    };
    passata("#04060c", Math.max(8, s * 150), 0.5);
    passata("#e2decc", Math.max(5, s * 100), 0.06);
    passata("#e2decc", Math.max(2.6, s * 54), 0.14);
    // un poco più pieno che sulla carta: un tratto chiaro sul buio, per chi vede poco, deve avere corpo
    passata("#e2decc", Math.max(1.4, s * 27), 0.94);
  });
  g.globalAlpha = 1;
  g.restore();
}

/** Il foglio del registro con righe stampate, margine rosso e luce della plancia già cotti in una sola tela:
 *  permette di dissolverlo in modo pulito sopra lo spazio profondo senza artefatti di composizione. */
let foglioCotto: HTMLCanvasElement | null = null;
function ilFoglio(): HTMLCanvasElement {
  if (foglioCotto) return foglioCotto;
  const w = CARTA.w, h = CARTA.h;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.save();
  g.translate(w / 2, h / 2);
  g.rotate(PAGINA.storta);
  g.translate(-w / 2, -h / 2);
  const k = 1.04;
  g.drawImage(laCarta(), -(k - 1) * w * 0.5, -(k - 1) * h * 0.5, w * k, h * k);
  g.lineWidth = Math.max(1, h * 0.0016);
  g.strokeStyle = "rgba(70,96,120,0.34)";
  for (let i = -1; i < 6; i++) {
    const yy = (PAGINA.prima + i * PAGINA.passo) * h + h * 0.012;
    g.beginPath();
    g.moveTo(-w * 0.05, yy);
    g.lineTo(w * 1.05, yy);
    g.stroke();
  }
  g.strokeStyle = "rgba(150,70,60,0.36)";
  g.beginPath();
  g.moveTo(w * (PAGINA.margine - 0.035), -h * 0.05);
  g.lineTo(w * (PAGINA.margine - 0.035), h * 1.05);
  g.stroke();
  g.restore();

  g.save();
  g.globalCompositeOperation = "multiply";
  const luce = g.createRadialGradient(w * 0.34, h * 0.3, h * 0.1, w * 0.42, h * 0.42, w * 0.78);
  luce.addColorStop(0, "rgb(236,240,244)");
  luce.addColorStop(0.45, "rgb(170,178,186)");
  luce.addColorStop(1, "rgb(34,40,50)");
  g.fillStyle = luce;
  g.fillRect(0, 0, w, h);
  g.restore();
  foglioCotto = c;
  return c;
}

const s01 = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};
const mixN = (a: number, b: number, k: number) => a + (b - a) * k;

/** Micro-sequenza «carta-stelle» (nota dell'autore, 6–7 dicembre 2026): la riga del registro si scrive prima a
 *  inchiostro blu-nero sul foglio di carta (`meta = 0`), poi il foglio si dissolve lasciando emergere dietro di sé
 *  lo spazio profondo con la galassia mentre la scritta resta ferma e vira dolcemente al bianco-avorio luminoso
 *  (`meta = 1`), e infine svanisce (`alfa` da 1 a 0) prima che salgano i titoli di coda. */
export function disegnaRegistroVersoCielo(
  g: CanvasRenderingContext2D,
  area: Area,
  righe: readonly RigaScritta[],
  t: number,
  ridotto: boolean,
  meta: number,
  alfa = 1,
): void {
  const { x, y, w, h } = area;
  const m = Math.max(0, Math.min(1, meta));
  // Il foglio recede per primo; il tratto vira in modo pieno dal blu-nero all'avorio, e sia l'ombra morbida
  // sia l'alone stellare nascono solo quando la carta è ormai quasi scomparsa (zero contorni scuri sulla carta!)
  const cartaOp = 1 - s01(m / 0.78);
  const inchiostroT = s01((m - 0.08) / 0.62);
  const ombraCielo = s01((m - 0.56) / 0.42);
  const aloneCielo = s01((m - 0.58) / 0.42);

  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();

  if (cartaOp > 0.002) {
    // Leggero scurimento caldo mentre la carta svanisce nello spazio profondo
    g.globalAlpha = cartaOp;
    g.drawImage(ilFoglio(), x, y, w, h);
    if (m > 0.002) {
      g.fillStyle = `rgba(4,6,12,${(0.45 * s01(m / 0.65) * cartaOp).toFixed(3)})`;
      g.fillRect(x, y, w, h);
    }
    g.globalAlpha = 1;
  }

  if (alfa > 0.002) {
    // La leggera inclinazione del foglio si raddrizza impercettibilmente mentre la carta scompare
    g.save();
    g.translate(x + w / 2, y + h / 2);
    g.rotate(PAGINA.storta * (1 - s01(m)));
    g.translate(-w / 2, -h / 2);

    const misurate = righe.map((r) => rigaDi(r.testo));
    const piuLarga = Math.max(1, ...misurate.map((mr) => mr.larga));
    const s = (PAGINA.larga * w) / piuLarga;
    g.lineCap = "round";
    g.lineJoin = "round";

    const rCol = Math.round(mixN(20, 234, inchiostroT));
    const gCol = Math.round(mixN(28, 230, inchiostroT));
    const bCol = Math.round(mixN(44, 214, inchiostroT));
    const trattoCol = `rgb(${rCol},${gCol},${bCol})`;

    righe.forEach((r, i) => {
      const mr = misurate[i];
      const u = ridotto ? 1 : Math.max(0, Math.min(1, (t - r.da) / (r.a - r.da)));
      const a = alfa * (ridotto ? Math.max(0, Math.min(1, (t - r.da) / 1.2)) : 1);
      if (u <= 0 || a <= 0) return;
      const fin = u * mr.strada;
      const x0 = PAGINA.margine * w, y0 = (PAGINA.prima + i * PAGINA.passo) * h;
      const traccia = () => cammino(g, mr, fin, x0, y0, s);

      // Alone della carta assorbita (sparisce insieme alla carta, prima che il tratto schiarisca)
      const aloneCarta = cartaOp * (1 - inchiostroT);
      if (aloneCarta > 0.005) {
        g.globalAlpha = 0.16 * aloneCarta * a;
        g.strokeStyle = "#1c2a44";
        g.lineWidth = Math.max(1.6, s * 46);
        traccia();
      }
      // Alone stellare morbido quando la scritta è diventata bianca sulle stelle
      if (aloneCielo > 0.002) {
        g.globalAlpha = 0.07 * aloneCielo * a;
        g.strokeStyle = "#eae6d6";
        g.lineWidth = Math.max(5, s * 100);
        traccia();
        g.globalAlpha = 0.15 * aloneCielo * a;
        g.lineWidth = Math.max(2.6, s * 54);
        traccia();
      }
      // Tratto principale: da inchiostro blu-nero (s*21) ad avorio luminoso (s*27) con ombra gaussiana sulle stelle
      g.save();
      if (ombraCielo > 0.005) {
        g.shadowColor = `rgba(3,5,11,${(0.92 * ombraCielo * a).toFixed(3)})`;
        g.shadowBlur = Math.max(10, s * 130);
      }
      g.globalAlpha = mixN(0.92, 0.96, inchiostroT) * a;
      g.strokeStyle = trattoCol;
      g.lineWidth = Math.max(1.2, s * mixN(21, 27, inchiostroT));
      traccia();
      g.restore();
    });
    g.globalAlpha = 1;
    g.restore();
  }

  g.restore();
}
