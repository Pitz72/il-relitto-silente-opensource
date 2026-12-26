// ============================================================================
//  Da dove riprende «Continua» (06-app-desktop.md, §4.6). Pura.
//  La partita in corso, se c'è (tornando dal gioco al menu); altrimenti il
//  salvataggio più recente fra quelli che si leggono e la cui partita non è
//  finita, automatico compreso.
// ============================================================================
import { DA_TENERE } from "../gioco/daParte.ts";
import { nomeDelPosto, type Posto } from "../gioco/salvataggi.ts";
import { romano } from "../lib/italiano.ts";

export function daContinuare(posti: readonly Posto[] | null): Posto | null {
  let meglio: Posto | null = null;
  for (const p of posti ?? []) {
    if (!p.presente || !p.leggibile || !p.creato) continue;
    if (p.riassunto && p.riassunto.esito && p.riassunto.esito !== "in_corso") continue;
    if (!meglio || p.creato > meglio.creato!) meglio = p;
  }
  return meglio;
}

/** Il salvataggio automatico di una partita non finita, se c'è: una partita nuova prende il suo posto al primo cambio di
 *  stanza, e «Nuova partita» prima lo dice e chiede (revisione 37, L12). Dalla revisione 44 quella partita resta da parte,
 *  e la domanda dice dove ritrovarla. Un file che non si legge non ha niente da perdere; una partita finita nemmeno. */
export function automaticoDaPerdere(posti: readonly Posto[] | null): Posto | null {
  const a = (posti ?? []).find((p) => p.posto === "automatico");
  if (!a || !a.presente || !a.leggibile) return null;
  if (a.riassunto?.esito && a.riassunto.esito !== "in_corso") return null;
  // una partita di pochissime mosse non la tiene da parte nemmeno chi scrive (daParte.ts): niente da chiedere
  if (a.riassunto && a.riassunto.turno < DA_TENERE) return null;
  return a;
}

/** «La stiva · atto I · turno 6»: dove si riprende, sotto «Continua». */
export function dettaglioDi(p: Posto): string {
  const r = p.riassunto;
  if (!r) return p.posto === "automatico" ? "l’ultima stanza" : nomeDelPosto(p.posto);
  const stanza = (r.nome_stanza ?? r.stanza ?? "").replace(/'/g, "’").replace(/^./, (x) => x.toUpperCase());
  return `${stanza} · atto ${romano(r.atto)} · turno ${r.turno}`;
}
