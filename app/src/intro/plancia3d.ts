// ============================================================================
//  La plancia 3D della Santa Maria in WebGL2 (documento 09, §21):
//  carica il modello esportato da Blender (`strumenti/intro/esporta_plancia.py`)
//  con il poster sulla paratia sinistra, i display rifiniti, il foro vero
//  nell'oblò e le mappe di luce cotte da Cycles (base, pbr, luce GI, panorama
//  dei riflessi).
//  Disegna dal vivo dentro lo stesso contesto WebGL2 di `Scala` (`scala.ts`):
//    1. lo spazio fuori (stelle, fuso nero, fascio del faro) attraverso il
//       foro vero dell'oblò, più le quattro stelle che il bordo del fuso copre;
//    2. la cabina 3D opaca con luce indiretta di Cycles + luci dinamiche PBR
//       dal vivo (plafoniere, spia arancione, radar verde, spia rossa di
//       prossimità, relè del faro, rimbalzo del faro dall'oblò) e riflessi
//       d'ambiente dal panorama interno;
//    3. i vetri ottici curvi (oblò, lastrina lucida del mini-display, CRT,
//       manometri, cupola della spia arancione) con riflessi Fresnel reali;
//    4. la profondità di campo ottica (bokeh circolare guidato dallo Z-buffer)
//       che sposta il fuoco in C dal monitor del radar fino all'oblò e alle
//       stelle fuori, e l'arretramento 3D con parallasse reale in H.
// ============================================================================
import { riprova } from "../lib/riprova.ts";
import type { Ottica } from "./scala.ts";

type V3 = [number, number, number];

const fra = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const morbido = (x: number) => x * x * (3 - 2 * x);

/** I momenti della scaletta che servono alla regia della plancia 3D (passati da Intro.tsx, così nessun ciclo d'import). */
export interface TempiPlancia3D {
  C0: number;
  D0: number;
  E0: number;
  fuoco: [number, number];
  faro: number;
  arretra1: number;
  taglioH: number;
}

export interface DatiPlancia3D {
  vertici: number;
  triangoliOpachi: number;
  triangoliVetri: number;
  cameraPrincipale: { pos: V3; avanti: V3; fovOrizzontaleGradi: number };
  oblo: { centro: V3; raggio: number };
  radar: { centro: V3; spiaRossa: V3; rele: V3 };
  poster: { centro: V3 };
  luci: { plafonieraSX: V3; plafonieraDX: V3; spiaArancione: V3 };
}

export interface CameraPlancia3D {
  pos: V3;
  mira: V3;
  /** campo visivo orizzontale su un quadro 2,39:1 (radianti) */
  fovX: number;
  /** distanza di messa a fuoco in metri (12 = infinito / spazio fuori) */
  fuocoDist: number;
  /** intensità della sfocatura ottica in scala diottrica (0 = tutto a fuoco, ~1,15 = fuoco corto da cinema) */
  apertura: number;
  /** quanto siamo dentro il vetro dell'oblò all'inizio di H (0..1) */
  nelVetro: number;
}

export type RipresaPlanciaFinale = "risveglio" | "oblo" | "plancia" | "radio" | "comandi" | "reattore" | "luci" | "scanner" | "radar" | "finestra";

export interface StatoPlancia3DFinale {
  ripresa: RipresaPlanciaFinale;
  k: number;
  t: number;
  fuoco: number;
  seme: number;
  mensola: number;
  radio: number;
  colonne: number;
  bio?: number;
  grafici: number;
  motore: number;
  asse: number;
  /** il quarto schermo, quello del reattore (43, §19 e §21): quanto si è alzata la sua onda, e quanta luce fa (0–1) */
  onda: readonly [number, number];
  /** «La prima nota», le due luci: quanto sono spenti gli schermi di sotto, il grafico di sopra, il radar, la console e
   *  le plafoniere (0–1) */
  spente?: readonly number[];
  /** «Mani vuote»: sullo schermo largo della console c'è la memoria del multiscanner, senza registrazioni */
  memoria?: boolean;
  ridotta: boolean;
  ridotto: boolean;
}

/** «La prima nota»: il seme sul ripiano, dove lo mette il progetto di Blender (`mano_plancia3d.py`), e quanto è grande:
 *  i tre raggi e di quanti gradi è girato sul piano. Nella plancia larga è piccolo, ma c'è. */
const SEME = { posto: [0.24, 0.869, 0.46] as V3, raggi: [0.0124, 0.0106, 0.0205] as V3, gira: 52 };

/** La pagina del multiscanner sullo schermo largo della console («Mani vuote»): lo stesso vetro grigio e le stesse righe
 *  scure della pagina di navigazione (`lcd_centro.webp`), con dentro niente. */
function paginaMemoria(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 864;
  const g = c.getContext("2d")!;
  const scuro = "#0f161d", medio = "#36424b", fondo = "#a2a8a4";
  g.fillStyle = fondo;
  g.fillRect(0, 0, 2048, 864);
  // il vetro più scuro verso i bordi, e la trama dei suoi punti
  const ombra = g.createRadialGradient(1024, 432, 380, 1024, 432, 1180);
  ombra.addColorStop(0, "rgba(20,28,32,0)");
  ombra.addColorStop(1, "rgba(20,28,32,0.22)");
  g.fillStyle = ombra;
  g.fillRect(0, 0, 2048, 864);
  g.fillStyle = "rgba(20,30,34,0.045)";
  for (let x = 0; x < 2048; x += 6) g.fillRect(x, 0, 2, 864);
  for (let y = 0; y < 864; y += 6) g.fillRect(0, y, 2048, 2);
  g.textBaseline = "middle";
  // le lettere dei cristalli liquidi fanno un'ombra sul fondo del vetro
  const scrivi = (testo: string, x: number, y: number, corpo: number, colore = scuro, allinea: CanvasTextAlign = "left") => {
    g.font = `600 ${corpo}px "IBM Plex Mono", Consolas, monospace`;
    g.textAlign = allinea;
    g.shadowColor = "rgba(15,22,29,0.30)";
    g.shadowOffsetX = 4;
    g.shadowOffsetY = 5;
    g.shadowBlur = 3;
    g.fillStyle = colore;
    g.fillText(testo, x, y);
    g.shadowColor = "transparent";
  };
  g.strokeStyle = scuro;
  g.lineWidth = 6;
  g.strokeRect(32, 30, 1984, 802);
  g.fillStyle = "#26323b";
  g.fillRect(44, 42, 1960, 98);
  scrivi("MULTISCANNER // MEMORIA", 74, 94, 56, "#c3c9c5");
  scrivi("COLLEGATO", 1974, 94, 44, "#c3c9c5", "right");
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(32, 152);
  g.lineTo(2016, 152);
  g.moveTo(32, 640);
  g.lineTo(2016, 640);
  g.stroke();
  // il riquadro dove starebbero le scansioni: la griglia, e nessuna traccia
  g.strokeStyle = "rgba(54,66,75,0.42)";
  g.lineWidth = 2;
  g.beginPath();
  for (let x = 32 + 124; x < 2016; x += 124) {
    g.moveTo(x, 155);
    g.lineTo(x, 637);
  }
  for (let y = 152 + 122; y < 640; y += 122) {
    g.moveTo(35, y);
    g.lineTo(2013, y);
  }
  g.stroke();
  g.fillStyle = fondo;
  g.fillRect(280, 300, 1488, 190);
  g.strokeStyle = scuro;
  g.lineWidth = 6;
  g.strokeRect(280, 300, 1488, 190);
  scrivi("NESSUNA REGISTRAZIONE", 1024, 399, 112, scuro, "center");
  [["SCANSIONI", "0"], ["IMMAGINI", "0"], ["VOCI", "0"]].forEach(([nome, quante], i) => {
    const x = 32 + (1984 / 3) * i;
    if (i) {
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(x, 640);
      g.lineTo(x, 832);
      g.stroke();
    }
    scrivi(nome, x + 46, 738, 62, medio);
    scrivi(quante, x + 1984 / 3 - 50, 738, 92, scuro, "right");
  });
  return c;
}

/** La mandorla del seme, in triangoli: posizione e normale di ogni vertice, nel mondo. */
function formaDelSeme(): Float32Array {
  const punte = 18, spicchi = 16, [a, b, c] = SEME.raggi, g = rad(SEME.gira);
  const punto = (i: number, j: number) => {
    const z = -Math.cos((Math.PI * i) / punte), r = Math.pow(Math.max(0, 1 - z * z), 0.72), f = (2 * Math.PI * j) / spicchi;
    const x = r * Math.cos(f) * a, y = r * Math.sin(f) * b, zz = z * c;
    const n = norm([Math.cos(f) / a, Math.sin(f) / b, (1.44 * z * Math.pow(Math.max(0.02, 1 - z * z), -0.28)) / c]);
    const gira = ([p, q, s]: V3): V3 => [p * Math.cos(g) + s * Math.sin(g), q, -p * Math.sin(g) + s * Math.cos(g)];
    const P = gira([x, y, zz]), N = gira(n);
    return [P[0] + SEME.posto[0], P[1] + SEME.posto[1], P[2] + SEME.posto[2], ...N];
  };
  const v: number[] = [];
  for (let i = 0; i < punte; i++)
    for (let j = 0; j < spicchi; j++) for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) v.push(...punto(i + p, j + q));
  return new Float32Array(v);
}

// ---- vettori e matrici -----------------------------------------------------
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const croce = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const rad = (g: number) => (g * Math.PI) / 180;

function basiCamera(pos: V3, mira: V3) {
  const avanti = norm([mira[0] - pos[0], mira[1] - pos[1], mira[2] - pos[2]]);
  const destra = norm(croce(avanti, [0, 1, 0]));
  const su = croce(destra, avanti);
  return { avanti, destra, su };
}

function matriceVP(pos: V3, destra: V3, su: V3, avanti: V3, fovY: number, aspetto: number, near = 0.05, far = 20.0): number[] {
  const fy = 1 / Math.tan(fovY / 2);
  const fx = fy / aspetto;
  const V = [
    destra[0], su[0], -avanti[0], 0,
    destra[1], su[1], -avanti[1], 0,
    destra[2], su[2], -avanti[2], 0,
    -(destra[0] * pos[0] + destra[1] * pos[1] + destra[2] * pos[2]),
    -(su[0] * pos[0] + su[1] * pos[1] + su[2] * pos[2]),
    avanti[0] * pos[0] + avanti[1] * pos[1] + avanti[2] * pos[2],
    1,
  ];
  const P = [
    fx, 0, 0, 0,
    0, fy, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
  ];
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += P[k * 4 + r] * V[c * 4 + k];
  return out;
}

function proietta(VP: number[], p: V3): { x: number; y: number; z: number } {
  const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12];
  const y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13];
  const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
  return { x: x / w, y: y / w, z: w };
}

/**
 * La regia 3D della camera dentro la plancia:
 *   C  vicina alla console e al monitor verde del radar, con l'oblò sopra; un micro-carrello lento
 *      crea parallasse reale, mentre il fuoco passa dal radar (1,28 m) allo spazio fuori (infinito).
 *   D  si accosta con dolcezza verso l'oblò mentre il relè ambra scatta e il faro illumina fuori.
 *   H  parte dal vetro dell'oblò (pieno quadro di stelle e fuso nero) e arretra su una curva
 *      logaritmica 3D fino alla camera principale esatta (poster a sinistra, poltrona in primo piano,
 *      console completa), pronta per trasformarsi nella telecamera di bordo.
 */
export function cameraPlancia3D(t: number, dati: DatiPlancia3D, tempi: TempiPlancia3D, ridotto: boolean): CameraPlancia3D {
  const { C0, D0, E0, fuoco, arretra1, taglioH } = tempi;
  const principalePos = dati.cameraPrincipale.pos;
  const principaleMira: V3 = [
    principalePos[0] + dati.cameraPrincipale.avanti[0] * 2.72,
    principalePos[1] + dati.cameraPrincipale.avanti[1] * 2.72,
    principalePos[2] + dati.cameraPrincipale.avanti[2] * 2.72,
  ];
  const fovPrincipale = rad(dati.cameraPrincipale.fovOrizzontaleGradi);
  const oblo = dati.oblo.centro;

  if (t >= C0 && t < E0) {
    const creep = ridotto ? 0 : fra(t, C0, D0);
    const spinta = ridotto ? 0 : morbido(fra(t, D0 + 0.35, E0));
    // C: console + monitor verde + spia rossa e relè in basso, oblò intero sopra, spigolo del poster a sinistra;
    // un micro-carrello lento crea parallasse 3D reale contro la paratia e l'oblò
    const posC0: V3 = [0.23, 1.20, 1.66];
    const posC1: V3 = [0.31, 1.25, 1.54];
    const posD: V3 = [0.44, 1.43, 0.96];
    const miraC0: V3 = [0.39, 1.15, 0.14];
    const miraC1: V3 = [0.41, 1.23, 0.08];
    const miraD: V3 = [oblo[0], oblo[1], oblo[2]];

    const pos = mix3(mix3(posC0, posC1, creep), posD, spinta);
    const mira = mix3(mix3(miraC0, miraC1, creep), miraD, spinta);

    // Respiro ottico dell'obiettivo durante il cambio di fuoco
    const kFuoco = morbido(fra(t, fuoco[0], fuoco[1]));
    const respiro = ridotto ? 1 : 1 - 0.018 * kFuoco;
    const fovX = mix(rad(61), rad(48), spinta) * respiro;

    // Distanza reale al monitor del radar all'inizio di C -> scivola otticamente fino all'infinito (spazio fuori)
    const distRadar = Math.hypot(dati.radar.centro[0] - pos[0], dati.radar.centro[1] - pos[1], dati.radar.centro[2] - pos[2]);
    // Interpolazione armonica in diottrie (1/distanza): così il piano di fuoco viaggia a passo ottico naturale!
    const diottrie = mix(1 / distRadar, 1 / 12.0, kFuoco);
    const fuocoDist = 1 / diottrie;
    // Apertura in scala diottrica: in C sfoca nettamente l'oblò e lo spazio quando il fuoco è sul radar,
    // e poi sfoca radar e bulloni quando il fuoco passa alle stelle; in D scende dolce così il bordo metallico
    // dell'oblò che scorre durante lo zoom resta pulito e senza artefatti di campionamento
    const apertura = mix(1.22, 0.24, spinta);
    return { pos, mira, fovX, fuocoDist, apertura, nelVetro: 0 };
  }

  // Scena H: dal vetro dell'oblò (solo spazio e fuso) fino alla camera principale esatta della plancia intera!
  if (ridotto) {
    return { pos: principalePos, mira: principaleMira, fovX: fovPrincipale, fuocoDist: 2.55, apertura: 0.04, nelVetro: 0 };
  }
  const u = morbido(fra(t, taglioH, arretra1));
  const e = Math.pow(u, 0.85);
  // Distanza Z davanti al vetro dell'oblò: parte a 0,275 m (ben davanti al labbro della cornice, zero tagli del piano
  // vicino!) con campo leggermente più largo, e arretra in scala logaritmica fino alla camera principale esatta
  const dz0 = 0.275;
  const dz1 = principalePos[2] - oblo[2];
  const dz = Math.exp(mix(Math.log(dz0), Math.log(dz1), e));
  const fz = (dz - dz0) / (dz1 - dz0);
  // All'inizio resta centrata sull'oblò, poi si apre dolcemente sull'asse della cabina (mostrando poster e poltrona!)
  const devia = Math.pow(fz, 1.35);
  const pos: V3 = [mix(oblo[0], principalePos[0], devia), mix(oblo[1], principalePos[1], devia), oblo[2] + dz];
  const mira: V3 = mix3(oblo, principaleMira, Math.pow(u, 1.4));
  const fovX = mix(rad(82), fovPrincipale, Math.pow(u, 0.9));
  // Profondità di campo: pulita sull'oblò in uscita e campo profondo sul totale della plancia
  const fuocoDist = mix(12.0, 2.55, morbido(fra(u, 0.15, 0.85)));
  const apertura = mix(0.06, 0.02, u);
  return { pos, mira, fovX, fuocoDist, apertura, nelVetro: 1 - morbido(fra(u, 0, 0.18)) };
}

/** La regia 3D della plancia per le cinque riprese interne del finale «Vivi» (con il poster sulla sinistra,
 *  la vista dalla poltrona, l'oblò con le sole stelle, la luce verde del seme, la radio ambra e i 4 CRT di destra). */
export function cameraPlancia3DFinale(st: StatoPlancia3DFinale): CameraPlancia3D {
  const k = st.ridotto ? 0.5 : st.k;
  if (st.ripresa === "risveglio") {
    return {
      pos: mix3([-0.24, 1.28, 1.72], [-0.18, 1.29, 1.64], k),
      mira: mix3([0.02, 1.28, 0.06], [0.04, 1.27, 0.06], k),
      fovX: mix(rad(88), rad(85), k),
      fuocoDist: 2.25,
      apertura: mix(2.6, 0.06, morbido(st.fuoco)),
      nelVetro: 0,
    };
  }
  if (st.ripresa === "oblo") {
    return {
      pos: mix3([0.24, 1.21, 1.60], [0.30, 1.24, 1.52], k),
      mira: mix3([0.40, 1.18, 0.12], [0.41, 1.20, 0.10], k),
      fovX: mix(rad(60), rad(58), k),
      fuocoDist: 1.55,
      apertura: 0.24,
      nelVetro: 0,
    };
  }
  if (st.ripresa === "plancia") {
    return {
      pos: mix3([-0.22, 1.27, 1.66], [-0.16, 1.26, 1.60], k),
      mira: [0.00, 1.22, 0.06],
      fovX: rad(85),
      fuocoDist: 2.1,
      apertura: 0.10,
      nelVetro: 0,
    };
  }
  if (st.ripresa === "radio") {
    // Inquadratura sul vero ricetrasmettitore radio della console (Console_Mod2: CMD KEYPAD // CH-04,
    // frequenza 04-882.5, SIG GAIN, LINK ACTV, leva/cursore, 4 interruttori a levetta e tastierino!)
    return {
      pos: mix3([-0.24, 1.24, 0.82], [-0.28, 1.22, 0.76], k),
      mira: [-0.45, 0.96, 0.27],
      fovX: rad(46),
      fuocoDist: 0.64,
      apertura: 0.28,
      nelVetro: 0,
    };
  }
  if (st.ripresa === "reattore") {
    // «La prima nota»: lo schermo del reattore da vicino, un poco di scorcio; la camera ci si accosta appena
    return {
      pos: mix3([0.52, 1.33, 1.18], [0.57, 1.335, 1.185], k),
      mira: [1.36, 1.394, 1.238],
      fovX: rad(39),
      fuocoDist: mix(0.84, 0.79, k),
      apertura: 0.30,
      nelVetro: 0,
    };
  }
  if (st.ripresa === "luci") {
    // «La prima nota»: la plancia larga dalla poltrona, con il seme sul ripiano, l'oblò e lo schermo del reattore;
    // mentre le luci si spengono la camera si stringe piano sulle due che restano
    const e = morbido(k) * 0.5 + k * 0.5;
    return {
      pos: mix3([-0.35, 1.42, 1.80], [-0.31, 1.415, 1.76], e),
      mira: mix3([0.72, 1.14, 0.4], [0.71, 1.135, 0.72], e),
      fovX: mix(1.42, 1.24, e),
      fuocoDist: 1.7,
      apertura: 0.10,
      nelVetro: 0,
    };
  }
  if (st.ripresa === "scanner") {
    // «Mani vuote»: lo schermo largo della console, dall'alto come lo guarda lui; la camera scende appena
    return {
      pos: mix3([-0.123, 1.275, 0.492], [-0.121, 1.258, 0.474], k),
      mira: [-0.115, 0.969, 0.252],
      fovX: rad(53),
      fuocoDist: mix(0.385, 0.365, k),
      apertura: 0.12,
      nelVetro: 0,
    };
  }
  if (st.ripresa === "radar") {
    // «Mani vuote»: il monitor del radar, di poco di scorcio
    return {
      pos: mix3([0.27, 1.115, 0.82], [0.285, 1.11, 0.795], k),
      mira: [0.39, 1.024, 0.30],
      fovX: rad(54),
      fuocoDist: mix(0.53, 0.505, k),
      apertura: 0.16,
      nelVetro: 0,
    };
  }
  if (st.ripresa === "finestra") {
    // «Mani vuote»: la griglia dell'aria in cima alla paratia («L'aria della plancia è buona.»), e da lì lo sguardo
    // scende piano sull'oblò, alle stelle («Per oggi, basta quella.»); con il movimento ridotto è già sull'oblò
    const e = st.ridotto ? 1 : morbido(fra(k, 0.16, 0.66));
    return {
      pos: mix3([0.47, 1.46, 1.02], [0.45, 1.455, 0.94 - 0.06 * k], e),
      mira: mix3([0.41, 1.86, 0.06], [0.44, 1.45, 0.02], e),
      fovX: rad(60),
      fuocoDist: mix(1.05, 0.95, e),
      apertura: 0.08,
      nelVetro: 0,
    };
  }
  // comandi: la parete destra con tutti e quattro i monitor interamente inquadrati mentre si svegliano
  return {
    pos: mix3([0.24, 1.25, 1.56], [0.30, 1.25, 1.50], k),
    mira: [1.34, 1.24, 1.06],
    fovX: rad(56),
    fuocoDist: 1.18,
    apertura: 0.26,
    nelVetro: 0,
  };
}

/** Calcola l'ottica di `Scala` perché lo spazio vivo cada esattamente dietro il cerchio 3D dell'oblò! */
export function otticaObloDa3D(
  cam: CameraPlancia3D,
  dati: DatiPlancia3D,
  quadro: { x: number; y: number; w: number; h: number },
  W: number,
  H: number,
): { ottica: Ottica; px: number; py: number; raggioPx: number; VP: number[]; basi: ReturnType<typeof basiCamera> } {
  const qw = quadro.w * W;
  const qh = quadro.h * H;
  const aspetto = qw / Math.max(qh, 1);
  // Mantiene lo stesso campo verticale del 2,39:1 nativo (plancia.webp = 3120×1305): quando le bande nere si
  // ritirano in H e il quadro vola nell'ovale, il taglio coincide al millimetro con `plancia.webp` senza deformarsi
  const ASP_BASE = 3120 / 1305;
  const fovY = 2 * Math.atan(Math.tan(cam.fovX / 2) / ASP_BASE);
  const basi = basiCamera(cam.pos, cam.mira);
  const VP = matriceVP(cam.pos, basi.destra, basi.su, basi.avanti, fovY, aspetto);

  const c = dati.oblo.centro;
  const r = dati.oblo.raggio * 1.08; // margine largo così non resta mai alcun filetto nero sul bordo del tubo 3D
  const pc = proietta(VP, c);
  const pdx = proietta(VP, [c[0] + r, c[1], c[2]]);
  const pdy = proietta(VP, [c[0], c[1] + r, c[2]]);

  // Coordinate in pixel del palco intero (0..W, 0..H, y dall'alto)
  const qx = quadro.x * W;
  const qy = quadro.y * H;
  const px = qx + (pc.x * 0.5 + 0.5) * qw;
  const py = qy + (0.5 - pc.y * 0.5) * qh;
  const rx = Math.abs(pdx.x - pc.x) * 0.5 * qw;
  const ry = Math.abs(pdy.y - pc.y) * 0.5 * qh;
  const R = Math.max(rx, ry, 2);

  // Da vicino (zoom di D e uscita di H), disegna lo spazio su tutto il quadro così la prospettiva del tubo
  // non può mai sfiorare il rettangolo di ritaglio
  const vicina = Math.abs(cam.pos[2] - c[2]) < 1.15;
  const x0 = vicina ? qx : Math.max(qx, px - R * 1.15);
  const y0 = vicina ? qy : Math.max(qy, py - R * 1.15);
  const x1 = vicina ? qx + qw : Math.min(qx + qw, px + R * 1.15);
  const y1 = vicina ? qy + qh : Math.min(qy + qh, py + R * 1.15);
  return {
    ottica: {
      sca: [(2 * R) / W, (2 * R) / H],
      off: [(2 * px) / W - 1, 1 - (2 * py) / H],
      quadrata: true,
      ritaglio: [x0 / W, y0 / H, Math.max(0, x1 - x0) / W, Math.max(0, y1 - y0) / H],
    },
    px,
    py,
    raggioPx: R,
    VP,
    basi,
  };
}

// ============================================================================
//  Gli shader WebGL2 della plancia 3D (HDR lineare + luce Cycles + DoF)
// ============================================================================
const TESTA = `#version 300 es
precision highp float;
`;

const VS_PIENO = TESTA + `
layout(location = 0) in vec2 a; out vec2 uv;
void main(){ uv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`;

const VS_PLANCIA = TESTA + `
layout(location = 0) in vec3 aP;
layout(location = 1) in vec4 aN;
layout(location = 2) in vec2 aUV0;
layout(location = 3) in vec2 aUV1;
layout(location = 4) in vec4 aC;
uniform mat4 uVP;
out vec3 vPos;
out vec3 vNor;
out vec2 vUV0;
out vec2 vUV1;
out vec3 vCol;
flat out int vTipo;
flat out int vSub;
void main(){
  vPos = aP;
  vNor = aN.xyz;
  vUV0 = aUV0;
  vUV1 = aUV1;
  vCol = aC.rgb;
  vTipo = int(aC.a * 255.0 + 0.5);
  vSub = int(round(aN.w * 127.0));
  gl_Position = uVP * vec4(aP, 1.0);
}`;

const FS_PLANCIA = TESTA + `
in vec3 vPos;
in vec3 vNor;
in vec2 vUV0;
in vec2 vUV1;
in vec3 vCol;
flat in int vTipo;
flat in int vSub;
out vec4 o;

uniform sampler2D uBase;
uniform sampler2D uPbr;
uniform sampler2D uLuce;
uniform sampler2D uAmbiente;
uniform sampler2D uPoster;
uniform sampler2D uLcdCentro;
uniform sampler2D uLcdSinistra;
uniform sampler2D uPannelli;
uniform sampler2D uRadar;

uniform vec3 uOcchio;
uniform vec3 uPlafSX, uPlafDX, uSpiaAra, uPosRadar, uPosRosso, uPosRele, uPosOblo, uPosSeme;
uniform float uRadarVivo, uRosso, uRele, uFaro, uT;
uniform vec4 uSchermi;
uniform float uSeme, uRadioLuce, uMotoreLuce, uBuio, uAsse;
// l'onda sullo schermo del reattore (zero: la linea piatta, come nell'apertura), la sua luce, dove è arrivata; in «La
// prima nota» la console spenta, il corpo del seme, gli schermi che si spengono senza il lampo
uniform vec3 uOnda;
uniform float uSpenta, uSemeCorpo, uQuieta;
// nei finali non c'è più niente lì fuori: il radar senza la macchia di luce, la spia rossa della prossimità spenta
uniform float uVuoto;
uniform int uPassataVetro;

const float PI = 3.14159265;

vec3 decodificaHDR(vec3 t, float scala) { return t * t * scala; }

vec3 campionaAmbiente(vec3 dir, float ruv) {
  float phi = atan(dir.x, -dir.z);
  float u = fract(0.5 + phi / (2.0 * PI));
  float v = clamp(0.5 - asin(clamp(dir.y, -1.0, 1.0)) / PI, 0.004, 0.996);
  float lod = clamp(ruv * ruv * 6.2, 0.0, 6.2);
  return decodificaHDR(textureLod(uAmbiente, vec2(u, v), lod).rgb, 6.0);
}

// Luce puntiforme PBR (Cook-Torrance GGX + diffusa lambertiana con decadimento fisico dolce)
vec3 lucePunto(vec3 P, vec3 N, vec3 V, vec3 alb, float met, float ruv, vec3 lPos, vec3 lCol, float raggio) {
  vec3 d = lPos - P;
  float dist2 = dot(d, d);
  float att = 1.0 / (dist2 + raggio * raggio);
  vec3 L = d * inversesqrt(max(dist2, 1e-6));
  float NL = max(dot(N, L), 0.0);
  if (NL <= 0.0) return vec3(0.0);
  float NV = max(dot(N, V), 1e-3);
  vec3 H = normalize(L + V);
  float NH = max(dot(N, H), 0.0);
  float VH = max(dot(V, H), 0.0);
  float a = max(ruv * ruv, 0.035);
  float a2 = a * a;
  float dd = NH * NH * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * dd * dd);
  float k = a * 0.5;
  float G = 0.25 / ((NV * (1.0 - k) + k) * (NL * (1.0 - k) + k));
  vec3 F0 = mix(vec3(0.04), alb, met);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - VH, 5.0);
  vec3 diff = alb * (1.0 - met) / PI;
  return (diff + F * D * G) * lCol * NL * att;
}

float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float rumore(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), f.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y), f.z);
}

void main() {
  vec3 N = normalize(vNor);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uOcchio - vPos);
  float NV = max(dot(N, V), 1e-3);

  // ---- PASSATA VETRI FISICI OTTICI (TRASPARENTI CON RIFLESSI FRESNEL E AMBIENTE!) ----
  if (uPassataVetro == 1) {
    vec3 R = reflect(-V, N);
    float fresnel = pow(1.0 - NV, 5.0);
    if (vSub == 3) {
      // Cupola Fresnel della spia arancione in alto a sinistra
      float trema = 0.94 + 0.06 * sin(uT * 4.3);
      vec3 bag = vec3(1.0, 0.30, 0.03) * (1.25 + 1.8 * (1.0 - NV)) * trema;
      o = vec4(bag, 0.42 + 0.35 * fresnel);
      return;
    }
    if (vSub == 1) {
      // Vetro curvo dell'oblò: perfettamente trasparente sul nero dello spazio, con solo un sottile riflesso freddo
      // della cabina (limitato così le plafoniere non stampano macchie bianche sul fuso nero) e l'ombra del tubo
      vec3 rif = min(campionaAmbiente(R, 0.16), vec3(0.42));
      vec2 du = vUV0 * 2.0 - 1.0;
      float rr = length(du);
      float ombraBordo = pow(clamp((rr - 0.78) / 0.22, 0.0, 1.0), 2.2) * 0.56;
      float arco = exp(-pow((length(vUV0 - vec2(0.62, 0.30)) - 0.60) / 0.055, 2.0)) * clamp((0.6 - vUV0.x) / 0.35, 0.0, 1.0) * clamp((vUV0.y - 0.35) / 0.35, 0.0, 1.0);
      float F = 0.012 + 0.14 * fresnel;
      vec3 cVetro = rif * F * 0.32 + vec3(0.45, 0.58, 0.72) * arco * 0.042;
      // Quando il faro di prua si accende in D, il bordo alto del vetro prende appena un filo caldo (mai lattiginoso!)
      cVetro += vec3(0.95, 0.88, 0.74) * uFaro * (0.002 + 0.010 * smoothstep(0.50, 1.0, 1.0 - vUV0.y) * smoothstep(0.98, 0.45, rr));
      float alfa = clamp(F * 0.65 + ombraBordo + arco * 0.04, 0.0, 0.76);
      o = vec4(cVetro * (1.0 - ombraBordo * 0.75), alfa);
      return;
    }
    if (vSub == 2) {
      // Lastrina protettiva LUCIDA in vetro/policarbonato (Mod2 mini-display e Mod1 ambra!)
      vec3 rif = min(campionaAmbiente(R, 0.045), vec3(1.4));
      vec3 s1 = lucePunto(vPos, N, V, vec3(0.0), 0.0, 0.07, uPlafSX, vec3(0.75, 0.85, 0.96), 0.28);
      vec3 s2 = lucePunto(vPos, N, V, vec3(0.0), 0.0, 0.07, uPlafDX, vec3(0.70, 0.80, 0.90), 0.28);
      float F = 0.042 + 0.46 * fresnel;
      vec3 cLuc = rif * F * 0.55 + (s1 + s2) * 0.45;
      o = vec4(cLuc, clamp(F * 0.80 + 0.04, 0.0, 0.58));
      return;
    }
    // Vetri CRT curvi (monitor verde del radar, 4 monitor a destra, 3 manometri): riflesso discreto, mai bianco opaco
    vec3 rif = min(campionaAmbiente(R, 0.12), vec3(0.65));
    float F = 0.018 + 0.22 * fresnel;
    o = vec4(rif * F * 0.34, clamp(F * 0.60, 0.0, 0.34));
    return;
  }

  // ---- PASSATA OPACA: CABINA, POSTER, DISPLAY, RADAR VIVO, SPIE ----
  vec3 pbr = texture(uPbr, vUV1).rgb;
  vec3 gi = decodificaHDR(texture(uLuce, vUV1).rgb, 4.0);
  float giLum = dot(gi, vec3(0.2126, 0.7152, 0.0722));
  // Occlusione speculare fisica: gli angoli bui sotto la console restano profondi come in Cycles
  float occSpec = clamp(0.09 + 0.88 * pow(clamp(giLum, 0.0, 1.0), 0.78), 0.08, 1.02);

  vec3 alb = vec3(0.1);
  float ruv = clamp(pbr.r, 0.06, 0.96);
  float met = clamp(pbr.g, 0.0, 0.96);
  vec3 emi = vec3(0.0);

  if (vTipo == 0) {
    // Cabina completa cotta da Cycles (acciaio consumato, pelle, gommapiuma porosa, nastro telato, cavi, tasti)
    alb = texture(uBase, vUV1).rgb;
    float mpp = length(fwidth(vPos));
    float vicino = 1.0 - smoothstep(0.0008, 0.005, mpp);
    float gr = rumore(vPos * 95.0) - 0.5;
    alb *= 1.0 + vicino * 0.10 * gr;
    ruv = clamp(ruv + vicino * 0.08 * gr, 0.06, 0.96);
  } else if (vTipo == 1) {
    // Poster «SILENCE DOES NOT EXIST» in carta serigrafica opaca
    alb = texture(uPoster, vUV0).rgb;
    ruv = 0.84;
    met = 0.0;
  } else if (vTipo == 2) {
    // Display LCD centrale largo: NON retroilluminato, passivo opaco antiriflesso (sfondo chiaro su grafici scuri!).
    // Lo schermo è incassato nella cornice: il substrato riflettente argento-avorio raccoglie la luce morbida
    // delle plafoniere soprastanti con una sottile ombra naturale lungo il bordo dell'incasso
    alb = texture(uLcdCentro, vUV0).rgb;
    ruv = 0.58;
    met = 0.04;
    float bordo = smoothstep(0.0, 0.045, vUV0.x) * smoothstep(0.0, 0.045, 1.0 - vUV0.x)
                * smoothstep(0.0, 0.075, vUV0.y) * smoothstep(0.0, 0.075, 1.0 - vUV0.y);
    float ombraIncasso = mix(0.72, 1.0, bordo);
    emi = alb * vec3(0.74, 0.77, 0.74) * ombraIncasso;
  } else if (vTipo == 3) {
    // Mini-display radio/comandi (Console_Mod2: CMD KEYPAD // CH-04, 04-882.5, SIG GAIN, LINK ACTV)
    alb = texture(uLcdSinistra, vUV0).rgb;
    ruv = 0.24;
    met = 0.0;
    emi = alb * (0.28 + 0.30 * uRadioLuce);
    if (uRadioLuce > 0.002) {
      // Impulso ambra vivo sul riquadro LINK ACTV (basso a destra) e oscillazione portante sulle barre SIG GAIN!
      float inLink = step(0.655, vUV0.x) * step(vUV0.x, 0.955) * step(0.71, vUV0.y) * step(vUV0.y, 0.925);
      float inSig = step(0.645, vUV0.x) * step(vUV0.x, 0.945) * step(0.24, vUV0.y) * step(vUV0.y, 0.43);
      float barId = floor((vUV0.x - 0.645) / 0.038);
      float barWave = 0.45 + 0.55 * sin(uT * 4.5 - barId * 0.75);
      float linkGlow = (0.38 + 0.62 * uRadioLuce) * inLink;
      emi = mix(emi, alb * vec3(1.15, 0.78, 0.34) + vec3(0.55, 0.26, 0.04) * uRadioLuce, linkGlow * 0.78);
      emi += vec3(0.85, 0.46, 0.10) * inSig * barWave * uRadioLuce * 0.28;
      // Sottile spia ambra di chiamata sul bordo alto a destra ("LOCK")
      float inLock = step(0.80, vUV0.x) * step(vUV0.x, 0.94) * step(0.03, vUV0.y) * step(vUV0.y, 0.13);
      emi += vec3(1.0, 0.54, 0.12) * inLock * uRadioLuce * 0.75;
    }
  } else if (vTipo == 4) {
    // Atlante 3×3 (in WebGL vUV0.y=0 è la riga alta!):
    //   rig 0: col 0 = SIG-A 24.8 Hz, col 1 = ENG-WARN, col 2 = BIO-MON 01
    //   rig 1: col 0 = AUX ON / LIFE-S, col 1 = PWR-A / AUX-1 / FUEL / CRYO, col 2 = manometro
    alb = texture(uPannelli, vUV0).rgb;
    if (vSub == 1) {
      int col = int(floor(vUV0.x * 3.0));
      int rig = int(floor(vUV0.y * 3.0));
      vec2 cuv = clamp((fract(vUV0 * 3.0) - 0.015) / 0.97, 0.0, 1.0);
      float scan = 0.93 + 0.07 * sin(cuv.y * 230.0 + uT * 10.0);

      if (col == 1 && rig == 1) {
        // Pannello sinistro PWR-A / AUX-1 / FUEL / CRYO: sempre acceso tenue
        emi = alb * 0.62;
      } else {
        // Uno dei 4 monitor CRT della parete destra: si accendono uno dopo l'altro e si animano dal vivo!
        float w = 1.0;
        if (col == 0 && rig == 1) w = uSchermi.x;      // 1°: AUX ON / LIFE-S (su «Sblocco»)
        else if (col == 2 && rig == 0) w = uSchermi.w; // 2°: BIO-MON 01 (dopo «Sblocco»)
        else if (col == 0 && rig == 0) w = uSchermi.y; // 3°: SIG-A / giroscopi (su «rimetto»)
        else if (col == 1 && rig == 0) w = uSchermi.z; // 4°: il reattore (su «do mezza spinta»)

        // Apertura raster del tubo catodico dal centro verticale + leggero lampo di accensione
        float banda = smoothstep(0.0, 0.50, w);
        float visY = smoothstep(banda * 0.54 + 0.025, banda * 0.54 - 0.018, abs(cuv.y - 0.5));
        float acceso = visY * smoothstep(0.01, 0.35, w);
        float flash = exp(-pow((w - 0.24) / 0.13, 2.0)) * 0.72 * visY * step(0.01, w) * step(w, 0.99) * (1.0 - uQuieta);
        vec3 baseEmi = alb * (0.78 * acceso * scan);

        if (col == 0 && rig == 1 && acceso > 0.01) {
          // 1° AUX ON / LIFE-S: le due barre di stato in basso si riempiono progressivamente all'avvio
          float inBarY = step(0.75, cuv.y) * step(cuv.y, 0.85);
          float inSX = step(0.11, cuv.x) * step(cuv.x, 0.45);
          float inDX = step(0.55, cuv.x) * step(cuv.x, 0.89);
          float fillSX = smoothstep(0.0, 0.06, w * 0.95 - (cuv.x - 0.11) / 0.34);
          float fillDX = smoothstep(0.0, 0.06, max(0.0, w * 1.15 - 0.18) - (cuv.x - 0.55) / 0.34);
          float pulse = 0.88 + 0.12 * sin(uT * 2.8);
          baseEmi *= mix(1.0, (inSX * fillSX + inDX * fillDX) * pulse, inBarY * (inSX + inDX));
          baseEmi += vec3(0.12, 0.55, 0.22) * inBarY * (inSX * fillSX + inDX * fillDX) * 0.35 * acceso;
        } else if (col == 2 && rig == 0 && acceso > 0.01) {
          // 2° BIO-MON 01: spazzata oscilloscopio a fosfori verdi che scorre dal vivo lungo ECG e onda bassa!
          float inWave = step(0.14, cuv.y) * step(cuv.y, 0.84);
          float sw = fract(uT * 0.44);
          float dx = fract(sw - cuv.x);
          float coda = 0.36 + 0.95 * exp(-dx * 2.8);
          float testa = exp(-dx * 46.0) * smoothstep(0.12, 0.45, alb.g);
          baseEmi *= mix(1.0, coda, inWave);
          baseEmi += vec3(0.45, 1.35, 0.65) * testa * inWave * acceso;
        } else if (col == 0 && rig == 0 && acceso > 0.01) {
          // 3° SIG-A 24.8 Hz: traccia viva in alto + equalizzatore a barre danzanti + asse giroscopi che si livella!
          float inTop = step(0.13, cuv.y) * step(cuv.y, 0.62);
          float sw = fract(uT * 0.58);
          float dx = fract(sw - cuv.x);
          baseEmi *= mix(1.0, 0.42 + 0.88 * exp(-dx * 2.6), inTop);
          baseEmi += vec3(0.35, 1.25, 0.55) * exp(-dx * 42.0) * smoothstep(0.14, 0.45, alb.g) * inTop * acceso;
          // Barre verticali equalizzatore in basso (16 colonne animate in altezza)
          float inEq = step(0.64, cuv.y) * step(cuv.y, 0.86);
          if (inEq > 0.5) {
            float bi = floor(cuv.x * 16.0);
            float hNorm = 0.25 + 0.75 * (0.5 + 0.5 * sin(uT * (3.2 + mod(bi * 1.41, 2.6)) + bi * 2.13));
            float yDalBasso = clamp((0.86 - cuv.y) / 0.22, 0.0, 1.0);
            float onBar = smoothstep(hNorm + 0.08, hNorm - 0.04, yDalBasso);
            baseEmi *= mix(0.22, 1.28, onBar);
          }
          // Orizzonte dei giroscopi che oscilla e si fissa in asse su «rimetto i giroscopi in asse»
          if (uAsse >= 0.0) {
            vec2 p0 = cuv - vec2(0.5, 0.37);
            float ang = 0.34 * exp(-uAsse / 0.85) * cos(6.28318 * uAsse / 1.15);
            float ca = cos(ang), sa = sin(ang);
            vec2 p = vec2(p0.x * ca - p0.y * sa, p0.x * sa + p0.y * ca);
            float linea = smoothstep(0.016, 0.003, abs(p.y)) * smoothstep(0.38, 0.31, abs(p.x));
            float tacca = smoothstep(0.013, 0.003, abs(p.x)) * smoothstep(0.06, 0.038, abs(p.y));
            float vis = smoothstep(0.0, 0.35, uAsse) * (1.0 - 0.45 * smoothstep(2.8, 4.4, uAsse));
            baseEmi += vec3(0.55, 1.50, 0.78) * max(linea, tacca) * vis * acceso;
          }
        } else if (col == 1 && rig == 0 && acceso > 0.01) {
          // 4° il reattore: una linea ambra, piatta finché è al minimo (nell'apertura e nell'ovale), che nei finali diventa
          // un'onda larga e lenta con la sua luce (in «Vivi» quando lui dà la spinta, in «La prima nota» quando il
          // reattore ricomincia a cantare)
          alb = vec3(0.016, 0.013, 0.010);
          vec2 px = fwidth(cuv);
          vec2 quadri = cuv * vec2(8.0, 10.0);
          vec2 lq = abs(fract(quadri + 0.5) - 0.5) / max(fwidth(quadri), 1e-4);
          float griglia = max(1.0 - smoothstep(0.35, 1.1, lq.x), 1.0 - smoothstep(0.35, 1.1, lq.y));
          float x = 6.28318 * (cuv.x * 2.0 - uOnda.z);
          float alta = 0.205 * uOnda.x * (0.80 + 0.20 * uOnda.y);
          float centro = 0.5 + alta * sin(x);
          float pende = alta * cos(x) * 12.566;
          float d = abs(cuv.y - centro) / sqrt(1.0 + pende * pende * 1.3);
          float spessa = max(0.009, px.y * 0.9);
          float linea = 1.0 - smoothstep(spessa * 0.55, spessa * 1.55, d);
          float luce = mix(0.62, 0.40 + 0.95 * uOnda.y, smoothstep(0.0, 0.25, uOnda.x));
          float orlo = smoothstep(0.0, 0.06, cuv.x) * smoothstep(0.0, 0.06, 1.0 - cuv.x);
          baseEmi = vec3(0.0085, 0.0030, 0.0006) * (0.5 + luce) + vec3(0.034, 0.013, 0.0024) * griglia * (0.35 + 0.65 * luce);
          baseEmi += orlo * luce * (vec3(1.75, 0.82, 0.20) * linea + vec3(0.42, 0.155, 0.022) * exp(-d * d / 0.0010) + vec3(0.050, 0.017, 0.0024) * exp(-d / 0.09));
          baseEmi *= acceso * scan;
        }

        vec3 flashCol = (col == 1 && rig == 0) ? vec3(1.0, 0.62, 0.20) : vec3(0.45, 1.0, 0.62);
        emi = baseEmi + flashCol * flash;
        // Quando lo schermo CRT è spento in attesa mostra vero vetro catodico scuro uniforme (zero grafiche fantasma!)
        alb = mix(vec3(0.014, 0.018, 0.016), alb, acceso);
      }
      ruv = 0.22;
      met = 0.0;
    } else {
      ruv = 0.55;
      met = 0.04;
    }
  } else if (vTipo == 5) {
    // Monitor verde del radar: tessitura viva aggiornata a ogni fotogramma, verde fosforo pulito e leggibile
    vec3 radCol = texture(uRadar, vUV0).rgb;
    alb = radCol * (0.28 * min(uRadarVivo, 1.0));
    emi = radCol * (0.94 * uRadarVivo);
    ruv = 0.20;
    met = 0.0;
  } else if (vTipo == 7) {
    // Spia rossa della prossimità sotto il monitor verde
    alb = vec3(0.18, 0.03, 0.02);
    emi = vec3(1.0, 0.14, 0.07) * (0.20 + 3.4 * uRosso) * (1.0 - uVuoto);
    // (la luce cotta in Blender è quella della spia accesa)
    gi *= 1.0 - 0.94 * uVuoto;
    ruv = 0.22;
    met = 0.0;
  } else if (vTipo == 8) {
    // Tasto del relè del faro (si accende ambra quando il faro parte in D!)
    alb = vec3(0.14, 0.11, 0.08);
    emi = vec3(1.0, 0.54, 0.12) * (2.6 * uRele);
    ruv = 0.25;
    met = 0.0;
  } else if (vTipo == 9) {
    // Plafoniere al soffitto e filamento incandescente della spia arancione
    alb = vCol;
    emi = (vSub == 2) ? vec3(1.0, 0.30, 0.02) * 7.5 : vec3(0.86, 0.93, 1.0) * 3.8;
    ruv = 0.15;
    met = 0.0;
  } else if (vTipo == 10) {
    // «La prima nota»: il seme sul ripiano, scuro, con le sue vene verdi accese da dentro
    float vene = smoothstep(0.10, 0.0, abs(rumore(vPos * 210.0) - 0.5));
    alb = vec3(0.060, 0.058, 0.030);
    ruv = 0.34;
    met = 0.0;
    gi = vec3(0.16, 0.19, 0.22);
    occSpec = 0.5;
    emi = (vec3(0.05, 0.62, 0.22) + vec3(0.35, 1.9, 0.85) * vene) * uSemeCorpo;
  }
  // la console che si spegne: i suoi schermi bianchi, il pannello di sinistra, le plafoniere, la spia
  if (vTipo == 2 || vTipo == 3 || vTipo == 7 || vTipo == 9 || (vTipo == 4 && vPos.x < 0.0)) emi *= 1.0 - uSpenta;
  // e i tasti bianchi e la carta del poster, che nel buio resterebbero le cose più chiare
  if (uSpenta > 0.0) alb *= 1.0 - 0.62 * uSpenta * smoothstep(0.30, 0.70, max(alb.r, max(alb.g, alb.b)));

  // 1. Diffusa fisica dalla cottura Cycles GI (profondità e contrasto coerenti con plancia.webp!)
  vec3 c = alb * (1.0 - met * 0.86) * gi * 0.68;

  // 2. Riflessi d'ambiente PBR dal panorama Cycles interno: sul pianale superiore della console attenuati e satinati
  //    così i due neon del soffitto non stampano due strisce bianche nette sulla superficie metallica!
  vec3 R = reflect(-V, N);
  float pianoConsole = (vTipo == 0) ? smoothstep(0.42, 0.82, N.y) * smoothstep(1.22, 0.96, vPos.y) : 0.0;
  float ruvEnv = mix(ruv, max(ruv, 0.86), pianoConsole);
  vec3 F0 = mix(vec3(0.04), alb, met);
  vec3 Fenv = F0 + (max(vec3(1.0 - ruvEnv), F0) - F0) * pow(1.0 - NV, 5.0);
  vec3 env = campionaAmbiente(R, ruvEnv);
  env = env / (1.0 + env * mix(0.28, 1.65, pianoConsole));
  c += env * Fenv * occSpec * (0.22 + 0.34 * met) * mix(1.0, 0.55, pianoConsole);

  // 3. Luci dinamiche reali dal vivo (riflessi sui metalli + luci che cambiano con la regia!)
  float ruvPlaf = max(ruv, mix(0.18, 0.62, pianoConsole));
  float kPlaf = mix(1.0, 0.42, pianoConsole);
  c += lucePunto(vPos, N, V, vec3(0.0), met, ruvPlaf, uPlafSX, vec3(0.90, 0.96, 1.04) * 0.42 * kPlaf, 0.48) * occSpec;
  c += lucePunto(vPos, N, V, vec3(0.0), met, ruvPlaf, uPlafDX, vec3(0.88, 0.94, 1.02) * 0.38 * kPlaf, 0.48) * occSpec;
  float tremaAra = 0.95 + 0.05 * sin(uT * 4.3);
  c += lucePunto(vPos, N, V, alb * 0.35, met, max(ruv, 0.16), uSpiaAra, vec3(1.0, 0.28, 0.02) * 0.85 * tremaAra, 0.18) * occSpec;

  // Luce verde viva del radar a fosforo (illumina la console, i tasti e il bordo basso dell'oblò!)
  // sul suo stesso vetro fa una macchia tonda, che nell'apertura sembra il relitto: nei finali non c'è
  float kRadar = (vTipo == 2) ? 0.42 : (vTipo == 5) ? 1.0 - uVuoto : 1.0;
  c += lucePunto(vPos, N, V, alb, met, ruv, uPosRadar + vec3(0.0, 0.02, 0.12), vec3(0.16, 0.92, 0.36) * (0.22 * uRadarVivo * kRadar), 0.22);

  // Luce rossa pulsante della spia di prossimità sulla console
  if (uRosso > 0.01) {
    c += lucePunto(vPos, N, V, alb, met, ruv, uPosRosso + vec3(0.0, 0.01, 0.035), vec3(1.0, 0.15, 0.07) * (0.042 * uRosso), 0.08);
  }
  // Luce ambra del relè del faro quando scatta in D
  if (uRele > 0.01) {
    c += lucePunto(vPos, N, V, alb, met, ruv, uPosRele + vec3(0.0, 0.01, 0.035), vec3(1.0, 0.54, 0.12) * (0.036 * uRele), 0.08);
  }
  // Riverbero del faro di prua che entra dall'oblò quando si accende in D (illumina la ghiera e la console!)
  if (uFaro > 0.005) {
    c += lucePunto(vPos, N, V, alb, met, ruv, uPosOblo - vec3(0.0, -0.05, 0.32), vec3(0.92, 0.90, 0.84) * (0.24 * uFaro), 0.38);
  }
  // Luce dinamica del seme nel finale «Vivi» (dal pugno sul bracciolo o dal ripiano)
  if (uSeme > 0.004) {
    c += lucePunto(vPos, N, V, alb, met, ruv, uPosSeme, vec3(0.18, 1.0, 0.44) * (1.25 * uSeme), 0.38);
  }
  // Luce calda ambra della radio che chiama (Yusuf) sul ricetrasmettitore Console_Mod2 (CH-04 / 04-882.5)
  if (uRadioLuce > 0.004) {
    c += lucePunto(vPos, N, V, alb, met, ruv, vec3(-0.44, 1.05, 0.28), vec3(1.0, 0.56, 0.14) * (0.34 * uRadioLuce), 0.22);
  }
  // Riverbero caldo del monitor del motore quando si sveglia in «comandi»
  // (non sui vetri degli schermi: ci lascerebbe una macchia tonda)
  if (uMotoreLuce > 0.004 && !(vTipo == 4 && vSub == 1)) {
    c += lucePunto(vPos, N, V, alb, met, ruv, vec3(1.18, 1.38, 1.02), vec3(1.0, 0.48, 0.10) * (0.48 * uMotoreLuce), 0.36);
  }
  if (uBuio > 0.001) {
    c *= (1.0 - 0.34 * uBuio);
  }

  // Esposizione tarata al millimetro su uEsp=1,55 di Scala perché combaci con plancia.webp (Cycles AgX)
  o = vec4((c + emi) * 0.66, 1.0);
}`;

// Passata leggerissima di profondità lineare in metri (codificata su 16 bit in RG: precisione sotto il millimetro!)
const VS_PROF = TESTA + `
layout(location = 0) in vec3 aP;
uniform mat4 uVP;
uniform vec3 uOcchio;
uniform vec3 uAvanti;
out float vZ;
void main() {
  vZ = dot(aP - uOcchio, uAvanti);
  gl_Position = uVP * vec4(aP, 1.0);
}`;

const FS_PROF = TESTA + `
in float vZ;
out vec4 o;
void main() {
  float n = clamp(vZ / 12.0, 0.0, 1.0);
  float v = floor(n * 65535.0 + 0.5);
  float hi = floor(v / 256.0) / 255.0;
  float lo = mod(v, 256.0) / 255.0;
  o = vec4(hi, lo, 0.0, 1.0);
}`;

// Composizione lineare HDR: posa la plancia 3D (con alfa 0 nel foro dell'oblò) sopra lo spazio vivo!
const FS_COMP = TESTA + `
in vec2 uv;
out vec4 o;
uniform sampler2D uSpazio, uPlancia;
void main() {
  vec3 sp = texture(uSpazio, uv).rgb;
  vec4 pl = texture(uPlancia, uv);
  o = vec4(sp * (1.0 - pl.a) + pl.rgb, 1.0);
}`;

// Profondità di campo ottica (legge della lente sottile in diottrie |1/z - 1/z_f| + bokeh circolare organico!)
const FS_DOF = TESTA + `
in vec2 uv;
out vec4 o;
uniform sampler2D uScena;
uniform sampler2D uProf;
uniform vec2 uTexel;
uniform float uFuoco;
uniform float uApertura;
uniform float uRaggioMax;
uniform int uCampioni;

float leggiZ(vec2 p) {
  vec2 rg = texture(uProf, p).rg;
  return (rg.r * 255.0 * 256.0 + rg.g * 255.0) / 65535.0 * 12.0;
}

// Cerchio di confusione fisico proporzionale al divario diottrico |1/z - 1/uFuoco|:
// simmetrico tra il fuoco vicino (console nitida, oblò e spazio sfocati) e il fuoco lontano (stelle nitide, radar sfocato)
float cocDi(float z) {
  float d = abs(1.0 / max(z, 0.20) - 1.0 / max(uFuoco, 0.20));
  return clamp(d * uApertura, 0.0, 1.0);
}

// Rumore a gradiente interlacciato: ruota la spirale di Vogel per pixel, togliendo i puntini discreti sui riflessi
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec3 c0 = texture(uScena, uv).rgb;
  if (uApertura <= 0.045 || uRaggioMax <= 0.4) {
    o = vec4(c0, 1.0);
    return;
  }
  float z0 = leggiZ(uv);
  float coc0 = cocDi(z0);
  vec3 acc = c0 * (1.0 - 0.35 * coc0);
  float pesi = 1.0 - 0.35 * coc0;
  const float ANGOLO = 2.39996323;
  float invN = 1.0 / float(uCampioni);
  float rot0 = ign(gl_FragCoord.xy) * 6.2831853;
  // Raggio di raccolta: largo quanto il CoC locale, più un margine per raccogliere il primo piano sfocato davanti allo sfondo
  float rCerca = max(coc0, uFuoco > 2.5 ? 0.55 : 0.22) * uRaggioMax;
  for (int i = 1; i <= 24; i++) {
    if (i > uCampioni) break;
    float r = sqrt((float(i) - 0.5) * invN);
    float a = float(i) * ANGOLO + rot0;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 p = clamp(uv + dir * (r * rCerca) * uTexel, vec2(0.001), vec2(0.999));
    float zs = leggiZ(p);
    float cocS = cocDi(zs);
    // Il primo piano fuori fuoco sborda morbidamente sopra lo sfondo nitido (transizione continua, zero gradini sul bordo!)
    float avanti = smoothstep(0.02, 0.16, z0 - zs);
    float cocEff = mix(coc0, max(coc0, cocS), avanti);
    float dentro = smoothstep(cocEff * uRaggioMax + 1.5, max(0.0, cocEff * uRaggioMax - 1.5), r * rCerca);
    float w = dentro * mix(smoothstep(0.04, 0.18, coc0), smoothstep(0.08, 0.35, cocS), avanti);
    if (w > 0.001) {
      acc += texture(uScena, p).rgb * w;
      pesi += w;
    }
  }
  o = vec4(acc / max(pesi, 1e-4), 1.0);
}`;

// ============================================================================
//  La classe Plancia3D (condivide il contesto WebGL2 di Scala)
// ============================================================================
interface Prog {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

interface Bersaglio {
  tex: WebGLTexture;
  fb: WebGLFramebuffer;
  w: number;
  h: number;
}

export class Plancia3D {
  private gl: WebGL2RenderingContext;
  private formato: { interno: number; tipo: number };
  private P: Record<string, Prog> = {};
  private vaoPieno: WebGLVertexArrayObject;

  private vao: WebGLVertexArrayObject | null = null;
  private opachi = 0;
  private vetri = 0;
  private tex: Record<string, WebGLTexture> = {};
  /** fa la tessitura della pagina del multiscanner: solo in «Mani vuote», la prima volta che serve */
  private memoria: (() => WebGLTexture) | null = null;
  private radarCanvas: HTMLCanvasElement;
  private radarCtx: CanvasRenderingContext2D;
  private texRadar: WebGLTexture | null = null;
  private ultimoRadar = -1;
  private ultimoRadarVuoto = false;

  // Framebuffer MSAA per la plancia 3D + bersagli risolti e profondità lineare
  private msaa: { fb: WebGLFramebuffer; col: WebGLRenderbuffer; dep: WebGLRenderbuffer; w: number; h: number } | null = null;
  private risolto: Bersaglio | null = null;
  private prof: { fb: WebGLFramebuffer; tex: WebGLTexture; dep: WebGLRenderbuffer; w: number; h: number } | null = null;
  private composto: Bersaglio | null = null;

  dati: DatiPlancia3D | null = null;

  constructor(gl: WebGL2RenderingContext, formato: { interno: number; tipo: number }, vaoPieno: WebGLVertexArrayObject) {
    this.gl = gl;
    this.formato = formato;
    this.vaoPieno = vaoPieno;
    this.P.plancia = this.programma(VS_PLANCIA, FS_PLANCIA);
    this.P.prof = this.programma(VS_PROF, FS_PROF);
    this.P.comp = this.programma(VS_PIENO, FS_COMP);
    this.P.dof = this.programma(VS_PIENO, FS_DOF);

    this.radarCanvas = document.createElement("canvas");
    this.radarCanvas.width = 512;
    this.radarCanvas.height = 360;
    this.radarCtx = this.radarCanvas.getContext("2d")!;
  }

  private shader(tipo: number, sorgente: string) {
    const gl = this.gl;
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, sorgente);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`plancia3d shader: ${gl.getShaderInfoLog(s) ?? ""}`);
    return s;
  }

  private programma(vs: string, fs: string): Prog {
    const gl = this.gl;
    const p = gl.createProgram()!;
    gl.attachShader(p, this.shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, this.shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`plancia3d link: ${gl.getProgramInfoLog(p) ?? ""}`);
    const u: Prog["u"] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i)!;
      u[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }

  /** Carica la forma binaria `plancia.bin`, i metadati `plancia.json` e tutte le tessiture WebP. */
  async carica(base: string): Promise<void> {
    const gl = this.gl;
    const img = (nome: string) =>
      riprova(
        () =>
          new Promise<HTMLImageElement>((ok, err) => {
            const i = new Image();
            i.onload = () => ok(i);
            i.onerror = () => err(new Error(`Manca la tessitura della plancia 3D: ${nome}`));
            i.src = `${base}${nome}.webp`;
          }),
      );
    const fetchOk = (nome: string) =>
      riprova(async () => {
        const r = await fetch(base + nome);
        if (!r.ok) throw new Error(`Manca il file della plancia 3D: ${nome}`);
        return r;
      });

    const [forma, dati, tBase, tPbr, tLuce, tAmb, tPoster, tLcdC, tLcdS, tPan] = await Promise.all([
      fetchOk("plancia.bin").then((r) => r.arrayBuffer()),
      fetchOk("plancia.json").then((r) => r.json() as Promise<DatiPlancia3D>),
      img("base"),
      img("pbr"),
      img("luce"),
      img("ambiente"),
      img("poster"),
      img("lcd_centro"),
      img("lcd_sinistra"),
      img("pannelli"),
    ]);

    const testa = new DataView(forma, 0, 16);
    if (testa.getUint32(0, true) !== 0x314e4c50) throw new Error("plancia.bin non è nel formato PLN1 atteso");
    const nVert = testa.getUint32(4, true);
    const nOpachi = testa.getUint32(8, true);
    const nVetri = testa.getUint32(12, true);

    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(forma, 16, nVert * 28), gl.STATIC_DRAW);
    for (let k = 0; k < 5; k++) gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(1, 4, gl.BYTE, true, 28, 12);
    gl.vertexAttribPointer(2, 2, gl.UNSIGNED_SHORT, true, 28, 16);
    gl.vertexAttribPointer(3, 2, gl.UNSIGNED_SHORT, true, 28, 20);
    gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 28, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(forma, 16 + nVert * 28, nOpachi + nVetri), gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    const maxAniso = aniso ? Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) : 0;

    const creaTex = (im: TexImageSource, srgb: boolean, wrapRepeatX = false) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapRepeatX ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso && !wrapRepeatX) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
      return t;
    };

    this.memoria = () => creaTex(paginaMemoria(), true);
    this.tex = {
      base: creaTex(tBase, true),
      pbr: creaTex(tPbr, false),
      luce: creaTex(tLuce, false),
      ambiente: creaTex(tAmb, false, true),
      poster: creaTex(tPoster, true),
      lcdCentro: creaTex(tLcdC, true),
      lcdSinistra: creaTex(tLcdS, true),
      pannelli: creaTex(tPan, true),
    };

    // Tessitura viva del monitor verde del radar (aggiornata a 30 fps sul canvas 2D)
    const tr = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tr);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, this.radarCanvas.width, this.radarCanvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.texRadar = tr;

    this.vao = vao;
    this.opachi = nOpachi;
    this.vetri = nVetri;
    this.dati = dati;
    this.aggiornaRadar(0);
  }

  private bersaglio(w: number, h: number): Bersaglio {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.formato.interno, w, h, 0, gl.RGBA, this.formato.tipo, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }

  private assicuraStrati(w: number, h: number) {
    if (this.msaa && this.msaa.w === w && this.msaa.h === h) return;
    const gl = this.gl;
    if (this.msaa) {
      gl.deleteFramebuffer(this.msaa.fb);
      gl.deleteRenderbuffer(this.msaa.col);
      gl.deleteRenderbuffer(this.msaa.dep);
    }
    if (this.risolto) {
      gl.deleteFramebuffer(this.risolto.fb);
      gl.deleteTexture(this.risolto.tex);
    }
    if (this.prof) {
      gl.deleteFramebuffer(this.prof.fb);
      gl.deleteTexture(this.prof.tex);
      gl.deleteRenderbuffer(this.prof.dep);
    }
    if (this.composto) {
      gl.deleteFramebuffer(this.composto.fb);
      gl.deleteTexture(this.composto.tex);
    }

    const possibili = gl.getInternalformatParameter(gl.RENDERBUFFER, this.formato.interno, gl.SAMPLES) as Int32Array | null;
    let campioni = possibili && possibili.length ? Math.min(4, possibili[0]) : 0;
    const fb = gl.createFramebuffer()!;
    const col = gl.createRenderbuffer()!;
    const dep = gl.createRenderbuffer()!;
    for (;;) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, col);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, campioni, this.formato.interno, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, dep);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, campioni, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, col);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dep);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE || campioni === 0) break;
      campioni = 0;
    }
    this.msaa = { fb, col, dep, w, h };
    this.risolto = this.bersaglio(w, h);
    this.composto = this.bersaglio(w, h);

    // Mappa di profondità lineare 16-bit in RG8 (compatibile con ogni scheda WebGL2)
    const pTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, pTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const pDep = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, pDep);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    const pFb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, pFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pDep);
    this.prof = { fb: pFb, tex: pTex, dep: pDep, w, h };
  }

  /** Disegna il radar a fosforo verde sulla tessitura viva del monitor 3D (`vuoto` = nessun contatto, per i finali). */
  private aggiornaRadar(tc: number, vuoto = false) {
    const passo = Math.floor(tc * 30);
    if (passo === this.ultimoRadar && vuoto === this.ultimoRadarVuoto || !this.texRadar) return;
    this.ultimoRadar = passo;
    this.ultimoRadarVuoto = vuoto;
    const g = this.radarCtx;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;

    const base = g.createRadialGradient(w * 0.45, h * 0.5, 0, w * 0.45, h * 0.5, w * 0.75);
    base.addColorStop(0, "#0e321a");
    base.addColorStop(1, "#020b05");
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);

    const cx = w * 0.37, cy = h * 0.52, R = h * 0.39;
    g.strokeStyle = "rgba(65,205,108,0.42)";
    g.lineWidth = 2;
    for (const k of [1, 0.66, 0.33]) {
      g.beginPath();
      g.arc(cx, cy, R * k, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(cx - R, cy);
    g.lineTo(cx + R, cy);
    g.moveTo(cx, cy - R);
    g.lineTo(cx, cy + R);
    g.stroke();

    const ang = ((tc / 3) % 1) * Math.PI * 2 - Math.PI / 2;
    const scia = g.createConicGradient(ang, cx, cy);
    scia.addColorStop(0, "rgba(120,255,150,0)");
    scia.addColorStop(0.60, "rgba(120,255,150,0)");
    scia.addColorStop(0.96, "rgba(100,230,135,0.28)");
    scia.addColorStop(1, "rgba(135,245,165,0.48)");
    g.fillStyle = scia;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = "rgba(185,255,200,0.92)";
    g.shadowColor = "rgba(100,235,135,0.75)";
    g.shadowBlur = 7;
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
    g.stroke();

    if (!vuoto) {
      const ECHI: [number, number][] = [[100, 0.42], [128, 0.71], [151, 0.33], [205, 0.86], [236, 0.55], [262, 0.24], [301, 0.78], [338, 0.62], [170, 0.9], [285, 0.45]];
      for (const [gradi, rr] of ECHI) {
        const a = (gradi * Math.PI) / 180;
        const dopo = (((ang - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const luce = Math.exp(-dopo / 1.9);
        g.fillStyle = `rgba(140,245,170,${0.12 + 0.78 * luce})`;
        g.shadowBlur = 8 * luce;
        g.beginPath();
        g.arc(cx + Math.cos(a) * R * rr, cy + Math.sin(a) * R * rr, 3.6, 0, Math.PI * 2);
        g.fill();
      }

      g.shadowBlur = 0;
      g.strokeStyle = "rgba(242,178,61,0.92)";
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(cx, cy, R * 1.06, (-55 * Math.PI) / 180, (10 * Math.PI) / 180);
      g.stroke();
    } else {
      g.shadowBlur = 0;
    }

    g.font = '600 24px "IBM Plex Mono", Consolas, monospace';
    g.textAlign = "center";
    g.textBaseline = "middle";
    const tx = w * 0.80;
    if (vuoto) {
      g.fillStyle = "rgba(135,230,158,0.85)";
      g.shadowColor = "rgba(120,255,150,0.6)";
      g.shadowBlur = 6;
      g.fillText("NESSUN", tx, h * 0.21);
      g.fillText("CONTATTO", tx, h * 0.34);
      g.fillStyle = "rgba(120,200,140,0.65)";
      g.fillText("ECO", tx, h * 0.56);
      g.fillText("— —", tx, h * 0.69);
    } else {
      g.fillStyle = "rgba(155,255,180,0.95)";
      g.shadowColor = "rgba(120,255,150,0.8)";
      g.shadowBlur = 8;
      g.fillText("CONTATTO", tx, h * 0.21);
      g.fillText("N.ID.", tx, h * 0.34);
      g.fillStyle = "rgba(120,205,145,0.8)";
      g.fillText("ECO", tx, h * 0.56);
      g.fillStyle = `rgba(242,178,61,${0.6 + 0.35 * Math.sin(tc * Math.PI) ** 2})`;
      g.shadowColor = "rgba(242,178,61,0.75)";
      g.fillText("— —", tx, h * 0.69);
    }
    g.shadowBlur = 0;

    // Righe orizzontali del tubo CRT
    g.fillStyle = "rgba(0,0,0,0.28)";
    for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2);

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texRadar);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.radarCanvas);
  }

  /** Il seme sul ripiano («La prima nota»): la sua forma si fa la prima volta che serve. */
  private seme: { vao: WebGLVertexArrayObject; n: number } | null = null;
  private disegnaSeme(): void {
    const gl = this.gl;
    if (!this.seme) {
      const v = formaDelSeme(), vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      this.seme = { vao, n: v.length / 6 };
    }
    gl.bindVertexArray(this.seme.vao);
    // gli altri attributi sono uguali per tutti i vertici: il tipo 10 dello shader, nient'altro (la normale ha tre
    // numeri: il quarto vale uno, che per il seme non conta)
    gl.vertexAttrib4f(2, 0, 0, 0, 0);
    gl.vertexAttrib4f(3, 0, 0, 0, 0);
    gl.vertexAttrib4f(4, 0, 0, 0, 10 / 255);
    gl.drawArrays(gl.TRIANGLES, 0, this.seme.n);
  }

  /**
   * Disegna la plancia 3D sopra lo spazio già reso in `scenaSpazio`, fonde i due strati
   * e applica la profondità di campo ottica (DoF) guidata dallo Z-buffer reale, scrivendo
   * il risultato HDR finale di nuovo dentro `scenaSpazio` (pronto per bagliore, ACES e grana di `Scala`).
   */
  disegnaSopra(
    scenaSpazio: Bersaglio,
    cam: CameraPlancia3D,
    VP: number[],
    basi: ReturnType<typeof basiCamera>,
    ritaglio: { x: number; y: number; w: number; h: number },
    stato: {
      t: number;
      tempi?: TempiPlancia3D;
      faro: number;
      ridotta: boolean;
      ridotto: boolean;
      finale?: StatoPlancia3DFinale;
    },
  ): void {
    if (!this.vao || !this.dati) return;
    const gl = this.gl;
    const W = scenaSpazio.w;
    const H = scenaSpazio.h;
    this.assicuraStrati(W, H);

    const f = stato.finale;
    const tc = f ? f.t : Math.max(0, stato.t - (stato.tempi?.C0 ?? 0));
    this.aggiornaRadar(f && f.ridotto ? tc * 0.5 : tc, !!f);

    // «La prima nota»: le luci della plancia che si spengono, una dopo l'altra
    const sp = (i: number) => morbido(f?.spente?.[i] ?? 0);
    const radarVivo = (0.94 + 0.06 * Math.sin(tc * 2 * Math.PI * 0.37)) * (1 - sp(2));
    const rosso = f ? 0 : stato.ridotto ? 0.6 : 0.2 + 0.8 * Math.sin((tc % 1) * Math.PI) ** 2;
    const rele = f || !stato.tempi ? 0 : morbido(fra(stato.t, stato.tempi.faro - 0.05, stato.tempi.faro + 0.1));
    const schermi: [number, number, number, number] = f
      ? [morbido(f.colonne) * (1 - sp(0)), morbido(f.grafici) * (1 - sp(1)), morbido(f.motore), morbido(f.bio ?? f.colonne) * (1 - sp(0))]
      : [1, 1, 1, 1];
    const luci = f?.ripresa === "luci";
    const buio = luci ? 0.35 + 0.2 * (sp(0) + sp(1) + sp(2)) + 0.3 * sp(3) + 1.0 * sp(4) : f && f.ripresa === "plancia" ? 1 : 0;
    // il buio toglie luce a tutto, anche alle due luci che restano: la riprendono qui
    const resta = luci ? 1 / (1 - 0.34 * buio) : 1;
    const semeLuce = f ? (f.ripresa === "plancia" ? f.seme : f.ripresa === "radio" ? f.mensola * 0.28 : luci ? f.mensola * 0.05 * resta : 0) : 0;
    const posSeme: V3 = luci ? [0.24, 0.93, 0.46] : f?.ripresa === "radio" ? [0.24, 0.90, 0.46] : [-0.26, 0.84, 1.15];
    const radioLuce = f && f.ripresa === "radio" ? f.radio : 0;
    const motoreLuce = f ? morbido(f.motore) * (0.22 + (f.ripresa === "reattore" ? 2.1 : 1.0) * f.onda[1]) * resta : 0;
    const asse = f ? (f.ridotto && f.asse >= 0 ? 10 : f.asse) : -1;

    // Rettangolo di viewport WebGL (origine in basso a sinistra)
    const vx = Math.round(ritaglio.x * W);
    const vy = Math.round((1 - ritaglio.y - ritaglio.h) * H);
    const vw = Math.max(1, Math.round(ritaglio.w * W));
    const vh = Math.max(1, Math.round(ritaglio.h * H));

    // 1. Passata MSAA 4x della plancia 3D (opachi + vetri trasparenti)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaa!.fb);
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.viewport(vx, vy, vw, vh);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);

    const Pp = this.P.plancia;
    gl.useProgram(Pp.p);
    gl.uniformMatrix4fv(Pp.u.uVP, false, VP);
    gl.uniform3fv(Pp.u.uOcchio, cam.pos);
    gl.uniform3fv(Pp.u.uPlafSX, this.dati.luci.plafonieraSX);
    gl.uniform3fv(Pp.u.uPlafDX, this.dati.luci.plafonieraDX);
    gl.uniform3fv(Pp.u.uSpiaAra, this.dati.luci.spiaArancione);
    gl.uniform3fv(Pp.u.uPosRadar, this.dati.radar.centro);
    gl.uniform3fv(Pp.u.uPosRosso, this.dati.radar.spiaRossa);
    gl.uniform3fv(Pp.u.uPosRele, this.dati.radar.rele);
    gl.uniform3fv(Pp.u.uPosOblo, this.dati.oblo.centro);
    gl.uniform3fv(Pp.u.uPosSeme, posSeme);
    gl.uniform1f(Pp.u.uRadarVivo, radarVivo);
    gl.uniform1f(Pp.u.uRosso, rosso);
    gl.uniform1f(Pp.u.uRele, rele);
    gl.uniform1f(Pp.u.uFaro, stato.faro);
    gl.uniform1f(Pp.u.uT, stato.t);
    gl.uniform4fv(Pp.u.uSchermi, schermi);
    gl.uniform1f(Pp.u.uSeme, semeLuce);
    gl.uniform1f(Pp.u.uRadioLuce, radioLuce);
    gl.uniform1f(Pp.u.uMotoreLuce, motoreLuce);
    gl.uniform1f(Pp.u.uBuio, buio);
    gl.uniform1f(Pp.u.uAsse, asse);
    // l'onda scorre piano: una cresta attraversa mezzo schermo in sei secondi; con il movimento ridotto sta ferma
    gl.uniform3f(Pp.u.uOnda, f ? f.onda[0] : 0, f ? f.onda[1] : 0, f?.ridotto ? 0.1 : (tc * 0.16) % 1);
    gl.uniform1f(Pp.u.uSpenta, sp(3));
    gl.uniform1f(Pp.u.uSemeCorpo, luci && f ? f.mensola : 0);
    gl.uniform1f(Pp.u.uQuieta, luci ? 1 : 0);
    gl.uniform1f(Pp.u.uVuoto, f ? 1 : 0);

    if (f?.memoria && !this.tex.lcdMemoria && this.memoria) this.tex.lcdMemoria = this.memoria();
    const bindTex: [string, WebGLTexture][] = [
      ["uBase", this.tex.base],
      ["uPbr", this.tex.pbr],
      ["uLuce", this.tex.luce],
      ["uAmbiente", this.tex.ambiente],
      ["uPoster", this.tex.poster],
      ["uLcdCentro", (f?.memoria && this.tex.lcdMemoria) || this.tex.lcdCentro],
      ["uLcdSinistra", this.tex.lcdSinistra],
      ["uPannelli", this.tex.pannelli],
      ["uRadar", this.texRadar!],
    ];
    bindTex.forEach(([u, t], k) => {
      gl.activeTexture(gl.TEXTURE0 + k);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(Pp.u[u], k);
    });

    gl.bindVertexArray(this.vao);
    // 1a. Opachi (scrivono profondità e alfa 1; il foro dell'oblò resta a alfa 0!)
    gl.uniform1i(Pp.u.uPassataVetro, 0);
    gl.drawElements(gl.TRIANGLES, this.opachi, gl.UNSIGNED_INT, 0);
    if (luci) this.disegnaSeme();

    // 1b. Vetri ottici trasparenti (blending premoltiplicato leggero sopra gli opachi e sopra il buco dell'oblò!)
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.uniform1i(Pp.u.uPassataVetro, 1);
    gl.drawElements(gl.TRIANGLES, this.vetri, gl.UNSIGNED_INT, this.opachi * 4);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // Risolvi MSAA 4x in `this.risolto`
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaa!.fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.risolto!.fb);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    // 2. Passata di profondità lineare (solo opachi: il buco dell'oblò resta a 12 m = infinito!).
    //    Se la profondità di campo è spenta (a fine arretramento in H), risparmiamo sia la passata di profondità sia la DoF
    const usaDof = cam.apertura > 0.045;
    if (usaDof) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.prof!.fb);
      gl.viewport(0, 0, W, H);
      gl.clearColor(1, 1, 0, 1);
      gl.clearDepth(1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.viewport(vx, vy, vw, vh);
      const Ppr = this.P.prof;
      gl.useProgram(Ppr.p);
      gl.uniformMatrix4fv(Ppr.u.uVP, false, VP);
      gl.uniform3fv(Ppr.u.uOcchio, cam.pos);
      gl.uniform3fv(Ppr.u.uAvanti, basi.avanti);
      gl.bindVertexArray(this.vao);
      gl.drawElements(gl.TRIANGLES, this.opachi, gl.UNSIGNED_INT, 0);
    }
    gl.disable(gl.DEPTH_TEST);

    // 3. Composizione HDR lineare: spazio vivo + plancia 3D sopra -> `this.composto`
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.composto!.fb);
    gl.viewport(0, 0, W, H);
    const Pc = this.P.comp;
    gl.useProgram(Pc.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scenaSpazio.tex);
    gl.uniform1i(Pc.u.uSpazio, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.risolto!.tex);
    gl.uniform1i(Pc.u.uPlancia, 1);
    gl.bindVertexArray(this.vaoPieno);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // 4. Profondità di campo ottica (DoF circolare) -> scrive il risultato HDR dentro `scenaSpazio`!
    gl.bindFramebuffer(gl.FRAMEBUFFER, scenaSpazio.fb);
    gl.viewport(0, 0, W, H);
    const Pd = this.P.dof;
    gl.useProgram(Pd.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.composto!.tex);
    gl.uniform1i(Pd.u.uScena, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.prof!.tex);
    gl.uniform1i(Pd.u.uProf, 1);
    gl.uniform2f(Pd.u.uTexel, 1 / W, 1 / H);
    gl.uniform1f(Pd.u.uFuoco, cam.fuocoDist);
    // Con la qualità ridotta la sfocatura è più leggera e con meno campioni, ma il cambio di fuoco resta!
    gl.uniform1f(Pd.u.uApertura, usaDof ? cam.apertura : 0);
    gl.uniform1f(Pd.u.uRaggioMax, (stato.ridotta ? 10.0 : 16.5) * (H / 1080));
    const nCamp = stato.ridotta ? 12 : cam.apertura < 0.25 ? 12 : 20;
    gl.uniform1i(Pd.u.uCampioni, nCamp);
    gl.bindVertexArray(this.vaoPieno);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
  }
}
