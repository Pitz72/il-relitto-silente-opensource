// ============================================================================
//  La plancia delle scene dei finali (43-le-scene-dei-finali.md, §4 e §5): la stessa immagine dell'intro
//  (`plancia-hd.webp`, con il vetro dell'oblò bucato: dietro il buco il motore della scala disegna il cielo, dal
//  vivo), guardata da cinque inquadrature:
//    il risveglio   la parete con l'oblò, la console, gli strumenti: quello che William vede dalla poltrona
//                   quando riapre gli occhi (viene a fuoco salendo dal nero)
//    l'oblò         la console e l'oblò, come la scena C dell'intro; nel vetro solo stelle, e il radar gira e
//                   torna vuoto: nessun eco, nessun arco ambra, nessuna spia rossa
//    la plancia     la stessa stanza del risveglio, con il verde del seme che respira dal basso del quadro (il
//                   pugno sta sul bracciolo, sotto l'inquadratura)
//    la radio       il pannello a sinistra della console: la sua luce ambra chiama, lenta; dall'alto, appena, il
//                   verde del seme, che adesso sta sul ripiano
//    i comandi      la parete degli strumenti: i quattro schermi, che dal risveglio sono in attesa (scuri), si
//                   accendono uno dopo l'altro sulle tre parole «Sblocco», «rimetto», «do»
//  La poltrona non entra mai intera nel quadro, e dove entra è una sagoma scura in primo piano: nell'immagine è
//  vuota, e William ci è seduto.
//  Il radar è quello dell'intro (plancia.ts, `console`), senza il contatto.
// ============================================================================
import { BANDA, IMMAGINE, mappa, type Ripresa as Posa } from "../intro/plancia";

export type Mappa = ReturnType<typeof mappa>;

/** il quadro 2,39:1 dentro il palco 16:9 */
export const PIENO = { x: 0, y: BANDA, w: 1, h: 1 - 2 * BANDA };
const SCHERMO = { x0: 1735, y0: 885, x1: 1913, y1: 1001, raggio: 9 };

/** Le inquadrature: dove guarda la camera sull'immagine (in pixel dell'immagine, 3120 × 1328) e quanta ne vede in
 *  altezza, all'inizio e alla fine (la camera va dall'una all'altra a velocità costante). */
export const INQUADRATURE = {
  risveglio: { da: { cx: 2044, cy: 632, sh: 900 }, a: { cx: 2030, cy: 640, sh: 850 } },
  oblo: { da: { cx: 1832, cy: 752, sh: 560 }, a: { cx: 1836, cy: 748, sh: 548 } },
  plancia: { da: { cx: 2044, cy: 632, sh: 900 }, a: { cx: 2044, cy: 632, sh: 900 } },
  radio: { da: { cx: 1262, cy: 900, sh: 304 }, a: { cx: 1256, cy: 902, sh: 297 } },
  comandi: { da: { cx: 2498, cy: 636, sh: 520 }, a: { cx: 2506, cy: 636, sh: 506 } },
} as const;
export type Interno = keyof typeof INQUADRATURE;

/** I quattro schermi della parete degli strumenti: il vetro, in pixel dell'immagine (alto a sinistra, alto a
 *  destra, basso a destra, basso a sinistra). Sono visti un poco di scorcio. */
const SCHERMI = {
  grafico1: [[2600, 462], [2690, 436], [2690, 602], [2600, 609]],
  motore: [[2720, 436], [2845, 406], [2845, 589], [2720, 600]],
  grafico2: [[2600, 698], [2690, 695], [2690, 845], [2600, 844]],
  colonne: [[2722, 696], [2846, 695], [2846, 864], [2722, 862]],
} as const;
/** il pannello della radio (le scritte ambra a sinistra della console) e la sua piccola spia sul bordo */
const RADIO = { vetro: [[996, 940], [1114, 940], [1092, 1040], [996, 1040]], centro: [1052, 988], spia: [1186, 909] } as const;
/** da dove viene il verde del seme nella plancia larga: il pugno sul bracciolo, sotto il quadro */
const SEME = { x: 1452, y: 1178 };
/** e dopo, quando sta sul ripiano (la mensola sulla parete, a sinistra dell'oblò) */
const MENSOLA = { x: 1150, y: 714 };
/** la poltrona: lo schienale e il bracciolo, dove entrano nel quadro (in pixel dell'immagine). Si disegna come una
 *  sagoma scura in primo piano */
const POLTRONA = [[820, 846], [930, 852], [962, 864], [984, 888], [998, 920], [1008, 950], [1017, 985], [1027, 1020], [1036, 1046], [1060, 1052], [1150, 1054], [1236, 1060], [1252, 1086], [1252, 1340], [820, 1340]] as const;
/** quanto sono scuri gli schermi in attesa */
const ATTESA = 0.8;

/** Le macchie di polvere nell'aria della plancia (come nell'intro). */
const POLVERE = Array.from({ length: 22 }, (_, i) => {
  const r = (k: number) => {
    const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  return { x: r(1), y: r(2), raggio: 0.006 + r(3) * 0.016, luce: 0.03 + r(4) * 0.06, vx: (r(5) - 0.5) * 0.004, vy: -0.002 - r(6) * 0.004, fase: r(7) * 6.28 };
});

const liscio = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** L'inquadratura a un punto del suo cammino (0–1). */
export function posa(q: Interno, k: number): Posa {
  const { da, a } = INQUADRATURE[q];
  return { cx: mix(da.cx, a.cx, k), cy: mix(da.cy, a.cy, k), sh: mix(da.sh, a.sh, k), q: PIENO };
}

/** Che cosa succede nella plancia in questo istante. */
export interface Stato {
  /** l'istante della scena (per il radar, la polvere, la radio) */
  t: number;
  /** quanto è nitida l'immagine (0 sfocata, 1 a fuoco): il risveglio */
  fuoco: number;
  /** il verde del seme (0–1), nella plancia larga */
  seme: number;
  /** il verde del seme quando sta sul ripiano (0–1): nella ripresa della radio arriva dall'alto, appena */
  mensola: number;
  /** la radio chiama (0–1: quanto è accesa la sua luce in questo istante) */
  radio: number;
  /** gli schermi della parete: quanto è acceso ognuno (0 in attesa, 1 acceso) */
  colonne: number;
  grafici: number;
  motore: number;
  /** i giroscopi che tornano in asse: i secondi passati dalla parola «rimetto» (negativo: non ancora) */
  asse: number;
  ridotto: boolean;
}

export class PlanciaDelFinale {
  private hd: HTMLImageElement;
  private sfocata: HTMLImageElement;

  constructor(img: { hd: HTMLImageElement; sfocata: HTMLImageElement }) {
    this.hd = img.hd;
    this.sfocata = img.sfocata;
  }

  /** Disegna un'inquadratura della plancia. Torna la mappa (dove sta l'immagine sul palco), per il vetro dell'oblò. */
  disegna(g: CanvasRenderingContext2D, q: Interno, p: Posa, W: number, H: number, st: Stato): Mappa {
    const mp = mappa(p, W, H);
    const { s, ox, oy } = mp;
    const X = (x: number) => ox + x * s;
    const Y = (y: number) => oy + y * s;
    g.save();
    g.beginPath();
    g.rect(mp.qx, mp.qy, mp.qw, mp.qh);
    g.clip();

    // 1. l'immagine: sfocata sotto, nitida sopra quanto dice il fuoco
    this.immagine(g, this.sfocata, 0.5, mp);
    if (st.fuoco > 0.001) {
      g.globalAlpha = st.fuoco;
      this.immagine(g, this.hd, 1, mp);
      g.globalAlpha = 1;
    }

    // 2. gli schermi della parete in attesa: un velo scuro sul vetro, che se ne va quando si accendono
    const vela = (quad: readonly (readonly number[])[], acceso: number) => {
      const buio = ATTESA * (1 - liscio(acceso));
      if (buio <= 0.004) return;
      g.save();
      g.filter = `blur(${Math.max(0.6, 2.2 * s).toFixed(1)}px)`;
      g.fillStyle = `rgba(3,6,8,${buio.toFixed(3)})`;
      g.beginPath();
      // un poco più largo del vetro: il bordo dello schermo è già scuro
      const cx = quad.reduce((a, v) => a + v[0], 0) / 4, cy = quad.reduce((a, v) => a + v[1], 0) / 4;
      quad.forEach(([x, y], i) => {
        const px = X(cx + (x - cx) * 1.07), py = Y(cy + (y - cy) * 1.05);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.closePath();
      g.fill();
      g.restore();
    };
    vela(SCHERMI.colonne, st.colonne);
    vela(SCHERMI.grafico1, st.grafici);
    vela(SCHERMI.grafico2, st.grafici);
    vela(SCHERMI.motore, st.motore);

    // 3. i giroscopi tornano in asse: su ognuno dei due grafici una linea chiara oscilla e si ferma in piano
    if (st.asse >= 0 && st.grafici > 0.02) {
      const x = st.asse;
      const angolo = st.ridotto ? 0 : ((16 * Math.PI) / 180) * Math.exp(-x / 0.75) * Math.cos((2 * Math.PI * x) / 1.25);
      const vis = liscio(x / 0.4) * (1 - 0.55 * liscio((x - 2.6) / 1.4));
      for (const quad of [SCHERMI.grafico1, SCHERMI.grafico2]) {
        const [a, b, c, d] = quad;
        const cx = (a[0] + b[0] + c[0] + d[0]) / 4, cy = (a[1] + b[1] + c[1] + d[1]) / 4 + 14;
        // la linea segue lo scorcio dello schermo: da metà del lato sinistro a metà del destro
        const pend = ((b[1] + c[1]) / 2 - (a[1] + d[1]) / 2) / (b[0] - a[0]);
        const mezza = (b[0] - a[0]) * 0.36;
        g.save();
        g.beginPath();
        quad.forEach(([px, py], i) => (i === 0 ? g.moveTo(X(px), Y(py)) : g.lineTo(X(px), Y(py))));
        g.closePath();
        g.clip();
        g.translate(X(cx), Y(cy));
        g.rotate(Math.atan(pend) + angolo);
        g.strokeStyle = `rgba(190,255,205,${(0.9 * vis).toFixed(3)})`;
        g.shadowColor = "rgba(120,255,150,0.9)";
        g.shadowBlur = 5 * s;
        g.lineWidth = Math.max(1, 1.5 * s);
        g.beginPath();
        g.moveTo(-mezza * s, 0);
        g.lineTo(mezza * s, 0);
        g.stroke();
        // la tacca del centro
        g.beginPath();
        g.moveTo(0, -5 * s);
        g.lineTo(0, 5 * s);
        g.stroke();
        g.restore();
      }
    }

    // 4. la spinta: l'ambra del motore si allarga sulla parete, a metà
    if (st.motore > 0.02) {
      const [a, , c] = SCHERMI.motore;
      const mx = X((a[0] + c[0]) / 2), my = Y((a[1] + c[1]) / 2);
      g.save();
      g.globalCompositeOperation = "screen";
      const al = g.createRadialGradient(mx, my, 20 * s, mx, my, 330 * s);
      al.addColorStop(0, `rgba(255,150,60,${(0.2 * liscio(st.motore)).toFixed(3)})`);
      al.addColorStop(1, "rgba(255,150,60,0)");
      g.fillStyle = al;
      g.fillRect(mx - 330 * s, my - 330 * s, 660 * s, 660 * s);
      g.restore();
    }

    // 5. il radar, vuoto
    this.radar(g, st.t, s, X, Y, st.ridotto);

    // 6. la radio che chiama: le sue scritte ambra si accendono e si spengono piano, con la loro luce intorno
    if (st.radio > 0.004) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.85 * st.radio;
      g.beginPath();
      RADIO.vetro.forEach(([px, py], i) => (i === 0 ? g.moveTo(X(px), Y(py)) : g.lineTo(X(px), Y(py))));
      g.closePath();
      g.clip();
      g.drawImage(this.hd, 990, 934, 130, 112, X(990), Y(934), 130 * s, 112 * s);
      g.restore();
      g.save();
      g.globalCompositeOperation = "screen";
      for (const [[px, py], r, forza] of [[RADIO.centro, 250, 0.26], [RADIO.spia, 70, 0.5]] as const) {
        const al = g.createRadialGradient(X(px), Y(py), 0, X(px), Y(py), r * s);
        al.addColorStop(0, `rgba(255,160,70,${(forza * st.radio).toFixed(3)})`);
        al.addColorStop(0.35, `rgba(255,160,70,${(forza * 0.35 * st.radio).toFixed(3)})`);
        al.addColorStop(1, "rgba(255,160,70,0)");
        g.fillStyle = al;
        g.fillRect(X(px) - r * s, Y(py) - r * s, 2 * r * s, 2 * r * s);
      }
      g.restore();
    }

    // 7. il seme: il verde che respira dal basso, dove sta il pugno (solo la cosa viva è verde così)
    if (q === "plancia") {
      g.save();
      // la stanza si fa appena più buia: resta la luce del seme
      g.fillStyle = "rgba(2,4,8,0.34)";
      g.fillRect(mp.qx, mp.qy, mp.qw, mp.qh);
      if (st.seme > 0.004) {
        g.globalCompositeOperation = "screen";
        const sx = X(SEME.x), sy = Y(SEME.y);
        for (const [r, forza] of [[820, 0.34], [330, 0.5]] as const) {
          const al = g.createRadialGradient(sx, sy, 0, sx, sy, r * s);
          al.addColorStop(0, `rgba(96,232,120,${(forza * st.seme).toFixed(3)})`);
          al.addColorStop(0.4, `rgba(70,200,104,${(forza * 0.34 * st.seme).toFixed(3)})`);
          al.addColorStop(1, "rgba(60,190,96,0)");
          g.fillStyle = al;
          g.fillRect(sx - r * s, sy - r * s, 2 * r * s, 2 * r * s);
        }
      }
      g.restore();
    }

    // 7b. il seme sul ripiano, sopra il quadro: un filo di verde che respira sulla parete e sulla console
    if (q === "radio" && st.mensola > 0.004) {
      g.save();
      g.globalCompositeOperation = "screen";
      const sx = X(MENSOLA.x), sy = Y(MENSOLA.y), r = 520 * s;
      const al = g.createRadialGradient(sx, sy, 0, sx, sy, r);
      al.addColorStop(0, `rgba(96,232,120,${(0.2 * st.mensola).toFixed(3)})`);
      al.addColorStop(0.45, `rgba(70,200,104,${(0.07 * st.mensola).toFixed(3)})`);
      al.addColorStop(1, "rgba(60,190,96,0)");
      g.fillStyle = al;
      g.fillRect(sx - r, sy - r, 2 * r, 2 * r);
      g.restore();
    }

    // 7c. la poltrona: una sagoma scura in primo piano (nell'immagine è vuota)
    g.save();
    g.filter = `blur(${Math.max(0.6, 2.4 * s).toFixed(1)}px)`;
    g.fillStyle = "rgba(4,6,9,0.95)";
    g.beginPath();
    POLTRONA.forEach(([px, py], i) => (i === 0 ? g.moveTo(X(px), Y(py)) : g.lineTo(X(px), Y(py))));
    g.closePath();
    g.fill();
    g.restore();

    // 8. l'aria della plancia: la polvere fuori fuoco
    if (!st.ridotto) this.polvere(g, st.t, mp);

    // 9. la vignetta
    const cxq = mp.qx + mp.qw / 2, cyq = mp.qy + mp.qh / 2;
    const gr = g.createRadialGradient(cxq, cyq, Math.min(mp.qw, mp.qh) * 0.35, cxq, cyq, Math.hypot(mp.qw, mp.qh) * 0.58);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(0,0,0,0.5)");
    g.fillStyle = gr;
    g.fillRect(mp.qx, mp.qy, mp.qw, mp.qh);
    g.restore();
    return mp;
  }

  /** Una parte dell'immagine (nitida o sfocata): solo quello che si vede. */
  private immagine(g: CanvasRenderingContext2D, img: HTMLImageElement, k: number, mp: Mappa) {
    const sx = Math.max(0, (mp.qx - mp.ox) / mp.s), sy = Math.max(0, (mp.qy - mp.oy) / mp.s);
    const ex = Math.min(IMMAGINE.w, (mp.qx + mp.qw - mp.ox) / mp.s), ey = Math.min(IMMAGINE.h, (mp.qy + mp.qh - mp.oy) / mp.s);
    if (ex <= sx || ey <= sy) return;
    g.drawImage(img, sx * k, sy * k, (ex - sx) * k, (ey - sy) * k, mp.ox + sx * mp.s, mp.oy + sy * mp.s, (ex - sx) * mp.s, (ey - sy) * mp.s);
  }

  /** Il radar a fosforo, come nell'intro, ma vuoto: il fascio gira e non trova niente. */
  private radar(g: CanvasRenderingContext2D, t: number, s: number, X: (x: number) => number, Y: (y: number) => number, ridotto: boolean) {
    const x0 = X(SCHERMO.x0), y0 = Y(SCHERMO.y0), w = (SCHERMO.x1 - SCHERMO.x0) * s, h = (SCHERMO.y1 - SCHERMO.y0) * s;
    g.save();
    // la luce dello schermo sulla console
    const vivo = 0.94 + 0.06 * Math.sin(t * 2 * Math.PI * 0.37);
    g.globalCompositeOperation = "screen";
    const sp = g.createRadialGradient(x0 + w / 2, y0 + h / 2, w * 0.3, x0 + w / 2, y0 + h / 2, w * 1.25);
    sp.addColorStop(0, `rgba(60,200,110,${0.14 * vivo})`);
    sp.addColorStop(1, "rgba(60,200,110,0)");
    g.fillStyle = sp;
    g.fillRect(x0 - w, y0 - h * 1.4, w * 3, h * 3.6);
    g.globalCompositeOperation = "source-over";
    g.beginPath();
    g.roundRect(x0, y0, w, h, SCHERMO.raggio * s);
    g.clip();
    const base = g.createRadialGradient(x0 + w * 0.45, y0 + h * 0.5, 0, x0 + w * 0.45, y0 + h * 0.5, w * 0.75);
    base.addColorStop(0, "#0d2c17");
    base.addColorStop(1, "#020a05");
    g.fillStyle = base;
    g.fillRect(x0, y0, w, h);
    const cx = x0 + w * 0.38, cy = y0 + h * 0.52, R = h * 0.4;
    g.strokeStyle = "rgba(60,190,100,0.38)";
    g.lineWidth = Math.max(0.8, 0.9 * s);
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
    // il fascio: un giro ogni tre secondi (più piano con il movimento ridotto), con la scia del fosforo
    const ang = ((t / (ridotto ? 6 : 3)) % 1) * Math.PI * 2 - Math.PI / 2;
    const scia = g.createConicGradient(ang, cx, cy);
    scia.addColorStop(0, "rgba(120,255,150,0)");
    scia.addColorStop(0.62, "rgba(120,255,150,0)");
    scia.addColorStop(0.97, "rgba(120,255,150,0.30)");
    scia.addColorStop(1, "rgba(150,255,175,0.55)");
    g.fillStyle = scia;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(190,255,205,0.95)";
    g.shadowColor = "rgba(120,255,150,0.9)";
    g.shadowBlur = 4 * s;
    g.lineWidth = Math.max(1, 1.1 * s);
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
    g.stroke();
    // le scritte: «NESSUN CONTATTO», «ECO — —», senza l'ambra
    g.font = `500 ${(7.2 * s).toFixed(1)}px "IBM Plex Mono", Consolas, monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const tx = x0 + w * 0.8;
    g.fillStyle = "rgba(130,220,150,0.8)";
    g.shadowColor = "rgba(120,255,150,0.6)";
    g.shadowBlur = 3 * s;
    g.fillText("NESSUN", tx, y0 + h * 0.2);
    g.fillText("CONTATTO", tx, y0 + h * 0.33);
    g.fillStyle = "rgba(120,200,140,0.6)";
    g.fillText("ECO", tx, y0 + h * 0.56);
    g.fillText("— —", tx, y0 + h * 0.69);
    g.shadowBlur = 0;
    g.fillStyle = "rgba(0,0,0,0.28)";
    for (let y = y0; y < y0 + h; y += 2 * s) g.fillRect(x0, y, w, Math.max(0.6, 0.7 * s));
    const vetro = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
    vetro.addColorStop(0, "rgba(220,240,230,0.10)");
    vetro.addColorStop(0.35, "rgba(220,240,230,0.02)");
    vetro.addColorStop(1, "rgba(0,0,0,0.25)");
    g.fillStyle = vetro;
    g.fillRect(x0, y0, w, h);
    g.restore();
  }

  /** La polvere nell'aria: macchie chiare, larghe e sfocate, che salgono piano. */
  private polvere(g: CanvasRenderingContext2D, t: number, mp: Mappa) {
    g.save();
    g.globalCompositeOperation = "screen";
    for (const p of POLVERE) {
      const x = mp.qx + ((((p.x + p.vx * t) % 1) + 1) % 1) * mp.qw;
      const y = mp.qy + ((((p.y + p.vy * t + 0.01 * Math.sin(t * 0.3 + p.fase)) % 1) + 1) % 1) * mp.qh;
      const r = p.raggio * mp.qw;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(230,236,240,${p.luce})`);
      gr.addColorStop(0.6, `rgba(230,236,240,${p.luce * 0.6})`);
      gr.addColorStop(1, "rgba(230,236,240,0)");
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    g.restore();
  }
}
