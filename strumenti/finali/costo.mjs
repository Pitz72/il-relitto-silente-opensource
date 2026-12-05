// ============================================================================
//  Quanto costa dal vivo la scena di un finale (documento 43, §13). La fa andare
//  a tempo vero, in Edge senza finestra e con la scheda video vera, a 1920 × 1080,
//  e in ogni inquadratura misura l'intervallo fra un fotogramma e il successivo:
//  a 60 fotogrammi al secondo sono 16,7 ms, e uno oltre i 25 ms è un fotogramma
//  saltato. Misura anche il lavoro della pagina dentro il fotogramma (il disegno
//  che chiede alla scheda video, non il tempo che la scheda ci mette). Sono numeri
//  per confrontare un prima e un dopo sulla stessa macchina, come quelli di
//  `strumenti/intro/costo.mjs`, non numeri assoluti.
//    npm --prefix app run build
//    npm --prefix app run anteprima      (in un altro terminale: la porta 5276)
//    node strumenti/finali/costo.mjs [--ridotta] [--secondi 6] [istanti…]
//  Di suo misura la pagina costruita, quella che finisce nel gioco (la pagina
//  dello sviluppo è più lenta di suo), com'è per chi non ha toccato le opzioni,
//  negli istanti di «Vivi» con le varianti V5, V6 e V13: uno per inquadratura, e
//  l'accensione dei reattori. RELITTO_INTRO cambia l'indirizzo.
// ============================================================================
process.env.RELITTO_INTRO ??= "http://localhost:5276/?finale=vivi&revisione&varianti=V5,V6,V13";
const { apriRevisione, attendi } = await import("../intro/cdp_edge.mjs");

const arg = process.argv.slice(2);
const ridotta = arg.includes("--ridotta");
const secondi = arg.includes("--secondi") ? Number(arg[arg.indexOf("--secondi") + 1]) : 6;
const dati = arg.filter((a, i) => /^[\d.]+$/.test(a) && arg[i - 1] !== "--secondi").map(Number);
// il risveglio, l'oblò, il muso, la nave sola, il pugno, la plancia, il ripiano, la radio, i comandi,
// l'accensione (le braci, la fiammata, la nave che parte), la nave che se ne va, il registro
const istanti = dati.length ? dati : [27, 37, 45, 56, 80, 119, 131, 148.5, 157, 166, 176, 192];

const r = await apriRevisione(9383, "relitto-edge-costo-finale");
await r.valuta(`(()=>{const i=document.querySelector('.revisione input[type=range]');i.step='any';})()`);
await r.scegli("sottotitoli", false);
await r.scegli("con le voci", true);
await r.scegli("qualità ridotta", ridotta);
// il lavoro della pagina: quanto dura ogni giro del ciclo della scena (che si richiama da sé a ogni fotogramma);
// `__quadroLibero` resta il vero requestAnimationFrame, per il giro che misura gli intervalli
await r.valuta(`(()=>{const vero=window.requestAnimationFrame.bind(window);window.__lavoro=[];window.__quadroLibero=vero;
  window.requestAnimationFrame=(f)=>vero((ora)=>{const a=performance.now();f(ora);window.__lavoro.push(performance.now()-a);});})()`);
const premi = (testo) =>
  r.valuta(`(()=>{const b=[...document.querySelectorAll('.revisione button')].find(x=>x.textContent.trim()===${JSON.stringify(testo)});if(b)b.click();return !!b;})()`);

const scheda = await r.valuta(`(()=>{const g=document.createElement('canvas').getContext('webgl2');
  const e=g&&g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'?';})()`);
console.log(`La scena dal vivo, ${secondi} s per inquadratura${ridotta ? ", a qualità ridotta" : ""}; ${scheda}`);
console.log("  da (s)  inquadratura                 fotogrammi  intervallo medio   95 su 100   il più lungo   saltati   lavoro della pagina (medio, il più lungo)");
const ms = (x) => x.toFixed(1).padStart(5);
let peggio = 0;
for (const t of istanti) {
  await r.vai(t);
  await premi("Riproduci");
  await attendi(600);
  const esito = JSON.parse(
    await r.valuta(`new Promise((fine)=>{const d=[];let u=null;const t0=performance.now();window.__lavoro.length=0;
      const q=(ora)=>{if(u!==null)d.push(ora-u);u=ora;if(performance.now()-t0<${secondi * 1000})window.__quadroLibero(q);
        else fine(JSON.stringify({d,l:window.__lavoro.slice(),scena:(document.querySelector('.revisione .scena')||{}).textContent||''}));};
      window.__quadroLibero(q);})`),
  );
  await premi("Pausa");
  const d = esito.d.slice().sort((a, b) => a - b), l = esito.l;
  const media = d.reduce((a, b) => a + b, 0) / Math.max(1, d.length);
  const saltati = d.filter((x) => x > 25).length;
  peggio = Math.max(peggio, saltati / Math.max(1, d.length));
  console.log(
    `  ${String(t).padStart(6)}  ${esito.scena.padEnd(28).slice(0, 28)} ${String(d.length).padStart(9)}  ${ms(media)} ms (${(1000 / media).toFixed(0).padStart(3)} al s)  ` +
      `${ms(d[Math.floor(d.length * 0.95)] ?? 0)} ms     ${ms(d[d.length - 1] ?? 0)} ms   ${String(saltati).padStart(7)}   ` +
      `${ms(l.reduce((a, b) => a + b, 0) / Math.max(1, l.length))} ms, ${ms(Math.max(0, ...l))} ms`,
  );
}
console.log(`\nNel punto peggiore i fotogrammi saltati sono ${(peggio * 100).toFixed(1)} su 100.`);
await r.chiudi();
