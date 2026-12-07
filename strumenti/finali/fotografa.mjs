// ============================================================================
//  Fotografa la scena di un finale ai secondi dati, dalla revisione nel browser
//  di sviluppo (documento 43). Serve a guardarla inquadratura per inquadratura
//  mentre la si regola. Usa Edge senza finestra, come gli strumenti dell'intro.
//    npm --prefix app run dev            (in un altro terminale: la porta 5274)
//    node strumenti/finali/fotografa.mjs <cartella> [--film] [--scala 0.5] <passi…>
//  I passi si fanno in ordine:
//    48 60 171.5           una foto a quel secondo: <cartella>/<nome>t048.0.jpg (1920 × 1080 per la scala)
//    --nome a-             il prefisso delle foto che seguono (per mettere accanto più prove)
//    --js "<espressione>"  da valutare nella pagina (per provare un'inquadratura: `__finale.MUSO.fov = 30`)
//    --taglio x,y,l,a      solo quel rettangolo del quadro (in punti di 1920 × 1080), alla scala data
//    --frasi               una foto per frase, a metà del suo tempo sullo schermo (senza la voce: le frasi si leggono)
//  `--film`: com'è nel gioco con «Sottotitoli delle cinematiche: no» (con la voce, senza le frasi e senza i
//  sottotitoli dei suoni). RELITTO_INTRO cambia l'indirizzo (di suo «Vivi» con le varianti V5, V6 e V13).
//  Il filmato intero lo fa `strumenti/intro/filma.mjs`, con lo stesso indirizzo.
// ============================================================================
import { mkdirSync, writeFileSync } from "node:fs";

process.env.RELITTO_INTRO ??= "http://localhost:5274/?finale=vivi&revisione&varianti=V5,V6,V13";
const { apriRevisione } = await import("../intro/cdp_edge.mjs");

const arg = process.argv.slice(2);
const uscita = arg.shift();
if (!uscita || !arg.length) {
  console.log('uso: node strumenti/finali/fotografa.mjs <cartella> [--film] [--scala 0.5] [--nome a-] [--js "<espressione>"] [--taglio x,y,l,a] <secondi…>');
  process.exit(1);
}
const r = await apriRevisione(9381, "relitto-edge-finale");
await r.valuta(`(()=>{const i=document.querySelector('.revisione input[type=range]');i.step='any';})()`);
mkdirSync(uscita, { recursive: true });
let scala = 0.5, nome = "", taglio = { x: 0, y: 0, width: 1920, height: 1080 };
for (let i = 0; i < arg.length; i++) {
  const a = arg[i];
  if (a === "--film") {
    await r.scegli("sottotitoli", false);
    await r.scegli("con le voci", true);
  } else if (a === "--scala") scala = Number(arg[++i]);
  else if (a === "--nome") nome = arg[++i];
  else if (a === "--taglio") {
    const [x, y, width, height] = arg[++i].split(",").map(Number);
    taglio = { x, y, width, height };
  } else if (a === "--js") console.log("js:", JSON.stringify(await r.valuta(arg[++i])));
  else if (a === "--frasi") {
    // una foto per frase, a metà del tempo in cui il suo testo è pieno (le frasi si vedono solo senza la voce)
    const tempi = await r.valuta("__finale.regia().dette.map((d) => [d.id ?? 'x', (d.pieno + d.esce) / 2])");
    for (const [id, t] of tempi) await foto(t, `${nome}${id}-`);
  } else await foto(a, nome);
}
async function foto(t, prefisso) {
  await r.vai(t);
  const f = await r.manda("Page.captureScreenshot", { format: "jpeg", quality: 90, clip: { ...taglio, scale: scala } });
  const file = `${uscita}/${prefisso}t${Number(t).toFixed(1).padStart(5, "0")}.jpg`;
  writeFileSync(file, Buffer.from(f.result.data, "base64"));
  console.log("ok", file);
}
await r.chiudi();
