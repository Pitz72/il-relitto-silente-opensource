// ============================================================================
//  Il riparo (revisione 44, SIC-3 e PAG-3). Un errore mentre React disegna una
//  schermata toglieva tutta la pagina: a schermo intero restava il buio, senza
//  menu, senza «Esci», senza una parola; e se la causa era un file, a ogni avvio.
//  Qui si raccoglie, e si dice: il gioco si è inceppato, il rimedio, e come
//  uscirne. Sta due volte: dentro Relitto, intorno alle schermate (così il
//  salvataggio alla chiusura e l'ascolto della X restano vivi), e fuori da tutto
//  (main.tsx), per un errore di Relitto stesso.
//  «Inceppo» è la stessa schermata del motore che non parte o cade (revisione
//  25, M7): una frase, il rimedio, e il dettaglio tecnico ripiegato, da copiare
//  per chi deve correggere.
// ============================================================================
import { Component, useState, type ReactNode } from "react";
import { comando, dentroTauri } from "../lib/tauri";
import { salvaUscendo } from "../gioco/uscita";
import "./riparo.css";

export function Inceppo({ dettaglio, alMenu }: { dettaglio: string; alMenu?: () => void }) {
  const [copiato, setCopiato] = useState(false);
  return (
    <div className="inceppo" role="alert">
      <div className="inceppo-riquadro">
        <p className="inceppo-titolo">Il gioco si è inceppato.</p>
        <p>Non dipende da quello che hai fatto. Riavvialo: con «Continua» riprendi dall’ultimo salvataggio.</p>
        <div className="inceppo-scelte">
          <button type="button" autoFocus onClick={() => void salvaUscendo().then(() => location.reload())}>
            Riavvia il gioco
          </button>
          {alMenu && (
            <button type="button" onClick={alMenu}>
              Torna al menu
            </button>
          )}
          {dentroTauri() && (
            <button type="button" onClick={() => void salvaUscendo().then(() => comando("esci", { codice: 0 }))}>
              Esci
            </button>
          )}
        </div>
        <details>
          <summary>Il dettaglio tecnico</summary>
          <pre>{dettaglio}</pre>
          <button type="button" onClick={() => void navigator.clipboard?.writeText(dettaglio).then(() => setCopiato(true))}>
            {copiato ? "Copiato" : "Copia il dettaglio"}
          </button>
        </details>
      </div>
    </div>
  );
}

export default class Riparo extends Component<{ children: ReactNode; alMenu?: () => void }, { errore: string | null }> {
  state: { errore: string | null } = { errore: null };

  static getDerivedStateFromError(e: unknown) {
    return { errore: String(e instanceof Error ? (e.stack ?? e.message) : e) };
  }

  componentDidCatch(e: unknown) {
    console.error("[riparo] una schermata non si è disegnata:", e);
  }

  render() {
    if (this.state.errore === null) return this.props.children;
    const { alMenu } = this.props;
    return <Inceppo dettaglio={this.state.errore} alMenu={alMenu && (() => (this.setState({ errore: null }), alMenu()))} />;
  }
}
