// ============================================================================
//  Il ramo delle azioni e il fiore (06-app-desktop.md, §4.7 e §6; la tavola
//  della membrana). Il ramo attraversa il fondo dello schermo su due fili: le
//  cose sono baccelli, le uscite bocche. Toccare una cosa apre il suo fiore,
//  nella fascia libera sotto il testo. «Usa con…» si fa in due tocchi: le cose
//  possibili si accendono tutte. Un attrezzo in mano accende le cose su cui si
//  usa. I suggerimenti del testo accendono il loro pulsante per qualche secondo.
//  Ogni pulsante dice che cosa fa: data-comando il comando che manda,
//  data-avvia il passo che apre (il fiore, «Usa con…», l'attrezzo in mano, le
//  cose in più). La prova dei finali nell'eseguibile clicca seguendo questi.
// ============================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import type { Forma } from "../../stile/atmosfere";
import type { Cosa } from "../../motore/tipi";
import type { ModelloAzione } from "../../azione/modello";
import { disponiFilo, disponiFiore, gambo, MISURE, origineIngrandimento, percorsoDelFilo, quantiStanno, scalaMinimaPer, type Disposizione, type Filo, type PostoPetalo } from "./geometria";
import { baccelliDi, bersagli, CANALI_SECONDARI, GLIFO_TASTO, MOTIVO_CANALI, petaliDi, type Azione, type Baccello, type Fili, type Selezione, type VocePetalo } from "./azioni";
import type { Costi } from "./costi";
import "./ramo.css";

interface Props {
  modello: ModelloAzione;
  cose: readonly Cosa[];
  forma: Forma;
  selezione: Selezione;
  /** le chiavi accese dai suggerimenti */
  accesi: ReadonlySet<string>;
  /** l'aria che costano le azioni già provate (D16; costi.ts) */
  costi: Costi;
  /** la larghezza e l'altezza del palco, in pixel */
  palco: { W: number; H: number };
  azione: (a: Azione) => void;
  /** «altri» apre il gruppo nascosto di un filo */
  apriAltri: (filo: Filo, gruppo: string) => void;
  altri: { filo: Filo; gruppo: string } | null;
  /** l'aria sul visore, se si legge: quando è poca la cella di riserva passa davanti */
  aria?: number | null;
  /** la protezione vitale: l'ascolto e la traduzione sono spenti */
  canaliChiusi?: boolean;
  /** il carattere scelto nelle opzioni: quando cambia i baccelli si rimisurano */
  scrittura?: string;
}

interface Pezzo extends Baccello {
  filo: Filo;
  gruppo: string;
}

const STRINGI = "+";

export default function Ramo({ modello, cose, forma, selezione, accesi, costi, palco, azione, apriAltri, altri, aria = null, canaliChiusi = false, scrittura = "" }: Props) {
  const fili = useMemo(() => baccelliDi(modello, cose, aria), [modello, cose, aria]);
  const pezzi: Pezzo[] = useMemo(
    () => (["alto", "basso"] as Filo[]).flatMap((filo) => fili[filo].flatMap((g) => g.baccelli.map((b) => ({ ...b, filo, gruppo: g.nome })))),
    [fili],
  );
  const misure = useRef(new Map<string, HTMLElement>());
  // i gruppi come stanno davvero sui fili (le cose in più del filo alto scendono), e dove
  const [stato, setStato] = useState<{ fili: Fili; d: Record<Filo, Disposizione> } | null>(null);
  const { W } = palco;

  // misura i baccelli alla scala piena, poi li dispone sui due fili
  useLayoutEffect(() => {
    if (!W) return;
    // la larghezza alla scala piena: un baccello già stretto si misura e si divide
    const largo = (chiave: string) => {
      const el = misure.current.get(chiave);
      return el ? el.offsetWidth / Number(el.dataset.scala ?? 1) : 80;
    };
    const campione = misure.current.get("misura:+");
    const piu = campione?.offsetWidth ?? 50;
    // il «+N» ha il corpo più piccolo del ramo (come gli attrezzi): dice quanto si può stringere
    const minima = scalaMinimaPer(campione ? parseFloat(getComputedStyle(campione).fontSize) : 13.2);
    const gruppi = (gs: Fili["alto"]) => gs.map((g) => ({ nome: g.nome, larghezze: g.baccelli.map((b) => largo(b.chiave)), riducibile: g.riducibile }));
    let alto = fili.alto;
    let basso = fili.basso;
    const iQui = alto.findIndex((g) => g.nome === "qui");
    if (iQui >= 0) {
      const k = quantiStanno(gruppi(alto), iQui, W, minima);
      if (k < alto[iQui].baccelli.length) {
        const coda = alto[iQui].baccelli.slice(k);
        alto = alto.map((g, i) => (i === iQui ? { ...g, baccelli: g.baccelli.slice(0, k) } : g));
        basso = [{ nome: "qui-segue", etichetta: "e qui", baccelli: coda, riducibile: true }, ...basso];
      }
    }
    setStato({
      fili: { alto, basso },
      d: { alto: disponiFilo(gruppi(alto), W, "alto", forma, piu, minima), basso: disponiFilo(gruppi(basso), W, "basso", forma, piu, minima) },
    });
  }, [fili, W, forma, scrittura]);
  const disposizione = stato?.d ?? null;
  const disposti = stato?.fili ?? fili;

  const possibili = useMemo(() => bersagli(selezione, modello), [selezione, modello]);
  const scegliendo = selezione.tipo === "usaCon" || selezione.tipo === "inMano";

  // dove sta ogni baccello (e i «+N»)
  const posti = new Map<string, { x: number; y: number; scala: number }>();
  const piu: { filo: Filo; gruppo: string; nascosti: Pezzo[]; x: number; y: number; scala: number }[] = [];
  if (disposizione)
    for (const filo of ["alto", "basso"] as Filo[]) {
      const d = disposizione[filo];
      disposti[filo].forEach((g, i) => {
        const n = d.mostrati[i];
        g.baccelli.slice(0, n).forEach((b, k) => posti.set(b.chiave, { ...d.posti[i][k], scala: d.scala }));
        if (g.baccelli.length > n)
          piu.push({
            filo,
            gruppo: g.nome,
            nascosti: g.baccelli.slice(n).map((b) => ({ ...b, filo, gruppo: g.nome })),
            ...d.posti[i][n],
            scala: d.scala,
          });
      });
    }

  // ---- le cose che si spostano e quelle che arrivano (documento 30, 2.3) ------
  // Una cosa presa scivola da «qui» a «con te», e le altre si rimettono in fila: si ricorda dove stava
  // ogni baccello e, disposto il ramo, lo si fa partire da lì (FLIP, con una trasformazione sola). Le
  // cose nuove germogliano da sinistra a destra lungo il filo; nell'acciaio si accendono come spie.
  const postiPrima = useRef<Map<string, { x: number; y: number }> | null>(null);
  const postiOra = useRef(posti);
  postiOra.current = posti;
  useLayoutEffect(() => {
    if (!disposizione) return;
    const prima = postiPrima.current;
    const ora = postiOra.current;
    postiPrima.current = new Map([...ora].map(([k, p]) => [k, { x: p.x, y: p.y }]));
    const uno = misure.current.values().next().value;
    if (!prima || !uno?.animate || uno.closest("[data-movimento]")?.getAttribute("data-movimento") === "ridotto") return;
    const nuovi: [HTMLElement, number][] = [];
    for (const [k, p] of ora) {
      const el = misure.current.get(k);
      if (!el) continue;
      const q = prima.get(k);
      if (!q) nuovi.push([el, p.x]);
      else if (Math.abs(q.x - p.x) + Math.abs(q.y - p.y) > 2)
        el.animate([{ transform: `translate(calc(-50% + ${q.x - p.x}px), calc(-50% + ${q.y - p.y}px))` }, { transform: "translate(-50%, -50%)" }], {
          duration: 620,
          easing: "cubic-bezier(.3, .7, .2, 1)",
        });
    }
    const acciaio = forma === "acciaio";
    nuovi
      .sort((a, b) => a[1] - b[1])
      .forEach(([el], i) =>
        el.animate(
          acciaio
            ? [{ opacity: 0 }, { opacity: 0.85, offset: 0.3 }, { opacity: 0.2, offset: 0.45 }, { opacity: 1 }]
            : [{ opacity: 0, transform: "translate(-50%, -50%) scale(.78)" }, { opacity: 1, transform: "translate(-50%, -50%) scale(1)" }],
          { duration: acciaio ? 420 : 560, delay: Math.min(i * 34, 560), easing: "cubic-bezier(.2, .8, .3, 1.12)", fill: "backwards" },
        ),
      );
  }, [stato]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- il fiore ------------------------------------------------------------
  const aperta = selezione.tipo === "fiore" ? selezione.cosa : null;
  const menu = aperta ? [...modello.qui, ...modello.conTe].find((m) => m.id === aperta) : undefined;
  const petali: VocePetalo[] = useMemo(() => {
    if (menu) return petaliDi(menu, modello, costi);
    if (altri) {
      const g = disposti[altri.filo].find((x) => x.nome === altri.gruppo);
      const n = disposizione?.[altri.filo].mostrati[disposti[altri.filo].indexOf(g!)] ?? 0;
      return (g?.baccelli.slice(n) ?? []).map((b) => ({ chiave: b.chiave, etichetta: b.etichetta, nota: null, anello: 1, azione: b.azione, comando: null }));
    }
    if (scegliendo) {
      // i bersagli che non sono baccelli in vista: un petalo ciascuno
      const out: VocePetalo[] = [];
      for (const [id, comando] of possibili)
        if (!posti.has(`cosa:${id}`)) out.push({ chiave: `bersaglio:${id}`, etichetta: nomeDelBersaglio(id, cose, selezione), nota: null, anello: 1, azione: { tipo: "comando", comando }, comando });
      return out;
    }
    return [];
  }, [menu, altri, scegliendo, possibili, modello, costi, disposti, disposizione]); // eslint-disable-line react-hooks/exhaustive-deps

  const ancora = (() => {
    if (aperta) {
      const p = posti.get(`cosa:${aperta}`) ?? piu.find((x) => x.nascosti.some((b) => b.cosa === aperta));
      return p ? { x: p.x, y: p.y } : null;
    }
    if (altri) {
      const p = piu.find((x) => x.filo === altri.filo && x.gruppo === altri.gruppo);
      return p ? { x: p.x, y: p.y } : null;
    }
    if (scegliendo && petali.length) return { x: palco.W / 2, y: (disposizione?.alto.posti[0]?.[0]?.y ?? palco.H * 0.85) };
    return null;
  })();

  const misurePetali = useRef(new Map<string, HTMLElement>());
  const [postiPetali, setPostiPetali] = useState<PostoPetalo[] | null>(null);
  useLayoutEffect(() => {
    if (!ancora || !petali.length) {
      setPostiPetali(null);
      return;
    }
    const p = petali.map((x) => {
      const el = misurePetali.current.get(x.chiave);
      return { larghezza: el?.offsetWidth ?? 90, altezza: el?.offsetHeight ?? 32, anello: x.anello };
    });
    // la mezza altezza dei baccelli, com'è adesso: i petali non scendono a toccarli
    const mezzo = Math.max(0, ...[...misure.current.values()].map((el) => el.offsetHeight)) / 2;
    setPostiPetali(disponiFiore(ancora, p, W, forma, mezzo));
  }, [petali, ancora?.x, ancora?.y, W, forma, scrittura]); // eslint-disable-line react-hooks/exhaustive-deps

  // «tocca una cosa accesa» sta sotto il testo, sopra i petali: se i petali salgono fin lì (quando sono su due
  // file) la barra sale quanto serve, e non resta sotto di loro. Il suo posto solito è quello del foglio di stile
  // (ramo.css: il fondo della lamina più 0,6); quello nuovo si calcola dai petali soltanto, mai da dove sta lei
  const barra = useRef<HTMLDivElement>(null);
  const [cimaBarra, setCimaBarra] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = barra.current;
    let cima: number | null = null;
    if (el && postiPetali?.length) {
      const solita = ((MISURE.fondoLamina + 0.6) * W) / 100;
      const petaloPiuAlto = Math.min(...postiPetali.map((p, i) => p.y - (misurePetali.current.get(petali[i]?.chiave ?? "")?.offsetHeight ?? 34) / 2));
      const sopra = Math.floor(petaloPiuAlto - el.offsetHeight - 4);
      if (sopra < solita) cima = sopra;
    }
    setCimaBarra(cima);
  }, [scegliendo, postiPetali, W, scrittura]); // eslint-disable-line react-hooks/exhaustive-deps

  // il primo petalo prende il fuoco quando il fiore si apre
  const fioreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (postiPetali && (aperta || altri)) fioreRef.current?.querySelector<HTMLButtonElement>("button.petalo")?.focus({ preventScroll: true });
  }, [postiPetali !== null, aperta, altri]); // eslint-disable-line react-hooks/exhaustive-deps

  const frecceNelFiore = (e: ReactKeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    const tutti = [...(fioreRef.current?.querySelectorAll<HTMLButtonElement>("button.petalo") ?? [])];
    const i = tutti.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    e.stopPropagation();
    const avanti = e.key === "ArrowRight" || e.key === "ArrowDown";
    tutti[(i + (avanti ? 1 : tutti.length - 1)) % tutti.length].focus();
  };

  const toccaBaccello = (b: Pezzo) => {
    if (scegliendo) {
      const comando = b.cosa ? possibili.get(b.cosa) : undefined;
      if (comando) azione({ tipo: "comando", comando });
      else azione({ tipo: "chiudi" });
      return;
    }
    if (b.azione.tipo === "apri" && aperta === b.cosa) azione({ tipo: "chiudi" });
    else azione(b.azione);
  };

  const H = palco.H;
  const classeBaccello = (b: Pezzo) => {
    const c = ["baccello", b.tipo];
    if (b.gruppo === "con te") c.push("con-te");
    if (b.attrezzo) c.push("strumento");
    if (aperta && b.cosa === aperta) c.push("aperto");
    if (accesi.has(b.chiave)) c.push("acceso");
    if (scegliendo) c.push(b.cosa && possibili.has(b.cosa) ? "possibile" : "spento");
    if (selezione.tipo === "inMano" && b.attrezzo === selezione.attrezzo) c.push("in-mano");
    return c.join(" ");
  };

  return (
    <div className="ramo" data-forma={forma} data-scegliendo={scegliendo ? "" : undefined}>
      <svg className="ramo-fili" viewBox="0 0 1000 562.5" preserveAspectRatio="none" aria-hidden="true">
        {disposti.alto.length > 0 && <path className="filo alto" d={percorsoDelFilo("alto", forma)} vectorEffect="non-scaling-stroke" />}
        {disposti.basso.length > 0 && <path className="filo basso" d={percorsoDelFilo("basso", forma, 0.02, 0.98)} vectorEffect="non-scaling-stroke" />}
      </svg>
      {/* il segnale sul filo alto (documento 30, 1.5): ogni sette secondi una luce lo percorre, nella
          membrana la linfa, nell'acciaio un impulso sul cavo; in uno strato suo, che ridipinge solo il
          tratto che corre */}
      {disposti.alto.length > 0 && (
        <svg className="ramo-segnale" viewBox="0 0 1000 562.5" preserveAspectRatio="none" aria-hidden="true">
          <path className="segnale alone" d={percorsoDelFilo("alto", forma)} pathLength={1000} />
          <path className="segnale" d={percorsoDelFilo("alto", forma)} pathLength={1000} />
        </svg>
      )}

      {/* le etichette dei gruppi */}
      {disposizione &&
        (["alto", "basso"] as Filo[]).flatMap((filo) =>
          disposti[filo].map((g, i) => {
            const e = disposizione[filo].etichette[i];
            return e ? (
              <div key={`${filo}:${g.nome}`} className={`etichetta-ramo ${filo}`} style={{ left: e.x, top: e.y }} aria-hidden="true">
                {g.etichetta ?? g.nome}
              </div>
            ) : null;
          }),
        )}

      {/* i baccelli: misurati alla scala piena, poi messi al loro posto */}
      <nav className="baccelli" aria-label={modello.fase === "gioco" ? "Che cosa fare" : "Le risposte"}>
        {(["alto", "basso"] as Filo[]).map((filo) => (
          <div key={filo} role="group" aria-label={filo === "alto" ? "Qui" : "Con te"}>
            {pezzi
              .filter((b) => b.filo === filo)
              .map((b) => {
                const p = posti.get(b.chiave);
                const glifo = b.tasto ? (GLIFO_TASTO[b.tasto] ?? b.tasto.toUpperCase()) : null;
                return (
                  <button
                    key={b.chiave}
                    ref={(el) => {
                      if (el) misure.current.set(b.chiave, el);
                      else misure.current.delete(b.chiave);
                    }}
                    type="button"
                    data-chiave={b.chiave}
                    data-comando={scegliendo ? (b.cosa ? possibili.get(b.cosa) : undefined) : b.azione.tipo === "comando" ? b.azione.comando : undefined}
                    data-avvia={!scegliendo && b.azione.tipo !== "comando" ? b.azione.tipo : undefined}
                    className={classeBaccello(b)}
                    style={
                      p
                        ? { left: p.x, top: p.y, ["--scala" as string]: p.scala, ["--origine" as string]: origineIngrandimento(p.x, misure.current.get(b.chiave)?.offsetWidth ?? 0, W) }
                        : { visibility: "hidden", left: -9999, top: 0 }
                    }
                    data-scala={p?.scala ?? 1}
                    tabIndex={p && (!scegliendo || (b.cosa && possibili.has(b.cosa))) ? 0 : -1}
                    aria-hidden={p ? undefined : true}
                    aria-haspopup={b.azione.tipo === "apri" ? "menu" : undefined}
                    aria-expanded={b.azione.tipo === "apri" ? aperta === b.cosa : undefined}
                    aria-keyshortcuts={b.tasto ?? undefined}
                    disabled={canaliChiusi && b.attrezzo === "matrice"}
                    aria-label={b.titolo ? `${b.etichetta}, ${b.titolo}` : canaliChiusi && b.attrezzo === "matrice" ? `${b.etichetta}: ${MOTIVO_CANALI.toLowerCase()}` : undefined}
                    title={canaliChiusi && b.attrezzo === "matrice" ? MOTIVO_CANALI : b.titolo}
                    onClick={(e) => {
                      e.stopPropagation();
                      toccaBaccello(b);
                    }}
                  >
                    <span className="baccello-testo">{b.etichetta}</span>
                    {glifo && <span className="tasto" aria-hidden="true">{glifo}</span>}
                  </button>
                );
              })}
          </div>
        ))}
        {piu.map((x) => {
          // aperta una cosa che sta qui dietro, al posto di «+7» c'è il suo nome, acceso come il pulsante di una cosa in
          // vista: prima il fiore restava appeso a «+7», e niente diceva di quale cosa fosse (revisione 44, INT-7). Cresce
          // verso sinistra, dal bordo destro del «+N»
          const sua = aperta ? x.nascosti.find((b) => b.cosa === aperta) : undefined;
          const largo = sua ? (((misure.current.get(sua.chiave)?.offsetWidth ?? 0) - (misure.current.get("misura:+")?.offsetWidth ?? 0)) * x.scala) / 2 : 0;
          return (
          <button
            key={`piu:${x.filo}:${x.gruppo}`}
            type="button"
            className={`baccello ${sua ? "nome-dietro" : "piu"} ${x.gruppo === "con te" ? "con-te" : ""} ${sua || (altri?.gruppo === x.gruppo && altri.filo === x.filo) ? "aperto" : ""} ${scegliendo ? "spento" : x.nascosti.some((b) => accesi.has(b.chiave)) ? "acceso" : ""}`}
            style={{ left: x.x - Math.max(0, largo), top: x.y, ["--scala" as string]: x.scala }}
            // i nomi di quello che c'è dietro, per chi ci passa sopra con il mouse
            title={sua ? undefined : x.nascosti.map((b) => b.etichetta).join(", ")}
            aria-haspopup="menu"
            data-avvia="altri"
            data-nascosti={x.nascosti.map((b) => b.chiave).join(" ")}
            aria-expanded={altri?.gruppo === x.gruppo}
            aria-label={`altre ${x.nascosti.length} cose: ${x.nascosti.map((b) => b.etichetta).join(", ")}`}
            onClick={(e) => {
              e.stopPropagation();
              if (sua || scegliendo || (altri?.gruppo === x.gruppo && altri.filo === x.filo)) azione({ tipo: "chiudi" });
              else apriAltri(x.filo, x.gruppo);
            }}
          >
            {sua ? <span className="baccello-testo">{sua.etichetta}</span> : `${STRINGI}${x.nascosti.length}`}
          </button>
          );
        })}
        {/* il campione del «+N», per misurarlo */}
        <span
          className="baccello piu misura"
          aria-hidden="true"
          ref={(el) => {
            if (el) misure.current.set("misura:+", el);
          }}
        >
          +99
        </span>
      </nav>

      {/* «Usa con…» e l'attrezzo in mano: che cosa si sta facendo */}
      {scegliendo && (
        <div className="scelta-in-corso" role="status" ref={barra} style={cimaBarra !== null ? { top: cimaBarra } : undefined}>
          {selezione.tipo === "usaCon"
            ? `${selezione.voce.etichetta.replace(/\s*con…$|…$/, "")} ${nomeDiCosa(selezione.cosa, cose)} ${/con…$/.test(selezione.voce.etichetta) || selezione.voce.comando !== null ? "con" : ""}… tocca una cosa accesa`.replace(/ +…/, "…")
            : `${selezione.etichetta} in mano: tocca una cosa accesa`}
          <button type="button" className="annulla" onClick={() => azione({ tipo: "chiudi" })}>
            annulla <span aria-hidden="true">· Esc</span>
          </button>
        </div>
      )}

      {/* il fiore */}
      {ancora && petali.length > 0 && (
        <div className={`fiore ${postiPetali ? "aperto" : ""}`} ref={fioreRef} role="menu" aria-label={menu ? `Che cosa fare con ${nomeDiCosa(menu.id, cose)}` : "Altre cose"} onKeyDown={frecceNelFiore}>
          <svg className="gambi" viewBox={`0 0 ${palco.W} ${H}`} aria-hidden="true">
            {postiPetali?.map((p, i) => {
              // i posti sono del fiore di prima finché l'effetto non li rifà: quando i petali
              // cambiano numero («Usa con…» che apre i bersagli) qualcuno non ha ancora petalo
              const v = petali[i];
              if (!v) return null;
              const el = misurePetali.current.get(v.chiave);
              return <path key={v.chiave} d={gambo({ x: ancora.x, y: ancora.y - (el?.offsetHeight ?? 32) / 2 }, p, el?.offsetHeight ?? 32)} />;
            })}
          </svg>
          {petali.map((p, i) => {
            const posto = postiPetali?.[i];
            const chiuso = canaliChiusi && !!p.verbo && CANALI_SECONDARI.has(p.verbo);
            return (
              <button
                key={p.chiave}
                ref={(el) => {
                  if (el) misurePetali.current.set(p.chiave, el);
                  else misurePetali.current.delete(p.chiave);
                }}
                type="button"
                role="menuitem"
                data-chiave={p.chiave}
                data-comando={p.azione.tipo === "comando" ? p.azione.comando : undefined}
                data-avvia={p.azione.tipo !== "comando" ? p.azione.tipo : undefined}
                // i bersagli che stanno dietro «+N» si accendono come quelli in vista: «tocca una cosa accesa» vale anche per
                // loro (revisione 44, INT-2: il cristallo, un passo obbligato, restava bianco)
                className={`petalo anello-${posto?.anello ?? p.anello} ${scegliendo ? "possibile" : p.comando && accesi.has(`comando:${p.comando}`) ? "acceso" : ""}${chiuso ? " chiuso" : ""}`}
                disabled={chiuso}
                title={chiuso ? MOTIVO_CANALI : undefined}
                aria-label={chiuso ? `${p.etichetta}: ${MOTIVO_CANALI.toLowerCase()}` : undefined}
                style={
                  posto
                    ? { left: posto.x, top: posto.y, transitionDelay: `${i * 35}ms`, ["--origine" as string]: origineIngrandimento(posto.x, misurePetali.current.get(p.chiave)?.offsetWidth ?? 0, W) }
                    : { visibility: "hidden", left: -9999, top: 0 }
                }
                onClick={(e) => {
                  e.stopPropagation();
                  azione(p.azione);
                }}
              >
                {p.etichetta}
                {p.nota && <small>{p.nota}</small>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function nomeDiCosa(id: string, cose: readonly Cosa[]): string {
  const c = cose.find((x) => x.id === id);
  if (!c) return id;
  const n = c.nome.replace(/'/g, "’");
  return /^(Il|Lo|La|I|Gli|Le|L’|Un|Uno|Una)\b/.test(n) ? n[0].toLowerCase() + n.slice(1) : n;
}

function nomeDelBersaglio(id: string, cose: readonly Cosa[], sel: Selezione): string {
  if (cose.some((c) => c.id === id)) return nomeDiCosa(id, cose);
  if (sel.tipo === "usaCon") return sel.voce.secondi.find((s) => s.id === id)?.etichetta ?? id;
  return id;
}
