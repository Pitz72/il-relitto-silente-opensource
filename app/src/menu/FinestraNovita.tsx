// ============================================================================
//  Le novità (nota dell'autore del 19 ottobre 2026; menu/novita.ts): dopo un
//  aggiornamento, al primo arrivo al menu, che cosa c'è di nuovo per chi gioca.
//  Poche righe semplici per versione, la più recente prima. Se le versioni sono
//  tante scorre solo il foglio, come nelle Opzioni (revisione 25, M2): «chiudi»
//  resta sempre in vista. Si chiude con «chiudi» o Esc.
// ============================================================================
import { Pannello } from "../gioco/pannelli/Pannelli";
import { useFoglio } from "../gioco/pannelli/foglio";
import { giorno } from "./registro";
import RigheNovita from "./RigheNovita";
import type { Novita } from "./novita";

const quando = (data: string) => giorno(`${data}T12:00:00`);

export default function FinestraNovita({ versioni, chiudi }: { versioni: readonly Novita[]; chiudi: () => void }) {
  const una = versioni.length === 1 ? versioni[0] : null;
  const foglio = useFoglio(versioni);
  return (
    <Pannello forma="membrana" titolo={una ? `Novità della versione ${una.versione}` : "Novità"} classe="novita" daSolo>
      {/* la data sta sotto il titolo, fuori dal foglio che scorre: dentro, il suo margine la portava oltre il bordo, tagliata a metà */}
      {una?.data && <p className="novita-data">{quando(una.data)}</p>}
      <div className={`novita-foglio${foglio.sotto ? " altro-sotto" : ""}`} ref={foglio.ref} onScroll={foglio.misura}>
        {una ? (
          <RigheNovita righe={una.righe} />
        ) : (
          versioni.map((v) => (
            <section key={v.versione} className="novita-versione" aria-label={`Versione ${v.versione}`}>
              <h3>
                {v.versione}
                {v.data && <span className="novita-data"> · {quando(v.data)}</span>}
              </h3>
              <RigheNovita righe={v.righe} />
            </section>
          ))
        )}
      </div>
      <div className="piede-novita">
        <button type="button" className="chiudi" onClick={chiudi}>
          chiudi <span className="tasto">Esc</span>
        </button>
        {foglio.sotto && (
          <button type="button" className="continua-opzioni" tabIndex={-1} aria-hidden="true" onClick={foglio.avanti}>
            continua ↓
          </button>
        )}
      </div>
    </Pannello>
  );
}
