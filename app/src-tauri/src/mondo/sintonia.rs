//! Il filo del Sintonizzatore (bibbia sonora, §5.3). Le echi sono testo (D18): il suono
//! racconta come il Sintonizzatore le trova. Un flusso solo resta in primo piano, con il
//! ritmo di una frase; «per non farne una lingua umana, il flusso passa per uno
//! spostamento di frequenza di +60–90 Hz: il ritmo e l’intonazione restano, le parole no».
//!
//! - **Lo spostatore** (`Spostatore`): uno spostamento di frequenza vero, a banda laterale
//!   unica. Due catene di passa-tutto (la trasformata di Hilbert di Olli Niemitalo, dodici
//!   poli) fanno il segnale analitico; il segnale analitico, girato da un oscillatore,
//!   sposta ogni componente di tanti hertz, tutte della stessa quantità. Una voce ha i suoi
//!   armonici a multipli della sua altezza: spostati di 80 Hz non lo sono più, e il suono
//!   diventa quello di un metallo che parla (i rapporti fra gli armonici si perdono, la
//!   distanza fra loro, e quindi l’altezza che si sente, resta).
//! - **I profili** (`Profilo`): chi parla. Ogni eco ha il suo filo (la tabella del §5.3):
//!   l’altezza, il ritmo, quanto intona, quanto trema, quanto è spostata.
//! - **Le echi** (`ECHI`): per ognuna, i suoi fili in fila, e il suo secondo strato («la
//!   frequenza scende sotto la soglia di prima»: lo stesso filo, più grave e più nudo, senza
//!   il coro intorno). Il Piccolo è un anello di quattro secondi che ricomincia uguale; la
//!   lastra incisa non è una voce.

use std::f32::consts::TAU;

/// Una sezione del Hilbert: un passa-tutto del secondo ordine, y[n] = c·(x[n] + y[n−2]) − x[n−2].
#[derive(Clone, Copy, Default)]
struct Sezione {
    c: f32,
    x1: f32,
    x2: f32,
    y1: f32,
    y2: f32,
}

impl Sezione {
    fn nuova(a: f32) -> Self {
        Sezione { c: a * a, ..Default::default() }
    }

    #[inline]
    fn passo(&mut self, x: f32) -> f32 {
        let y = self.c * (x + self.y2) - self.x2;
        self.x2 = self.x1;
        self.x1 = x;
        self.y2 = self.y1;
        self.y1 = y;
        y
    }
}

// I coefficienti di Niemitalo (dodici poli, ±0,7° di errore fra 0,002 e 0,998 della metà
// della frequenza di campionamento).
const CATENA_A: [f32; 4] = [0.692_387_8, 0.936_065_43, 0.988_229_5, 0.998_748_85];
const CATENA_B: [f32; 4] = [0.402_192_1, 0.856_171_1, 0.972_290_95, 0.995_288_5];

/// Lo spostamento di frequenza, a banda laterale unica (bibbia, §5.3).
pub struct Spostatore {
    a: [Sezione; 4],
    b: [Sezione; 4],
    /// il campione di prima della prima catena: è lei che va ritardata di uno
    a_prima: f32,
    fase: f32,
    passo_fase: f32,
}

impl Spostatore {
    pub fn nuovo(sr: f32) -> Self {
        Spostatore {
            a: CATENA_A.map(Sezione::nuova),
            b: CATENA_B.map(Sezione::nuova),
            a_prima: 0.0,
            fase: 0.0,
            passo_fase: TAU / sr,
        }
    }

    /// L’oscillatore riparte da zero: un anello che ricomincia deve ricominciare uguale.
    pub fn azzera_fase(&mut self) {
        self.fase = 0.0;
    }

    /// Un campione, spostato di `hz` (positivo: verso l’acuto). Con 0 Hz lascia stare.
    #[inline]
    pub fn elabora(&mut self, x: f32, hz: f32) -> f32 {
        let mut i = x;
        for s in self.a.iter_mut() {
            i = s.passo(i);
        }
        let mut q = x;
        for s in self.b.iter_mut() {
            q = s.passo(q);
        }
        // la prima catena, ritardata di un campione, è in quadratura con la seconda (provato:
        // l’altra banda laterale resta quasi cinquanta decibel sotto)
        let ritardata = self.a_prima;
        self.a_prima = i;
        self.fase += self.passo_fase * hz;
        if self.fase > TAU {
            self.fase -= TAU;
        } else if self.fase < -TAU {
            self.fase += TAU;
        }
        ritardata * self.fase.cos() + q * self.fase.sin()
    }
}

// -------------------------------------------------------------------------------------
//  Chi parla
// -------------------------------------------------------------------------------------

/// Una voce del Sintonizzatore: tutto quello che la distingue dalle altre.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Profilo {
    /// l’altezza di base, in Hz
    pub f0: f32,
    /// la misura del tratto vocale (le creature sono «alte e sottili»: formanti più basse)
    pub scala: f32,
    /// il ritmo, 1 = una frase di sillabe a passo normale
    pub ritmo: f32,
    /// quanto intona (1 come il brusio, 0 una voce piana)
    pub intonazione: f32,
    /// quanto trema (1 come il brusio, 0 una voce che non trema più, 2 una voce vecchia)
    pub tremito: f32,
    /// il soffio (0,05 una voce pulita, 0,14 una voce sottovoce)
    pub soffio: f32,
    /// lo spostamento di frequenza, in Hz (§5.3: +60–90)
    pub shift: f32,
    /// in dB rispetto al filo di base
    pub livello: f32,
}

/// Una voce a passo normale, con lo spostamento di mezzo: il punto da cui si parte.
pub const fn voce(f0: f32, ritmo: f32) -> Profilo {
    Profilo { f0, scala: 0.84, ritmo, intonazione: 1.0, tremito: 1.0, soffio: 0.06, shift: 72.0, livello: 0.0 }
}

/// Un filo di un’eco: dopo quanti secondi dall’inizio dell’eco, quanto dura, e chi parla.
#[derive(Clone, Copy, Debug)]
pub struct Filo {
    pub dopo: f32,
    pub durata: f32,
    pub voce: Profilo,
}

/// Come suona un’eco.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Forma {
    /// uno o più fili in fila
    Fili,
    /// il Piccolo: un anello di quattro secondi che ricomincia uguale
    Anello,
    /// la lastra incisa: «una punta contro la pietra», non una voce
    Graffio,
}

/// Un’eco del gioco (la tabella del §5.3).
#[derive(Debug)]
pub struct Eco {
    /// la cosa che si sintonizza, come la dice il ponte (`risuonata`, senza l’articolo)
    pub cosa: &'static str,
    /// dove si trova
    pub stanza: &'static str,
    pub forma: Forma,
    pub primo: &'static [Filo],
    /// il secondo strato; vuoto se l’eco non ce l’ha
    pub secondo: &'static [Filo],
}

const fn filo(dopo: f32, durata: f32, voce: Profilo) -> Filo {
    Filo { dopo, durata, voce }
}

pub const ECHI: [Eco; 11] = [
    // l’Ingegnere: urgente, «La risonanza è instabile!»; poi «più piano». Il secondo strato è
    // «quasi un canto sottovoce»
    Eco {
        cosa: "generatore",
        stanza: "laboratorio di risonanza",
        forma: Forma::Fili,
        primo: &[
            filo(0.0, 4.2, Profilo { intonazione: 1.3, shift: 82.0, ..voce(165.0, 1.5) }),
            filo(4.8, 2.4, Profilo { livello: -5.0, shift: 76.0, ..voce(150.0, 1.1) }),
        ],
        secondo: &[filo(0.0, 6.0, Profilo { intonazione: 1.7, tremito: 0.5, soffio: 0.12, livello: -4.0, shift: 55.0, ..voce(128.0, 0.5) })],
    },
    // le pareti del corridoio: molti fili uno dopo l’altro; il Capitano più lento
    Eco {
        cosa: "pareti del corridoio",
        stanza: "corridoio principale",
        forma: Forma::Fili,
        primo: &[
            filo(0.0, 3.4, Profilo { shift: 70.0, ..voce(120.0, 0.9) }),
            filo(3.9, 4.6, Profilo { shift: 62.0, ..voce(98.0, 0.62) }),
            filo(9.0, 3.2, Profilo { shift: 80.0, ..voce(150.0, 1.1) }),
            filo(12.7, 3.6, Profilo { shift: 68.0, ..voce(108.0, 0.85) }),
        ],
        secondo: &[],
    },
    // le gole: due fili, uno urgente e uno basso che «risponde a chi non la ascolta»
    Eco {
        cosa: "gole",
        stanza: "vestibolo delle gole",
        forma: Forma::Fili,
        primo: &[
            filo(0.0, 2.6, Profilo { intonazione: 1.3, shift: 86.0, ..voce(178.0, 1.7) }),
            filo(4.0, 3.6, Profilo { tremito: 0.6, livello: -2.0, shift: 60.0, ..voce(98.0, 0.7) }),
        ],
        secondo: &[],
    },
    // lo Xeno-botanico: una voce media, stanca; il secondo strato «con un filo di voce più fermo»
    Eco {
        cosa: "piante",
        stanza: "serra morente",
        forma: Forma::Fili,
        primo: &[filo(0.0, 5.0, Profilo { intonazione: 0.7, tremito: 1.4, soffio: 0.09, ..voce(125.0, 0.72) })],
        secondo: &[filo(0.0, 5.0, Profilo { intonazione: 0.5, tremito: 0.2, livello: -2.0, shift: 55.0, ..voce(112.0, 0.82) })],
    },
    // l’Ufficiale medico: una voce piana, quasi senza intonazione
    Eco {
        cosa: "capsule",
        stanza: "arca biologica",
        forma: Forma::Fili,
        primo: &[filo(0.0, 5.0, Profilo { intonazione: 0.15, tremito: 0.4, ..voce(132.0, 0.9) })],
        secondo: &[],
    },
    // il Navarca: vecchia, lenta; il secondo strato parla «a se stesso», più vicino
    Eco {
        cosa: "alcove",
        stanza: "alloggio dell'equipaggio",
        forma: Forma::Fili,
        primo: &[filo(0.0, 5.5, Profilo { scala: 0.9, intonazione: 0.8, tremito: 2.0, shift: 65.0, ..voce(88.0, 0.55) })],
        secondo: &[filo(0.0, 5.5, Profilo { scala: 0.9, intonazione: 0.4, soffio: 0.14, livello: 3.0, shift: 40.0, ..voce(82.0, 0.5) })],
    },
    // il Piccolo: «giovane, acuta», «gira su se stessa»: un anello di quattro secondi
    Eco {
        cosa: "culla",
        stanza: "nido",
        forma: Forma::Anello,
        primo: &[filo(0.0, 4.0, Profilo { scala: 0.97, intonazione: 1.4, shift: 90.0, soffio: 0.08, ..voce(255.0, 1.25) })],
        secondo: &[],
    },
    // lo Scriba: una voce piana, una pausa lunga alla fine
    Eco {
        cosa: "globo olografico",
        stanza: "scriptorium",
        forma: Forma::Fili,
        primo: &[filo(0.0, 4.2, Profilo { intonazione: 0.2, ..voce(135.0, 0.85) })],
        secondo: &[],
    },
    // l’Ufficiale di navigazione: precisa, regolare
    Eco {
        cosa: "struttura centrale",
        stanza: "ponte di comando",
        forma: Forma::Fili,
        primo: &[filo(0.0, 4.0, Profilo { intonazione: 0.3, tremito: 0.3, ..voce(146.0, 1.0) })],
        secondo: &[],
    },
    // il Custode: grave; il secondo strato «non trema più»
    Eco {
        cosa: "bassorilievo",
        stanza: "santuario del silenzio",
        forma: Forma::Fili,
        primo: &[filo(0.0, 5.0, Profilo { tremito: 1.6, shift: 62.0, ..voce(80.0, 0.6) })],
        secondo: &[filo(0.0, 5.5, Profilo { intonazione: 0.6, tremito: 0.0, livello: -1.0, shift: 50.0, ..voce(76.0, 0.62) })],
    },
    // la lastra incisa: non una voce, «una punta contro la pietra, ostinata»
    Eco { cosa: "lastra incisa", stanza: "scriptorium", forma: Forma::Graffio, primo: &[], secondo: &[] },
];

/// L’eco di una cosa sintonizzata.
pub fn eco_della_cosa(cosa: &str) -> Option<&'static Eco> {
    ECHI.iter().find(|e| e.cosa == cosa && e.forma != Forma::Graffio)
}

/// Le echi di una stanza.
pub fn echi_della_stanza(stanza: &str) -> impl Iterator<Item = &'static Eco> {
    let stanza = stanza.to_string();
    ECHI.iter().filter(move |e| e.stanza == stanza)
}

/// Quanto dura un’eco, dal primo all’ultimo filo.
pub fn durata_dei_fili(fili: &[Filo]) -> f32 {
    fili.iter().map(|f| f.dopo + f.durata).fold(0.0, f32::max)
}

/// L’anello del Piccolo: quanto dura il giro (§5.3: «un anello di quattro secondi che
/// ricomincia uguale»).
pub const GIRO_DELL_ANELLO: f32 = 4.0;

#[cfg(test)]
mod prove {
    use super::*;

    const SR: f32 = 48000.0;

    /// La potenza di una frequenza in un segnale (Goertzel), normalizzata sul numero di campioni.
    fn goertzel(x: &[f32], hz: f32) -> f32 {
        let w = TAU * hz / SR;
        let c = 2.0 * w.cos();
        let (mut s1, mut s2) = (0.0f32, 0.0f32);
        for &v in x {
            let s = v + c * s1 - s2;
            s2 = s1;
            s1 = s;
        }
        let p = s1 * s1 + s2 * s2 - c * s1 * s2;
        p / (x.len() as f32 * x.len() as f32)
    }

    fn seno(hz: f32, secondi: f32) -> Vec<f32> {
        (0..(secondi * SR) as usize).map(|n| (TAU * hz * n as f32 / SR).sin()).collect()
    }

    #[test]
    fn lo_spostatore_sposta_ogni_componente_della_stessa_quantita() {
        for (hz, shift) in [(1000.0, 80.0), (500.0, 60.0), (2500.0, 90.0), (300.0, 75.0)] {
            let mut s = Spostatore::nuovo(SR);
            let y: Vec<f32> = seno(hz, 1.5).into_iter().map(|x| s.elabora(x, shift)).collect();
            let y = &y[(SR * 0.3) as usize..];
            let spostata = goertzel(y, hz + shift);
            for altrove in [hz, hz - shift, hz + 2.0 * shift] {
                assert!(spostata > 300.0 * goertzel(y, altrove), "{hz} Hz + {shift}: la riga sta anche a {altrove} Hz");
            }
        }
    }

    #[test]
    fn lo_spostatore_non_cambia_il_volume_e_con_zero_lascia_stare() {
        let mut s = Spostatore::nuovo(SR);
        let x = seno(800.0, 1.0);
        let y: Vec<f32> = x.iter().map(|v| s.elabora(*v, 80.0)).collect();
        let rms = |v: &[f32]| (v.iter().map(|a| a * a).sum::<f32>() / v.len() as f32).sqrt();
        let (a, b) = (rms(&x[4800..]), rms(&y[4800..]));
        assert!((b / a - 1.0).abs() < 0.05, "il volume cambia: {a} → {b}");
        // con 0 Hz il suono non si sposta
        let mut s = Spostatore::nuovo(SR);
        let z: Vec<f32> = x.iter().map(|v| s.elabora(*v, 0.0)).collect();
        let z = &z[4800..];
        assert!(goertzel(z, 800.0) > 300.0 * goertzel(z, 880.0));
    }

    #[test]
    fn una_voce_spostata_perde_gli_armonici_e_tiene_la_distanza() {
        // una voce che tiene un’altezza ha gli armonici a multipli di f0; spostata di 80 Hz
        // li ha a k·f0 + 80: la distanza fra loro resta f0, ma il terzo non è più il triplo
        let mut v = super::super::voce::Voce::nuova(SR, 5, 120.0, 0.84, 1.0, 0.0);
        v.carattere(0.0, 0.0, 0.0);
        v.tieni(120.0, 10.0);
        let mut s = Spostatore::nuovo(SR);
        let mut y = Vec::new();
        for _ in 0..(SR * 3.0) as usize {
            y.push(s.elabora(v.campione(), 80.0));
        }
        let y = &y[(SR * 1.0) as usize..];
        let banda = |hz: f32| (-8..=8).map(|k| goertzel(y, hz + k as f32 * 0.4)).sum::<f32>();
        // il secondo armonico (240 Hz) è finito a 320, il terzo (360) a 440
        assert!(banda(320.0) > 4.0 * banda(240.0), "il secondo armonico non si è spostato");
        assert!(banda(440.0) > 4.0 * banda(360.0), "il terzo armonico non si è spostato");
    }

    #[test]
    fn le_tabelle_sono_coerenti() {
        for e in ECHI.iter() {
            assert!(!e.cosa.is_empty() && !e.stanza.is_empty());
            if e.forma == Forma::Fili || e.forma == Forma::Anello {
                assert!(!e.primo.is_empty(), "{}: nessun filo", e.cosa);
            }
            for fili in [e.primo, e.secondo] {
                let mut fine = -1.0;
                for f in fili {
                    assert!(f.dopo >= fine, "{}: i fili non sono in ordine", e.cosa);
                    assert!(f.durata > 0.5 && f.durata < 8.0);
                    fine = f.dopo + f.durata;
                    let p = f.voce;
                    // §5.3: lo spostamento sta fra +40 e +90 Hz (40 per il Navarca «più vicino»)
                    assert!((40.0..=90.0).contains(&p.shift), "{}: spostamento {}", e.cosa, p.shift);
                    assert!((70.0..=300.0).contains(&p.f0) && (0.4..=2.0).contains(&p.ritmo));
                }
            }
        }
        // §5.3: «giovane, acuta» è la più acuta; il Custode e il Navarca le più gravi
        let f0 = |c: &str| eco_della_cosa(c).unwrap().primo[0].voce.f0;
        assert!(f0("culla") > 200.0 && f0("culla") > f0("gole") && f0("bassorilievo") < 90.0 && f0("alcove") < 95.0);
        // «il Capitano più lento»
        assert!(ECHI[1].primo[1].voce.ritmo < ECHI[1].primo[0].voce.ritmo);
        // «una voce piana, quasi senza intonazione»; «non trema più»
        assert!(f0("capsule") > 0.0 && eco_della_cosa("capsule").unwrap().primo[0].voce.intonazione < 0.2);
        assert_eq!(eco_della_cosa("bassorilievo").unwrap().secondo[0].voce.tremito, 0.0);
        // la lastra non è una voce, e non si trova per cosa fra le voci
        assert!(eco_della_cosa("lastra incisa").is_none());
        assert_eq!(echi_della_stanza("scriptorium").count(), 2);
    }

    #[test]
    fn le_echi_sono_quelle_del_gioco() {
        // ogni eco della tabella è nel gioco, con la sua stanza; e il gioco non ne ha altre
        let radice = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../relitto-silente");
        let leggi = |f: &str| std::fs::read_to_string(radice.join(f)).unwrap_or_default();
        let fav = format!("{}{}", leggi("echi.fav"), leggi("ingresso.fav"));
        let mut cose = std::collections::BTreeSet::new();
        for riga in fav.lines() {
            if let Some(resto) = riga.strip_prefix("Invece di sintonizza ") {
                let nome = resto.split(" se ").next().unwrap_or("").split(':').next().unwrap_or("");
                // «Invece di sintonizza se il giocatore non ha il sintonizzatore»: nessuna cosa
                if resto.starts_with("se ") {
                    continue;
                }
                // le cose che rispondono senza dare una voce (il risuonatore, il Navarca, la scatola nera…) non sono echi: non
                // contano fra quelle ascoltate (revisione 44, blocco 4)
                if !riga.contains("aumenta gli echi") && !riga.contains("aumenta le risonanze") {
                    continue;
                }
                let nome = nome.trim_start_matches("il ").trim_start_matches("la ").trim_start_matches("le ").trim_start_matches("lo ");
                if !nome.is_empty() {
                    cose.insert(nome.to_string());
                }
            }
        }
        for e in ECHI.iter() {
            assert!(cose.contains(e.cosa), "«{}» non è fra le cose da sintonizzare del gioco ({cose:?})", e.cosa);
        }
        for c in &cose {
            assert!(ECHI.iter().any(|e| e.cosa == c), "«{c}» è nel gioco e non ha il suo suono");
        }
    }

    // ---- attraverso il mondo vero

    use super::super::{Azione, Comando, Mondo};

    fn turno(json: &str) -> Comando {
        Comando::Turno(serde_json::from_str(json).unwrap())
    }

    /// Gli stati di una partita nella stanza di un’eco, con la tuta addosso.
    fn stati(stanza: &str, risonate: &str, resto: &str) -> String {
        format!(
            r#"{{"stanza": "{stanza}", "atto": 3, "tuta": true, "aria": 80, "contatto": "avvenuto", "porta_interna": "aperta", "risonate": [{risonate}] {resto}, "esito": "in_corso"}}"#
        )
    }

    /// Un mondo già in partita, nella stanza di un’eco.
    fn mondo_in(stanza: &str, risonate: &str) -> (Mondo, std::sync::mpsc::Sender<Comando>) {
        let (mut m, tx, _) = Mondo::nuovo(SR, 41);
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "inizio"}}]}}"#, stati(stanza, risonate, "")))).unwrap();
        suona(&mut m, 6.0);
        (m, tx)
    }

    fn suona(m: &mut Mondo, secondi: f32) -> Vec<f32> {
        let mut buf = vec![kira::Frame::ZERO; 256];
        let mut out = Vec::new();
        for _ in 0..(secondi * SR / 256.0) as usize {
            m.rendi(&mut buf, 1.0 / SR as f64);
            for f in &buf {
                assert!(f.left.is_finite() && f.right.is_finite());
                out.push((f.left + f.right) * 0.5);
            }
        }
        out
    }

    fn rms_db(x: &[f32]) -> f32 {
        let e: f64 = x.iter().map(|v| (*v as f64) * (*v as f64)).sum::<f64>() / x.len().max(1) as f64;
        10.0 * (e + 1e-20).log10() as f32
    }

    /// Quanto cambia il mondo con un evento: la differenza fra due mondi uguali, uno con l’evento.
    fn differenza(stanza: &str, risonate: &str, evento: &str, secondi: f32) -> Vec<f32> {
        let con_evento = |ev: &str| turno(&format!(r#"{{"stati": {}, "eventi": [{ev}]}}"#, stati(stanza, risonate, "")));
        let (mut con, tx_con) = mondo_in(stanza, risonate);
        let (mut senza, tx_senza) = mondo_in(stanza, risonate);
        tx_con.send(con_evento(evento)).unwrap();
        tx_senza.send(con_evento("")).unwrap();
        let (a, b) = (suona(&mut con, secondi), suona(&mut senza, secondi));
        a.iter().zip(&b).map(|(x, y)| x - y).collect()
    }

    #[test]
    fn un_eco_trovata_ha_il_suo_filo_dopo_la_ricerca() {
        let d = differenza("laboratorio di risonanza", "", r#"{"evento": "eco", "valore": 1}, {"evento": "risuonata", "cosa": "generatore"}"#, 14.0);
        // il filo dell’Ingegnere dell’Ingegnere, e il brusio che scende
        assert!(rms_db(&d[(SR * 2.0) as usize..(SR * 6.0) as usize]) > -55.0, "l’eco non ha il suo filo");
        // il filo c’è mentre parla, e finisce (le differenze oltre non contano: due mondi che
        // hanno consumato il caso in modo diverso non restano uguali)
        let (mut m, tx) = mondo_in("laboratorio di risonanza", "");
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "risuonata", "cosa": "generatore"}}]}}"#, stati("laboratorio di risonanza", "", "")))).unwrap();
        suona(&mut m, 3.0);
        assert!(m.filo_g.v > 0.05, "il filo non parla ({})", m.filo_g.v);
        suona(&mut m, 11.0);
        assert!(m.filo_g.v < 1e-3, "il filo non finisce ({})", m.filo_g.v);
    }

    #[test]
    fn il_filo_e_spostato_di_frequenza_dentro_il_mondo() {
        let (mut m, tx) = mondo_in("laboratorio di risonanza", "");
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "risuonata", "cosa": "generatore"}}]}}"#, stati("laboratorio di risonanza", "", "")))).unwrap();
        suona(&mut m, 3.0);
        let atteso = eco_della_cosa("generatore").unwrap().primo[0].voce.shift;
        assert!((m.filo_shift.v - atteso).abs() < 2.0, "lo spostamento è {} e doveva essere {atteso}", m.filo_shift.v);
    }

    #[test]
    fn il_secondo_strato_c_e_solo_se_la_cosa_ha_gia_risuonato() {
        let ev = r#"{"evento": "attrezzo", "attrezzo": "sintonizzatore", "cosa": "x"}, {"evento": "risonanza", "valore": 2}"#;
        // il Custode ha già parlato: la risonanza è il suo secondo strato
        let con = differenza("santuario del silenzio", r#""bassorilievo""#, ev, 14.0);
        assert!(rms_db(&con[(SR * 2.0) as usize..(SR * 7.0) as usize]) > -55.0, "il secondo strato non suona");
        // senza la prima volta, una risonanza qualunque (la scatola nera nella serra) non fa parlare l’eco
        let risonanza = r#"{"evento": "risonanza", "valore": 2}"#;
        let senza = differenza("serra morente", "", risonanza, 10.0);
        assert!(rms_db(&senza) < -80.0, "una risonanza che non è un’eco fa parlare la serra ({:.1} dB)", rms_db(&senza));
        // e nemmeno dopo la prima volta, se non è il Sintonizzatore a lavorare (la scatola nera, il Piccolo)
        let senza = differenza("serra morente", r#""piante""#, risonanza, 10.0);
        assert!(rms_db(&senza) < -80.0, "la scatola nera fa parlare il secondo strato della serra ({:.1} dB)", rms_db(&senza));
    }

    #[test]
    fn la_lastra_incisa_graffia_e_si_ferma() {
        let d = differenza("scriptorium", "", r#"{"evento": "attrezzo", "attrezzo": "sintonizzatore", "cosa": "lastra incisa"}, {"evento": "risonanza", "valore": 3}"#, 9.0);
        // il graffio c’è, la punta si ferma, e riprende
        let graffio = &d[(SR * 1.5) as usize..(SR * 2.1) as usize];
        let pausa = &d[(SR * 2.4) as usize..(SR * 2.8) as usize];
        assert!(rms_db(graffio) > -65.0, "il graffio non c’è ({:.1} dB)", rms_db(graffio));
        assert!(rms_db(pausa) < rms_db(graffio) - 15.0, "la punta non si ferma: {:.1} contro {:.1}", rms_db(pausa), rms_db(graffio));
    }

    #[test]
    fn l_anello_del_piccolo_gira_cinque_volte_e_si_ferma() {
        let (mut m, tx) = mondo_in("nido", "");
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "risuonata", "cosa": "culla"}}]}}"#, stati("nido", "", "")))).unwrap();
        suona(&mut m, 0.05);
        assert!(m.anello.is_some(), "l’anello non parte");
        // si conta quante volte il giro ricomincia
        let mut giri = 0;
        let mut prima = f32::MAX;
        for _ in 0..(32.0 * SR / 128.0) as usize {
            let mut buf = vec![kira::Frame::ZERO; 128];
            m.rendi(&mut buf, 1.0 / SR as f64);
            if let Some(a) = m.anello {
                if a.prossimo > prima + 1.0 {
                    giri += 1;
                }
                prima = a.prossimo;
            }
        }
        assert_eq!(giri, 5, "i giri dell’anello");
        assert!(m.anello.is_none(), "l’anello non si ferma");
    }

    #[test]
    fn il_giro_della_voce_e_identico() {
        // due voci con lo stesso seme dicono la stessa cosa: l’anello «ricomincia uguale»
        let v = eco_della_cosa("culla").unwrap().primo[0].voce;
        let giro = |seme: u64| {
            let mut x = super::super::voce::Voce::nuova(SR, seme, v.f0, v.scala, v.ritmo, v.soffio);
            x.carattere(v.intonazione, v.tremito, v.soffio);
            let mut s = Spostatore::nuovo(SR);
            (0..(GIRO_DELL_ANELLO * SR) as usize).map(|_| s.elabora(x.campione(), v.shift)).collect::<Vec<f32>>()
        };
        let (a, b) = (giro(0x91C0), giro(0x91C0));
        assert!(a.iter().zip(&b).all(|(x, y)| x == y), "lo stesso seme non dà la stessa voce");
        assert!(a.iter().zip(&giro(0x91C1)).any(|(x, y)| x != y));
        assert!(rms_db(&a) > -60.0);
    }

    #[test]
    fn durante_il_dialogo_con_l_eco_l_anello_non_si_ferma() {
        let (mut m, tx) = mondo_in("nido", "");
        let dialogo = r#", "dialogo": "eco", "nodo": "domanda""#;
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "dialogo", "con": "eco", "nodo": "domanda"}}, {{"evento": "voci", "battute": ["NV-08-piccolo"]}}]}}"#, stati("nido", "", dialogo)))).unwrap();
        suona(&mut m, 40.0);
        assert!(m.anello.is_some_and(|a| a.in_dialogo), "l’anello si è fermato durante il dialogo");
        // «Lascia stare»: l’anello smette
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "dialogo_fine", "con": "eco"}}]}}"#, stati("nido", "", "")))).unwrap();
        suona(&mut m, 1.0);
        assert!(m.anello.is_none(), "l’anello non smette quando il dialogo finisce");
    }

    // ---- le voci della nave, registrate (documento 35)

    use super::super::musica_file::{Biblioteca, Pcm, Pezzo};
    use super::super::voci_nave::PAUSA_FRA_VOCI;

    /// Una biblioteca con battute finte: un tono lungo quanto la battuta vera (all’incirca).
    fn biblioteca(battute: &[(Pezzo, f32)]) -> Biblioteca {
        let mut b = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
        for &(p, s) in battute {
            b.inserisci(p, Pcm::da_frame_con(SR, (0..(s * SR) as usize).map(|n| {
                let v = 0.3 * (n as f32 * 0.05).sin();
                (v, v)
            }), true));
        }
        b
    }

    /// Fa suonare il mondo e dice quando parlava una voce della nave: (inizio, fine) in secondi.
    fn tratti_delle_voci(m: &mut Mondo, secondi: f32) -> Vec<(f32, f32)> {
        let mut out = Vec::new();
        let mut da: Option<f32> = None;
        let blocco = 128usize;
        let passi = (secondi * SR / blocco as f32) as usize;
        for i in 0..passi {
            let mut buf = vec![kira::Frame::ZERO; blocco];
            m.rendi(&mut buf, 1.0 / SR as f64);
            let t = i as f32 * blocco as f32 / SR;
            match (m.voci_nave.parla(), da) {
                (true, None) => da = Some(t),
                (false, Some(a)) => {
                    out.push((a, t));
                    da = None;
                }
                _ => {}
            }
        }
        if let Some(a) = da {
            out.push((a, secondi));
        }
        out
    }

    #[test]
    fn le_voci_del_corridoio_prendono_il_posto_del_filo_e_hanno_la_loro_pausa() {
        let (mut m, tx) = mondo_in("corridoio principale", "");
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv01, 3.0), (Pezzo::Nv02, 2.0), (Pezzo::Nv03, 2.5), (Pezzo::Nv04p1, 1.2), (Pezzo::Nv04p2, 0.8)]));
        let base = m.brusio_base;
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "risuonata", "cosa": "pareti del corridoio"}}, {{"evento": "voci", "battute": ["NV-01-senza-ruolo", "NV-02-capitano", "NV-03-carico", "NV-04-bordo-1", "NV-04-bordo-2"]}}]}}"#,
            stati("corridoio principale", "", "")
        )))
        .unwrap();
        suona(&mut m, 0.05);
        let fili = m.automazioni.iter().filter(|a| matches!(a.azione, Azione::Voce(_))).count();
        assert_eq!(fili, 0, "con le voci registrate il filo non parla");
        let t = tratti_delle_voci(&mut m, 18.0);
        assert_eq!(t.len(), 4, "quattro voci, in fila: {t:?}");
        assert!((t[0].0 - 1.6).abs() < 0.1, "la prima entra dove entrava il filo: {t:?}");
        for k in 1..4 {
            let pausa = t[k].0 - t[k - 1].1;
            assert!((pausa - PAUSA_FRA_VOCI).abs() < 0.06, "fra la voce {k} e la precedente {pausa:.2} s di pausa");
        }
        // il tecnico di bordo è in due parti, per fare posto a William: senza la sua presa sono una di seguito all’altra
        assert!((t[3].1 - t[3].0 - 2.0).abs() < 0.1, "fra le due parti c’è una pausa: {t:?}");
        assert!(m.filo_g.v < 1e-4, "il filo non deve parlare");
        // finite le voci, il brusio torna su
        suona(&mut m, 4.0);
        if base > 0.0 {
            assert!((m.brusio.guadagno.meta() - base).abs() < 1e-6, "il brusio non torna dopo le voci");
        }
    }

    #[test]
    fn senza_i_file_l_eco_ha_ancora_il_suo_filo() {
        let (mut m, tx) = mondo_in("corridoio principale", "");
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "risuonata", "cosa": "pareti del corridoio"}}, {{"evento": "voci", "battute": ["NV-01-senza-ruolo", "NV-02-capitano", "NV-03-carico", "NV-04-bordo-1", "NV-04-bordo-2"]}}]}}"#,
            stati("corridoio principale", "", "")
        )))
        .unwrap();
        suona(&mut m, 0.05);
        let fili = m.automazioni.iter().filter(|a| matches!(a.azione, Azione::Voce(_))).count();
        assert_eq!(fili, 4, "senza i file restano i quattro fili");
    }

    /// Il dialogo con il Piccolo, a un nodo, con le battute che il ponte manda.
    fn nodo_del_piccolo(tx: &std::sync::mpsc::Sender<Comando>, nodo: &str, evento: &str, battute: &str) {
        let dialogo = format!(r#", "dialogo": "eco", "nodo": "{nodo}""#);
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "{evento}", "con": "eco", "nodo": "{nodo}"}}, {{"evento": "voci", "battute": [{battute}]}}]}}"#,
            stati("nido", "", &dialogo)
        )))
        .unwrap();
    }

    #[test]
    fn se_resto_in_silenzio_il_giro_finisce_e_dopo_la_pausa_parla_il_navarca() {
        let (mut m, tx) = mondo_in("nido", "");
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv08, 3.26), (Pezzo::Nv08b, 1.4), (Pezzo::Nv07c, 2.62)]));
        nodo_del_piccolo(&tx, "domanda", "dialogo", r#""NV-08-piccolo""#);
        let giri = tratti_delle_voci(&mut m, 9.5);
        assert!(giri.len() >= 2, "la domanda gira: {giri:?}");
        assert!(m.anello.is_some_and(|a| a.registrato), "l’anello è la voce registrata");
        nodo_del_piccolo(&tx, "taciuto", "nodo", r#""NV-07c-navarca-dormi""#);
        let t = tratti_delle_voci(&mut m, 12.0);
        let ultimo = *t.last().expect("nessuna voce dopo il silenzio");
        assert!((ultimo.1 - ultimo.0 - 2.62).abs() < 0.1, "l’ultima voce deve essere il «Dormi»: {t:?}");
        let giro = t[t.len() - 2];
        assert!((giro.1 - giro.0 - 3.26).abs() < 0.1 || giro.0 < 0.05, "prima del «Dormi» un giro intero: {t:?}");
        let pausa = ultimo.0 - giro.1;
        assert!((pausa - PAUSA_FRA_VOCI).abs() < 0.06, "il «Dormi» entra {pausa:.2} s dopo la fine del giro");
        assert!(m.anello.is_none(), "dopo il silenzio la domanda non gira più");
    }

    #[test]
    fn se_gli_dico_che_siamo_arrivati_la_domanda_gira_a_meta_e_non_ricomincia() {
        let (mut m, tx) = mondo_in("nido", "");
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv08, 3.26), (Pezzo::Nv08b, 1.4), (Pezzo::Nv07c, 2.62)]));
        nodo_del_piccolo(&tx, "domanda", "dialogo", r#""NV-08-piccolo""#);
        tratti_delle_voci(&mut m, 6.0);
        nodo_del_piccolo(&tx, "arrivati", "nodo", r#""NV-08b-piccolo-mezza""#);
        let t = tratti_delle_voci(&mut m, 12.0);
        let ultimo = *t.last().expect("nessuna voce");
        assert!((ultimo.1 - ultimo.0 - 1.4).abs() < 0.1, "l’ultimo giro è a metà: {t:?}");
        assert!(m.anello.is_none());
    }

    #[test]
    fn le_risposte_al_piccolo_si_sentono_anche_mentre_la_domanda_gira() {
        // una risposta sotto il mouse non parla mai sopra gli altri, ma la domanda del Piccolo gira finché non le si
        // risponde: se contasse, le risposte di William non si sentirebbero mai
        let (mut m, tx) = mondo_in("nido", "");
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv08, 3.26), (Pezzo::Nv08b, 1.4), (Pezzo::Nv07c, 2.62)]));
        let risposta = Pezzo::della_presa("EQ-021").unwrap();
        m.racconto.con_biblioteca(biblioteca(&[(risposta, 1.0)]));
        nodo_del_piccolo(&tx, "domanda", "dialogo", r#""NV-08-piccolo""#);
        for _ in 0..4000 {
            if m.voci_nave.parla() {
                break;
            }
            suona(&mut m, 128.0 / SR);
        }
        suona(&mut m, 0.3);
        assert!(m.voci_nave.parla() && !m.voci_nave.fila_in_corso(), "la domanda deve girare (la prova che lo scenario è quello vero)");
        tx.send(Comando::Racconto(super::super::AzioneRacconto::Anteprima("EQ-021".into()))).unwrap();
        suona(&mut m, 0.3);
        assert!(m.racconto.dice(), "la risposta non si sente mentre la domanda gira");
    }

    #[test]
    fn yusuf_parla_dalla_radio_dopo_lo_schiocco_e_se_ne_va_con_la_linea() {
        let (mut m, tx) = mondo_in("plancia", "");
        m.voci_radio.con_biblioteca(biblioteca(&[(Pezzo::Yu06, 3.0), (Pezzo::Yu04b, 4.0)]));
        let dialogo = |n: &str| format!(r#", "dialogo": "yusuf", "nodo": "{n}""#);
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "dialogo", "con": "yusuf", "nodo": "apertura"}}, {{"evento": "voci", "battute": ["YU-06-voce"]}}]}}"#,
            stati("plancia", "", &dialogo("apertura"))
        )))
        .unwrap();
        // quando comincia a parlare, e mai nella cuffia
        let mut inizio = None;
        for i in 0..(2.0 * SR / 128.0) as usize {
            let mut buf = vec![kira::Frame::ZERO; 128];
            m.rendi(&mut buf, 1.0 / SR as f64);
            assert!(!m.voci_nave.parla(), "Yusuf non è un’eco");
            if inizio.is_none() && m.voci_radio.parla() {
                inizio = Some(i as f32 * 128.0 / SR);
            }
        }
        let inizio = inizio.expect("Yusuf non parla");
        assert!((inizio - 0.5).abs() < 0.05, "Yusuf parla {inizio:.2} s dopo lo schiocco");
        // un nodo nuovo: la battuta nuova al posto di quella di prima, mezzo secondo dopo
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "nodo", "con": "yusuf", "nodo": "cosa"}}, {{"evento": "voci", "battute": ["YU-04b-cosa"]}}]}}"#,
            stati("plancia", "", &dialogo("cosa"))
        )))
        .unwrap();
        suona(&mut m, 1.0);
        assert!(m.voci_radio.parla(), "la battuta nuova non parla");
        // la linea si chiude: la voce se ne va con lei
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "dialogo_fine", "con": "yusuf"}}]}}"#, stati("plancia", "", "")))).unwrap();
        suona(&mut m, 0.5);
        assert!(!m.voci_radio.parla(), "Yusuf parla ancora dopo lo schiocco");
    }

    /// Yusuf e William in un turno: (i tratti della radio, i tratti di William), in secondi.
    fn radio_e_william(m: &mut Mondo, secondi: f32) -> (Vec<(f32, f32)>, Vec<(f32, f32)>) {
        let (mut radio, mut william) = (Vec::new(), Vec::new());
        let (mut da_r, mut da_w): (Option<f32>, Option<f32>) = (None, None);
        let blocco = 128usize;
        for i in 0..(secondi * SR / blocco as f32) as usize {
            let mut buf = vec![kira::Frame::ZERO; blocco];
            m.rendi(&mut buf, 1.0 / SR as f64);
            let t = i as f32 * blocco as f32 / SR;
            for (parla, da, out) in [(m.voci_radio.parla(), &mut da_r, &mut radio), (m.racconto.occupato(), &mut da_w, &mut william)] {
                match (parla, *da) {
                    (true, None) => *da = Some(t),
                    (false, Some(a)) => {
                        out.push((a, t));
                        *da = None;
                    }
                    _ => {}
                }
            }
        }
        (radio, william)
    }

    #[test]
    fn william_racconta_fra_le_frasi_di_yusuf() {
        // «Magazzino Quattro.» Una pausa, il tempo di leggere chi chiama. «William. Se è per il credito…»
        // (documento 41, §5): la prima frase di Yusuf, il racconto di William, la seconda frase
        let (mut m, tx) = mondo_in("plancia", "");
        m.voci_radio.con_biblioteca(biblioteca(&[(Pezzo::Yu01a, 1.0), (Pezzo::Yu01b, 2.0)]));
        let sm037 = Pezzo::della_presa("SM-037").unwrap();
        let mut b = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
        b.inserisci(sm037, Pcm::da_frame(SR, (0..(1.5 * SR) as usize).map(|n| {
            let v = 0.3 * (n as f32 * 0.05).sin();
            (v, v)
        })));
        m.racconto.con_biblioteca(b);
        let turno_yusuf = |m: &mut Mondo, tx: &std::sync::mpsc::Sender<Comando>| {
            tx.send(turno(&format!(
                r#"{{"stati": {}, "eventi": [{{"evento": "dialogo", "con": "yusuf", "nodo": "apertura"}}, {{"evento": "racconto", "prese": [], "poi": ["SM-037"], "dopo_voci": [1]}}, {{"evento": "voci", "battute": ["YU-01a-apertura", "YU-01b-apertura"]}}]}}"#,
                stati("plancia", "", r#", "dialogo": "yusuf", "nodo": "apertura""#)
            )))
            .unwrap();
            radio_e_william(m, 8.0)
        };
        let (radio, william) = turno_yusuf(&mut m, &tx);
        assert_eq!(radio.len(), 2, "Yusuf: {radio:?}");
        assert_eq!(william.len(), 1, "William: {william:?}");
        let (a, w, b) = (radio[0], william[0], radio[1]);
        assert!((w.0 - a.1 - super::super::racconto::PAUSA).abs() < 0.05, "William entra {:.2} s dopo la prima frase", w.0 - a.1);
        assert!((b.0 - w.1 - super::super::racconto::PAUSA).abs() < 0.05, "la seconda frase entra {:.2} s dopo William", b.0 - w.1);
        // senza la voce di William le due frasi stanno attaccate, con il silenzio che hanno nei file
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "dialogo_fine", "con": "yusuf"}}]}}"#, stati("plancia", "", "")))).unwrap();
        suona(&mut m, 1.0);
        m.racconto.accesa = false;
        let (radio, william) = turno_yusuf(&mut m, &tx);
        assert!(william.is_empty(), "{william:?}");
        // le frasi finte non hanno silenzio ai capi: la seconda attacca dove finisce la prima
        assert_eq!(radio.len(), 1, "Yusuf: {radio:?}");
        assert!((radio[0].1 - radio[0].0 - 3.0).abs() < 0.05, "le due frasi durano {:.2} s", radio[0].1 - radio[0].0);
    }

    /// Il colloquio con l’Anziano (documento 41, §5): chi parla e quando, in ordine: («W» William, «A» l’Anziano, «S» la
    /// voce di servizio, inizio, fine). Se due parlano insieme si ferma lì.
    fn colloquio(m: &mut Mondo, secondi: f32) -> Vec<(char, f32, f32)> {
        let mut out: Vec<(char, f32, f32)> = Vec::new();
        let mut da: [Option<f32>; 3] = [None; 3];
        let blocco = 128usize;
        for i in 0..(secondi * SR / blocco as f32) as usize {
            let mut buf = vec![kira::Frame::ZERO; blocco];
            m.rendi(&mut buf, 1.0 / SR as f64);
            let t = i as f32 * blocco as f32 / SR;
            // William: quello che si sente, non la fila che aspetta
            let voci = [m.racconto.dice(), m.musica.voce_viva(), m.voci_nave.parla()];
            assert!(voci.iter().filter(|v| **v).count() <= 1, "a {t:.2} s parlano in due: William, l’Anziano, la tuta: {voci:?}; prima {out:?}");
            for k in 0..3 {
                match (voci[k], da[k]) {
                    (true, None) => da[k] = Some(t),
                    (false, Some(a)) => {
                        out.push((['W', 'A', 'S'][k], a, t));
                        da[k] = None;
                    }
                    _ => {}
                }
            }
        }
        out
    }

    #[test]
    fn nel_colloquio_l_anziano_e_william_parlano_nell_ordine_del_testo() {
        use super::super::racconto::PAUSA;
        use super::super::voce_anziano::PAUSA_PRIMA;
        const SANTUARIO: &str = "santuario centrale";
        let prepara = |anziano: &[(Pezzo, f32)], william: &[(&str, f32)], servizio: &[(Pezzo, f32)]| {
            let (mut m, tx) = mondo_in(SANTUARIO, "");
            m.musica.lettore_voce().biblioteca = Some(biblioteca(anziano));
            m.voci_nave.con_biblioteca_servizio(biblioteca(servizio));
            let prese: Vec<(Pezzo, f32)> = william.iter().map(|(s, d)| (Pezzo::della_presa(s).expect("la presa non è nella tabella"), *d)).collect();
            m.racconto.con_biblioteca(biblioteca(&prese));
            (m, tx)
        };
        let nodo = |evento: &str, nome: &str, voce: &str, altri: &str| {
            turno(&format!(
                r#"{{"stati": {}, "eventi": [{{"evento": "{evento}", "con": "anziano", "nodo": "{nome}", "voce": "{voce}"}}, {altri}]}}"#,
                stati(SANTUARIO, "", &format!(r#", "dialogo": "anziano", "nodo": "{nome}""#))
            ))
        };
        let congedo = |m: &mut Mondo, tx: &std::sync::mpsc::Sender<Comando>, secondi: f32| {
            tx.send(nodo("nodo", "congedo", "congedo-ascolto", r#"{"evento": "racconto", "prese": ["PO-079-p1"], "poi": ["PO-079-p2", "PO-079-p3", "PO-079-p4"],
                "dopo_voci": [0, 0, 0], "dopo_nave": [1, 1, 1], "dopo_anziano": [0, 1, 2]}, {"evento": "voci", "battute": ["SV-80-aria-trentaquattro-per-cento"]}"#)).unwrap();
            colloquio(m, secondi)
        };
        let apri = |tx: &std::sync::mpsc::Sender<Comando>| tx.send(nodo("dialogo", "benvenuto", "un nome che non c’è", r#"{"evento": "chiave", "valore": 1}"#)).unwrap();
        let prese = [("PO-079-p1", 1.0), ("PO-079-p2", 1.5), ("PO-079-p3", 0.8), ("PO-079-p4", 0.9)];

        // il congedo: «(Abbasso gli occhi sul visore:» «ARIA 34%.» «Quando li rialzo…)» «Allora è ora.…» «(Una pausa.)»
        // «Vivi.» «(E poi, più piano:)» «Grazie di essere rimasto.»
        let (mut m, tx) = prepara(&[(Pezzo::AN3, 11.5)], &prese, &[(Pezzo::Sv80, 1.6)]);
        apri(&tx);
        suona(&mut m, 0.5);
        let t = congedo(&mut m, &tx, 28.0);
        assert_eq!(t.iter().map(|x| x.0).collect::<String>(), "WSWAWAWA", "l’ordine del testo: {t:?}");
        let pause: Vec<f32> = t.windows(2).map(|c| c[1].1 - c[0].2).collect();
        let attese = [PAUSA_FRA_VOCI, PAUSA, PAUSA_PRIMA, PAUSA, PAUSA, PAUSA, PAUSA];
        for (k, (p, a)) in pause.iter().zip(attese).enumerate() {
            assert!((p - a).abs() < 0.06, "dopo il tratto {k} {p:.2} s di pausa, attesi {a:.2}: {t:?}");
        }
        let sue: f32 = t.iter().filter(|x| x.0 == 'A').map(|x| x.2 - x.1).sum();
        assert!((sue - 11.5).abs() < 0.1, "la registrazione dell’Anziano si sente tutta: {sue:.2} s");

        // senza la voce di William: prima la tuta, poi la battuta dell’Anziano, intera
        suona(&mut m, 1.0);
        m.racconto.accesa = false;
        let t = congedo(&mut m, &tx, 20.0);
        assert_eq!(t.iter().map(|x| x.0).collect::<String>(), "SA", "{t:?}");
        assert!((t[1].2 - t[1].1 - 11.5).abs() < 0.05, "senza William la battuta non si ferma: {t:?}");

        // un tasto zittisce William mentre racconta: l’Anziano va avanti con il resto
        m.racconto.accesa = true;
        tx.send(nodo("nodo", "congedo", "congedo-ascolto", r#"{"evento": "racconto", "prese": [], "poi": ["PO-079-p3"], "dopo_anziano": [1]}"#)).unwrap();
        suona(&mut m, 8.4);
        assert!(m.racconto.dice(), "qui William racconta (la prova che lo scenario è quello vero)");
        tx.send(Comando::Racconto(super::super::AzioneRacconto::Zitto)).unwrap();
        let t = colloquio(&mut m, 8.0);
        assert_eq!(t.last().map(|x| x.0), Some('A'), "{t:?}");
        assert!((t.last().unwrap().2 - t.last().unwrap().1 - (11.5 - 7.18)).abs() < 0.1, "{t:?}");

        // senza il file dell’Anziano William dice le sue prese in fila, e non resta muto
        let (mut m, tx) = prepara(&[], &prese, &[(Pezzo::Sv80, 1.6)]);
        apri(&tx);
        suona(&mut m, 0.5);
        let t = congedo(&mut m, &tx, 14.0);
        assert_eq!(t.iter().map(|x| x.0).collect::<String>(), "WSWWW", "{t:?}");

        // il primo incontro: le parole compaiono quando la figura si è formata, e William comincia lì. Mentre
        // l’Anziano parla, una risposta sotto il mouse non fa parlare William sopra di lui
        let (mut m, tx) = prepara(&[(Pezzo::AN1, 6.0)], &[("PO-037a", 2.0), ("PO-040", 1.0)], &[]);
        tx.send(nodo("dialogo", "benvenuto", "benvenuto", r#"{"evento": "racconto", "prese": ["PO-037a"], "poi": []}"#)).unwrap();
        let t = colloquio(&mut m, 7.0);
        assert_eq!(t.len(), 1, "{t:?}");
        assert!(t[0].0 == 'W' && (t[0].1 - 2.0).abs() < 0.06, "William comincia con le parole: {t:?}");
        assert!(m.musica.voce_viva());
        tx.send(Comando::Racconto(super::super::AzioneRacconto::Anteprima("PO-040".into()))).unwrap();
        let t = colloquio(&mut m, 6.0);
        assert_eq!(t.iter().map(|x| x.0).collect::<String>(), "A", "{t:?}");
        m.racconto.con_biblioteca(biblioteca(&[(Pezzo::della_presa("PO-040").unwrap(), 1.0)]));
        tx.send(Comando::Racconto(super::super::AzioneRacconto::Anteprima("PO-040".into()))).unwrap();
        assert_eq!(colloquio(&mut m, 2.0).len(), 1, "finito l’Anziano, la risposta si sente");
    }

    /// La voce di servizio e William in un turno: (i tratti della voce di servizio, i tratti di William), in secondi.
    fn servizio_e_william(m: &mut Mondo, secondi: f32) -> (Vec<(f32, f32)>, Vec<(f32, f32)>) {
        let (mut servizio, mut william) = (Vec::new(), Vec::new());
        let (mut da_s, mut da_w): (Option<f32>, Option<f32>) = (None, None);
        let blocco = 128usize;
        for i in 0..(secondi * SR / blocco as f32) as usize {
            let mut buf = vec![kira::Frame::ZERO; blocco];
            m.rendi(&mut buf, 1.0 / SR as f64);
            let t = i as f32 * blocco as f32 / SR;
            for (parla, da, out) in [(m.voci_nave.parla(), &mut da_s, &mut servizio), (m.racconto.occupato(), &mut da_w, &mut william)] {
                match (parla, *da) {
                    (true, None) => *da = Some(t),
                    (false, Some(a)) => {
                        out.push((a, t));
                        *da = None;
                    }
                    _ => {}
                }
            }
        }
        (servizio, william)
    }

    #[test]
    fn william_racconta_fra_le_parti_del_computer_di_bordo() {
        // La scansione lunga (documento 41, §5; l’autore, 24 novembre 2026: «va sistemato»): William, «Lunghezza:
        // trecentoquaranta metri…», William, «MATERIALE NON IN ARCHIVIO.», William, «(Adesso puoi ACCOSTARE.)».
        // La presa di Leonardo è divisa nelle sue tre parti, e il computer parla in mezzo, dove sta il suo testo.
        use super::super::racconto::PAUSA;
        let parti = ["SM-030-p1", "SM-030-p2", "SM-030-p3"].map(|s| Pezzo::della_presa(s).expect("la parte non è nella tabella"));
        let prepara = |m: &mut Mondo, servizio: &[(Pezzo, f32)]| {
            m.voci_nave.con_biblioteca_servizio(biblioteca(servizio));
            let mut b = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
            for p in parti {
                b.inserisci(p, Pcm::da_frame(SR, (0..(1.5 * SR) as usize).map(|n| {
                    let v = 0.3 * (n as f32 * 0.05).sin();
                    (v, v)
                })));
            }
            m.racconto.con_biblioteca(b);
        };
        let scansione = |m: &mut Mondo, tx: &std::sync::mpsc::Sender<Comando>, secondi: f32| {
            tx.send(turno(&format!(
                r#"{{"stati": {}, "eventi": [{{"evento": "racconto", "prese": ["SM-030-p1"], "poi": ["SM-030-p2", "SM-030-p3"], "dopo_voci": [0, 0], "dopo_nave": [1, 2]}}, {{"evento": "voci", "battute": ["SV-11-lunghezza-trecentoquaranta-metri-massa", "SV-04-materiale-non-in-archivio", "SV-17-adesso-puoi-accostare"]}}]}}"#,
                stati("plancia", "", "")
            )))
            .unwrap();
            servizio_e_william(m, secondi)
        };
        let (mut m, tx) = mondo_in("plancia", "");
        prepara(&mut m, &[(Pezzo::Sv11, 2.0), (Pezzo::Sv04, 1.0), (Pezzo::Sv17, 1.0)]);
        let (servizio, william) = scansione(&mut m, &tx, 16.0);
        assert_eq!(servizio.len(), 3, "il computer: {servizio:?}");
        assert_eq!(william.len(), 3, "William: {william:?}");
        // l’ordine del testo: William, il computer, William, il computer, William, il suggerimento
        let ordine = [william[0], servizio[0], william[1], servizio[1], william[2], servizio[2]];
        for (k, c) in ordine.windows(2).enumerate() {
            let pausa = c[1].0 - c[0].1;
            // dopo William il computer aspetta la pausa fra le voci; dopo il computer William riprende con la sua
            let attesa = if k % 2 == 0 { PAUSA_FRA_VOCI } else { PAUSA };
            assert!((pausa - attesa).abs() < 0.06, "fra il tratto {k} e il successivo {pausa:.2} s, attesi {attesa:.2}: {ordine:?}");
        }
        // senza la voce di William il computer dice le sue tre parti in fila, come prima
        suona(&mut m, 1.0);
        m.racconto.accesa = false;
        let (servizio, william) = scansione(&mut m, &tx, 9.0);
        assert!(william.is_empty(), "{william:?}");
        assert_eq!(servizio.len(), 3, "{servizio:?}");
        assert!((servizio[1].0 - servizio[0].1 - PAUSA_FRA_VOCI).abs() < 0.06 && (servizio[2].0 - servizio[1].1 - PAUSA_FRA_VOCI).abs() < 0.06, "{servizio:?}");
        // se a una parte del computer manca il file, William non resta muto ad aspettarla: finita quella che c’è, e
        // la sua seconda parte, dice anche la terza
        let (mut m, tx) = mondo_in("plancia", "");
        prepara(&mut m, &[(Pezzo::Sv11, 2.0)]);
        let (servizio, william) = scansione(&mut m, &tx, 12.0);
        assert_eq!(servizio.len(), 1, "{servizio:?}");
        assert_eq!(william.len(), 3, "William non deve aspettare una parte che non c’è: {william:?}");
        assert!(william[1].0 > servizio[0].1 && (william[2].0 - william[1].1 - PAUSA).abs() < 0.06, "{servizio:?} {william:?}");
        // una parte di servizio che parlava ancora dal turno di prima non si conta: la seconda parte di William
        // aspetta la parte di questo turno
        let (mut m, tx) = mondo_in("plancia", "");
        prepara(&mut m, &[(Pezzo::Sv11, 2.0), (Pezzo::Sv04, 1.0), (Pezzo::Sv17, 4.0)]);
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "voci", "battute": ["SV-17-adesso-puoi-accostare"]}}]}}"#,
            stati("plancia", "", "")
        )))
        .unwrap();
        suona(&mut m, 2.5);
        assert!(m.voci_nave.parla(), "la parte del turno di prima deve parlare ancora");
        let (servizio, william) = scansione(&mut m, &tx, 22.0);
        assert_eq!(william.len(), 3, "{william:?}");
        // i tratti del computer: quella di prima che finisce, poi le tre di questo turno
        assert_eq!(servizio.len(), 4, "{servizio:?}");
        assert!(william[1].0 > servizio[1].1, "la seconda parte di William è entrata prima di «Lunghezza…»: {servizio:?} {william:?}");
    }

    #[test]
    fn william_racconta_fra_le_voci_della_nave() {
        // Il coro delle gole (documento 41, §5): William, «…il campo, tenetelo…», William, «…non tiene più…»,
        // William. La presa di Leonardo è divisa nelle sue tre parti, e le due voci parlano in mezzo.
        use super::super::racconto::PAUSA;
        let parti = ["IN-079-p1", "IN-079-p2", "IN-079-p3"].map(|s| Pezzo::della_presa(s).expect("la parte non è nella tabella"));
        let prepara = |m: &mut Mondo, nave: &[(Pezzo, f32)]| {
            m.voci_nave.con_biblioteca(biblioteca(nave));
            let mut b = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
            for p in parti {
                b.inserisci(p, Pcm::da_frame(SR, (0..(1.5 * SR) as usize).map(|n| {
                    let v = 0.3 * (n as f32 * 0.05).sin();
                    (v, v)
                })));
            }
            m.racconto.con_biblioteca(b);
        };
        let coro = |m: &mut Mondo, tx: &std::sync::mpsc::Sender<Comando>, secondi: f32| {
            tx.send(turno(&format!(
                r#"{{"stati": {}, "eventi": [{{"evento": "racconto", "prese": ["IN-079-p1"], "poi": ["IN-079-p2", "IN-079-p3"], "dopo_voci": [0, 0], "dopo_nave": [1, 2]}}, {{"evento": "voci", "battute": ["NV-12c-ingegnere-gole", "NV-03b-carico-gole"]}}]}}"#,
                stati("vestibolo delle gole", "", "")
            )))
            .unwrap();
            servizio_e_william(m, secondi)
        };
        let (mut m, tx) = mondo_in("vestibolo delle gole", "");
        prepara(&mut m, &[(Pezzo::Nv12c, 2.0), (Pezzo::Nv03b, 1.0)]);
        let (nave, william) = coro(&mut m, &tx, 15.0);
        assert_eq!(nave.len(), 2, "le voci: {nave:?}");
        assert_eq!(william.len(), 3, "William: {william:?}");
        let ordine = [william[0], nave[0], william[1], nave[1], william[2]];
        for (k, c) in ordine.windows(2).enumerate() {
            let pausa = c[1].0 - c[0].1;
            let attesa = if k % 2 == 0 { PAUSA_FRA_VOCI } else { PAUSA };
            assert!((pausa - attesa).abs() < 0.06, "fra il tratto {k} e il successivo {pausa:.2} s, attesi {attesa:.2}: {ordine:?}");
        }
        // senza la voce di William le due voci stanno in fila, come prima
        suona(&mut m, 1.0);
        m.racconto.accesa = false;
        let (nave, william) = coro(&mut m, &tx, 9.0);
        assert!(william.is_empty(), "{william:?}");
        assert_eq!(nave.len(), 2, "{nave:?}");
        assert!((nave[1].0 - nave[0].1 - PAUSA_FRA_VOCI).abs() < 0.06, "{nave:?}");
        // una voce della nave che parlava ancora dal turno di prima non si conta
        let (mut m, tx) = mondo_in("vestibolo delle gole", "");
        prepara(&mut m, &[(Pezzo::Nv01, 4.0), (Pezzo::Nv12c, 2.0), (Pezzo::Nv03b, 1.0)]);
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "voci", "battute": ["NV-01-senza-ruolo"]}}]}}"#,
            stati("vestibolo delle gole", "", "")
        )))
        .unwrap();
        suona(&mut m, 2.5);
        assert!(m.voci_nave.parla(), "la voce del turno di prima deve parlare ancora");
        let (nave, william) = coro(&mut m, &tx, 22.0);
        assert_eq!(william.len(), 3, "{william:?}");
        assert_eq!(nave.len(), 3, "{nave:?}");
        assert!(william[1].0 > nave[1].1, "la seconda parte di William è entrata prima della sua voce: {nave:?} {william:?}");
        assert!(william[2].0 > nave[2].1, "{nave:?} {william:?}");
    }

    #[test]
    fn la_scatola_nera_della_serra_non_e_il_secondo_strato_e_parla_dal_nastro() {
        // le piante hanno già risuonato: la risonanza della scatola nera non deve far parlare lo xeno-botanico
        let (mut m, tx) = mondo_in("serra morente", r#""piante""#);
        m.voci_radio.con_biblioteca(biblioteca(&[(Pezzo::Lv02a, 6.0)]));
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv05b, 6.0)]));
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "scatola_nera"}}, {{"evento": "risonanza", "valore": 3}}, {{"evento": "voci", "battute": ["LV-02a-scatola-serra"]}}]}}"#,
            stati("serra morente", r#""piante""#, "")
        )))
        .unwrap();
        let mut inizio = None;
        for i in 0..(4.0 * SR / 128.0) as usize {
            let mut buf = vec![kira::Frame::ZERO; 128];
            m.rendi(&mut buf, 1.0 / SR as f64);
            assert!(!m.voci_nave.parla() && m.filo_g.v < 1e-4, "la scatola nera fa parlare l’eco della serra");
            if inizio.is_none() && m.voci_radio.parla() {
                inizio = Some(i as f32 * 128.0 / SR);
            }
        }
        let inizio = inizio.expect("L.V. non parla");
        assert!((inizio - 1.2).abs() < 0.05, "L.V. parla {inizio:.2} s dopo il cavo");
        let voci = m.automazioni.iter().filter(|a| matches!(a.azione, Azione::Voce(_))).count();
        assert_eq!(voci, 0, "nessun filo");
    }

    #[test]
    fn una_registrazione_dello_scanner_suona_da_sola() {
        let (mut m, tx) = mondo_in("ponte di comando", "");
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv14, 9.1)]));
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "attrezzo", "attrezzo": "multiscanner", "cosa": "lastra dati"}}, {{"evento": "voci", "battute": ["NV-14-lastra"]}}]}}"#,
            stati("ponte di comando", "", "")
        )))
        .unwrap();
        let t = tratti_delle_voci(&mut m, 12.0);
        assert_eq!(t.len(), 1, "{t:?}");
        assert!((t[0].0 - 1.2).abs() < 0.1, "la lastra entra dopo il lavoro dello scanner: {t:?}");
    }

    // ---- la voce di servizio (documento 35, §11)

    #[test]
    fn la_matrice_di_traduzione_parla_dopo_la_registrazione() {
        let (mut m, tx) = mondo_in("ponte di comando", "");
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv14, 9.1)]));
        m.voci_nave.con_biblioteca_servizio(biblioteca(&[(Pezzo::Sv15, 2.9)]));
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "attrezzo", "attrezzo": "multiscanner", "cosa": "lastra dati"}}, {{"evento": "voci", "battute": ["NV-14-lastra", "SV-15-matrice-quattro"]}}]}}"#,
            stati("ponte di comando", "", "")
        )))
        .unwrap();
        let t = tratti_delle_voci(&mut m, 18.0);
        assert_eq!(t.len(), 2, "la lastra e poi la matrice: {t:?}");
        assert!((t[0].0 - 1.2).abs() < 0.1, "{t:?}");
        assert!((t[1].0 - t[0].1 - PAUSA_FRA_VOCI).abs() < 0.06, "la matrice aspetta la fine della lastra e la pausa: {t:?}");
    }

    #[test]
    fn senza_i_file_della_voce_di_servizio_le_voci_della_nave_parlano_lo_stesso() {
        let (mut m, tx) = mondo_in("ponte di comando", "");
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv14, 9.1)]));
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "attrezzo", "attrezzo": "multiscanner", "cosa": "lastra dati"}}, {{"evento": "voci", "battute": ["NV-14-lastra", "SV-15-matrice-quattro"]}}]}}"#,
            stati("ponte di comando", "", "")
        )))
        .unwrap();
        let t = tratti_delle_voci(&mut m, 14.0);
        assert_eq!(t.len(), 1, "la lastra sì, la matrice senza file no: {t:?}");
    }

    #[test]
    fn la_riga_del_registro_aspetta_il_tempo_di_leggere_il_finale() {
        let (mut m, tx) = mondo_in("stiva", "");
        m.voci_nave.con_biblioteca_servizio(biblioteca(&[(Pezzo::Sv01, 2.0)]));
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "voci", "battute": ["SV-01-protezione-vitale"], "dopo": 6.0}}]}}"#,
            stati("stiva", "", "")
        )))
        .unwrap();
        let t = tratti_delle_voci(&mut m, 10.0);
        assert_eq!(t.len(), 1, "{t:?}");
        assert!((t[0].0 - 6.0).abs() < 0.1, "entra a {:.2} s: doveva aspettare i sei secondi del ponte", t[0].0);
    }

    #[test]
    fn un_comando_nuovo_scarta_i_suggerimenti_rimasti_in_fila() {
        let (mut m, tx) = mondo_in("ponte di comando", "");
        m.voci_nave.con_biblioteca_servizio(biblioteca(&[(Pezzo::Sv19, 0.8), (Pezzo::Sv28, 2.4)]));
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "voci", "battute": ["SV-19-analizzala", "SV-28-per-chiamare-yusuf-parla"]}}]}}"#,
            stati("ponte di comando", "", "")
        )))
        .unwrap();
        suona(&mut m, 1.5);
        assert!(m.voci_nave.parla(), "«Analizzala.» non parla");
        assert!(!m.fiato.ascolto, "la voce di servizio non fa trattenere il fiato");
        // chi gioca è già andato avanti
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": []}}"#, stati("ponte di comando", "", "")))).unwrap();
        let t = tratti_delle_voci(&mut m, 6.0);
        assert!(t.len() == 1 && t[0].1 < 1.0, "parla solo la fine di «Analizzala.»: {t:?}");
    }

    // ---- chi va avanti: le voci tacciono, e si riascoltano (revisione 44, REG-1; l’autore, 1° gennaio 2027)

    /// Chi parla, in ordine: W William, N la nave e la tuta, R la radio e il nastro, A l’Anziano; e quanti secondi William
    /// e un altro si sono sentiti insieme. Quello che sfuma non conta.
    fn chi_parla(m: &mut Mondo, secondi: f32) -> (Vec<(char, f32, f32)>, f32) {
        let mut out: Vec<(char, f32, f32)> = Vec::new();
        let (mut aperti, mut insieme) = ([None; 4], 0.0);
        let blocco = 128usize;
        let dt = blocco as f32 / SR;
        for i in 0..(secondi / dt) as usize {
            let mut buf = vec![kira::Frame::ZERO; blocco];
            m.rendi(&mut buf, 1.0 / SR as f64);
            let t = i as f32 * dt;
            let chi = [('W', m.racconto.dice()), ('N', m.voci_nave.viva()), ('R', m.voci_radio.viva()), ('A', m.musica.voce_viva())];
            insieme += if chi.iter().filter(|x| x.1).count() > 1 { dt } else { 0.0 };
            for (k, (c, parla)) in chi.into_iter().enumerate() {
                match (parla, aperti[k]) {
                    (true, None) => {
                        aperti[k] = Some(out.len());
                        out.push((c, t, t));
                    }
                    (true, Some(n)) => out[n].2 = t,
                    (false, _) => aperti[k] = None,
                }
            }
        }
        (out, insieme)
    }

    fn ordine(t: &[(char, f32, f32)]) -> String {
        t.iter().map(|x| x.0).collect()
    }

    fn durate(t: &[(char, f32, f32)]) -> Vec<f32> {
        t.iter().map(|x| ((x.2 - x.1) * 10.0).round() / 10.0).collect()
    }

    /// Un turno con il racconto di William e le altre voci.
    fn con_voci(stanza: &str, resto: &str, prese: &str, poi: &str, dopo: (&str, &str), battute: &str) -> Comando {
        turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "racconto", "prese": [{prese}], "poi": [{poi}], "dopo_voci": [{}], "dopo_nave": [{}]}}, {{"evento": "voci", "battute": [{battute}]}}]}}"#,
            stati(stanza, "", resto),
            dopo.0,
            dopo.1
        ))
    }

    const CORRIDOIO: &str = "corridoio principale";
    const F2: Comando = Comando::Racconto(super::super::AzioneRacconto::Ridici);

    /// Il corridoio con tre echi in fila, e un turno dopo in cui William racconta. Le battute: 3, 2 e 2,5 secondi; William 1,5.
    fn corridoio_con_le_echi() -> (Mondo, std::sync::mpsc::Sender<Comando>) {
        let (mut m, tx) = mondo_in(CORRIDOIO, "");
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv01, 3.0), (Pezzo::Nv02, 2.0), (Pezzo::Nv03, 2.5)]));
        m.voci_nave.con_biblioteca_servizio(biblioteca(&[(Pezzo::Sv80, 1.6)]));
        m.racconto.con_biblioteca(biblioteca(&[(Pezzo::della_presa("FU-014").unwrap(), 1.5), (Pezzo::della_presa("FU-012").unwrap(), 1.0)]));
        tx.send(con_voci(CORRIDOIO, "", "", "", ("", ""), r#""NV-01-senza-ruolo", "NV-02-capitano", "NV-03-carico""#)).unwrap();
        (m, tx)
    }

    /// Un turno della fuga, in una delle gole, con la voce dei nomi com’è («udita», «ascoltata», «taciuta»).
    fn nella_fuga(stanza: &str, nomi: &str, eventi: &str) -> Comando {
        turno(&format!(r#"{{"stati": {}, "eventi": [{eventi}]}}"#, stati(stanza, "", &format!(r#", "fuga": "iniziata", "voce_nomi": "{nomi}""#))))
    }

    /// Quando si sente il filo, da adesso e per tanti secondi: gli intervalli, al decimo.
    fn filo(m: &mut Mondo, secondi: f32) -> Vec<(f32, f32)> {
        let (mut out, mut aperto) = (Vec::new(), None);
        for i in 0..(secondi * 50.0) as usize {
            suona(m, 0.0201);
            let t = (i as f32 * 0.2).round() / 10.0;
            match (m.filo_g.v > super::super::dsp::db(-45.0), aperto) {
                (true, None) => aperto = Some(t),
                (false, Some(da)) => {
                    out.push((da, t));
                    aperto = None;
                }
                _ => {}
            }
        }
        out.extend(aperto.map(|da| (da, secondi)));
        out
    }

    #[test]
    fn la_voce_dei_nomi_continua_e_il_nome_in_piu_lo_sente_solo_chi_si_ferma() {
        const QUI: &str = "gola di mezzo";
        let arrivo = || {
            let (mut m, tx) = mondo_in("sala delle teche", "");
            tx.send(nella_fuga(QUI, "udita", r#"{"evento": "stanza", "da": "sala delle teche", "a": "gola di mezzo"}, {"evento": "voce_dei_nomi"}"#)).unwrap();
            let f = filo(&mut m, 30.0);
            assert!(f.len() == 1 && f[0].0 < 1.0 && f[0].1 == 30.0, "l’elenco comincia all’arrivo e va avanti: {f:?}");
            (m, tx)
        };
        // chi fa altro lì dentro la sente ancora, e non ricomincia
        let (mut m, tx) = arrivo();
        tx.send(nella_fuga(QUI, "udita", "")).unwrap();
        assert_eq!(filo(&mut m, 5.0), [(0.0, 5.0)]);
        // chi si ferma: l’elenco finisce, una pausa, e un nome solo, più piano; poi niente
        tx.send(nella_fuga(QUI, "ascoltata", r#"{"evento": "voce_ascoltata"}"#)).unwrap();
        let f = filo(&mut m, 20.0);
        assert!(f.len() == 2 && f[0].1 > 8.0 && f[1].0 - f[0].1 > 0.9 && f[1].1 - f[1].0 < 1.2, "l’elenco e il nome in più: {f:?}");
        assert!(m.elenco.is_none() && !m.fiato.ascolto);
        // chi se ne va: dal vestibolo la sente ancora un attimo, e tace a metà di un nome
        let (mut m, tx) = arrivo();
        tx.send(nella_fuga("vestibolo delle gole", "taciuta", r#"{"evento": "stanza", "da": "gola di mezzo", "a": "vestibolo delle gole"}, {"evento": "voce_taciuta"}"#)).unwrap();
        let f = filo(&mut m, 20.0);
        assert!(f.len() == 1 && (0.8..1.4).contains(&f[0].1), "tace a metà di un nome: {f:?}");
        // chi scende la perde, e la ritrova tornando; e la ritrova chi riprende la partita da lì
        let (mut m, tx) = arrivo();
        tx.send(nella_fuga("sala delle teche", "udita", r#"{"evento": "stanza", "da": "gola di mezzo", "a": "sala delle teche"}"#)).unwrap();
        let f = filo(&mut m, 5.0);
        assert!(f.len() == 1 && f[0].1 < 0.5, "non arriva in un’altra stanza: {f:?}");
        tx.send(nella_fuga(QUI, "udita", r#"{"evento": "stanza", "da": "sala delle teche", "a": "gola di mezzo"}"#)).unwrap();
        let f = filo(&mut m, 5.0);
        assert!(f.len() == 1 && f[0].1 == 5.0, "tornando non riprende: {f:?}");
        tx.send(nella_fuga(QUI, "udita", r#"{"evento": "caricamento"}"#)).unwrap();
        let f = filo(&mut m, 5.0);
        assert!(f.last().is_some_and(|x| x.1 == 5.0), "chi riprende la partita da lì non la sente: {f:?}");
    }

    #[test]
    fn william_parla_fra_una_parte_e_l_altra_della_stessa_voce() {
        // «Poi, più piano:» e «Poi d’un fiato…» stanno in mezzo alla stessa battuta, e l’ultima voce ne ha tre (VOC-4)
        let (w1, w2, w3) = (Pezzo::della_presa("FU-014").unwrap(), Pezzo::della_presa("FU-012").unwrap(), Pezzo::della_presa("FU-013").unwrap());
        for (battute, prese, poi, dopo, atteso) in [
            (&[(Pezzo::Nv12p1, 2.0), (Pezzo::Nv12p2, 2.5)][..], "\"FU-014\"", "\"FU-012\", \"FU-013\"", "1, 2", "WNWNW"),
            (&[(Pezzo::Nv15p1, 1.5), (Pezzo::Nv15p2, 1.2), (Pezzo::Nv15p3, 1.0), (Pezzo::Nv15p4, 1.0)][..], "\"FU-014\"", "\"FU-012\", \"FU-013\"", "1, 3", "WNWNNWN"),
        ] {
            let (mut m, tx) = mondo_in(CORRIDOIO, "");
            m.voci_nave.con_biblioteca(biblioteca(battute));
            m.racconto.con_biblioteca(biblioteca(&[(w1, 1.5), (w2, 0.8), (w3, 1.0)]));
            let nomi: Vec<String> = battute.iter().map(|(p, _)| format!("\"{}\"", p.file().1.trim_end_matches(".mp3"))).collect();
            tx.send(con_voci(CORRIDOIO, "", prese, poi, ("0, 0", dopo), &nomi.join(", "))).unwrap();
            let (t, insieme) = chi_parla(&mut m, 24.0);
            // due parti di seguito, senza William in mezzo, sono una voce sola
            assert_eq!((ordine(&t), insieme), (atteso.replace("NN", "N"), 0.0), "{t:?}");
        }
    }

    #[test]
    fn andando_avanti_la_voce_della_nave_tace_e_con_f2_riprende_da_capo() {
        let (mut m, tx) = corridoio_con_le_echi();
        // a metà della seconda eco (la prima finisce a 4,2 secondi, la seconda comincia a 5,6)
        let (t, _) = chi_parla(&mut m, 6.6);
        assert_eq!(ordine(&t), "NN", "la prova che lo scenario è quello vero: {t:?}");
        tx.send(con_voci(CORRIDOIO, "", r#""FU-014""#, "", ("", ""), "")).unwrap();
        let (t, insieme) = chi_parla(&mut m, 12.0);
        assert_eq!((ordine(&t).as_str(), insieme), ("W", 0.0), "parla soltanto William, e la terza eco non arriva più: {t:?}");
        // F2: la seconda da capo, e poi la terza; premuto ancora, William; e poi di nuovo le echi
        for (attese, lunghe) in [("NN", vec![2.0, 2.5]), ("W", vec![1.5]), ("NN", vec![2.0, 2.5])] {
            tx.send(F2).unwrap();
            let (t, insieme) = chi_parla(&mut m, 9.0);
            assert_eq!((ordine(&t).as_str(), insieme), (attese, 0.0), "{t:?}");
            assert_eq!(durate(&t), lunghe, "una voce interrotta riparte da capo: {t:?}");
            assert!(t[0].1 < 0.5, "F2 risponde subito: {t:?}");
            m.racconto.con_biblioteca(biblioteca(&[(Pezzo::della_presa("FU-014").unwrap(), 1.5)]));
        }
        // premuto mentre qualcuno parla, lo fa tacere prima di ricominciare
        tx.send(F2).unwrap();
        suona(&mut m, 0.8);
        tx.send(F2).unwrap();
        let (t, insieme) = chi_parla(&mut m, 9.0);
        assert_eq!((ordine(&t).as_str(), insieme), ("NN", 0.0), "{t:?}");
    }

    #[test]
    fn in_un_altra_stanza_la_voce_tace_e_se_si_resta_finisce_la_frase() {
        // si va via senza che William racconti: la voce tace lo stesso
        let (mut m, tx) = corridoio_con_le_echi();
        suona(&mut m, 2.0);
        tx.send(con_voci("serra morente", "", "", "", ("", ""), "")).unwrap();
        assert_eq!(chi_parla(&mut m, 8.0).0.len(), 0, "la voce del corridoio si sente nella serra");
        // si resta lì, e William non ha niente da dire: la prima finisce la frase, e le altre non arrivano
        let (mut m, tx) = corridoio_con_le_echi();
        suona(&mut m, 2.2);
        tx.send(con_voci(CORRIDOIO, "", "", "", ("", ""), "")).unwrap();
        let (t, _) = chi_parla(&mut m, 9.0);
        assert!(ordine(&t) == "N" && (t[0].2 - 2.0).abs() < 0.1, "{t:?}");
        // F2 dice quelle che mancavano
        tx.send(F2).unwrap();
        assert_eq!(durate(&chi_parla(&mut m, 9.0).0), [2.0, 2.5]);
    }

    #[test]
    fn una_voce_che_non_si_riascolta_dopo_tre_mosse_si_dimentica() {
        let (mut m, tx) = corridoio_con_le_echi();
        suona(&mut m, 2.0);
        for _ in 0..4 {
            tx.send(con_voci(CORRIDOIO, "", r#""FU-014""#, "", ("", ""), "")).unwrap();
            suona(&mut m, 0.5);
        }
        tx.send(F2).unwrap();
        let (t, _) = chi_parla(&mut m, 5.0);
        assert_eq!(ordine(&t), "W", "F2 torna a ridire il turno: {t:?}");
        // una cifra dell’aria saltata non è una voce da riascoltare
        tx.send(con_voci(CORRIDOIO, "", "", "", ("", ""), r#""SV-80-aria-trentaquattro-per-cento""#)).unwrap();
        suona(&mut m, 1.8);
        m.racconto.con_biblioteca(biblioteca(&[(Pezzo::della_presa("FU-012").unwrap(), 1.0)]));
        tx.send(con_voci(CORRIDOIO, "", r#""FU-012""#, "", ("", ""), "")).unwrap();
        suona(&mut m, 3.0);
        tx.send(F2).unwrap();
        let (t, _) = chi_parla(&mut m, 5.0);
        assert_eq!((ordine(&t).as_str(), durate(&t)), ("W", vec![1.0]), "{t:?}");
    }

    #[test]
    fn f2_ridice_il_turno_intero_nell_ordine_del_testo() {
        // la scansione lunga: William, il computer, William, il computer, William
        let (mut m, tx) = mondo_in("plancia", "");
        m.voci_nave.con_biblioteca_servizio(biblioteca(&[(Pezzo::Sv19, 1.2), (Pezzo::Sv28, 1.4)]));
        m.racconto.con_biblioteca(biblioteca(&["SM-030-p1", "SM-030-p2", "SM-030-p3"].map(|s| (Pezzo::della_presa(s).unwrap(), 1.0))));
        tx.send(con_voci("plancia", "", r#""SM-030-p1""#, r#""SM-030-p2", "SM-030-p3""#, ("0, 0", "1, 2"), r#""SV-19-analizzala", "SV-28-per-chiamare-yusuf-parla""#)).unwrap();
        let (t, insieme) = chi_parla(&mut m, 16.0);
        assert_eq!((ordine(&t).as_str(), insieme), ("WNWNW", 0.0), "{t:?}");
        // mentre parla il computer: prima William ricominciava sopra di lui, e le parti del computer arrivavano in fondo (REG-8)
        tx.send(F2).unwrap();
        suona(&mut m, 3.4);
        assert!(!m.racconto.dice() && m.voci_nave.viva(), "qui parla il computer (la prova che lo scenario è quello vero)");
        tx.send(F2).unwrap();
        let (t, insieme) = chi_parla(&mut m, 16.0);
        assert_eq!((ordine(&t).as_str(), insieme), ("WNWNW", 0.0), "{t:?}");
    }

    #[test]
    fn il_nastro_di_l_v_riprende_dalla_parte_interrotta_con_william_in_mezzo() {
        let (mut m, tx) = mondo_in("serra morente", "");
        m.voci_radio.con_biblioteca(biblioteca(&[(Pezzo::Lv02a, 2.0), (Pezzo::Lv02b, 2.4), (Pezzo::Lv02c, 1.8)]));
        // (nella biblioteca delle prove una presa lasciata andare non torna: si rimettono prima di servire ancora)
        let prese = || biblioteca(&["VI-032-p1", "VI-032-p2", "VI-032-p3", "VI-032-p4", "FU-014"].map(|s| (Pezzo::della_presa(s).unwrap(), 1.0)));
        m.racconto.con_biblioteca(prese());
        let nastro = con_voci("serra morente", "", r#""VI-032-p1""#, r#""VI-032-p2", "VI-032-p3", "VI-032-p4""#, ("1, 2, 3", "0, 0, 0"), r#""LV-02a-scatola-serra", "LV-02b-scatola-serra", "LV-02c-scatola-serra""#);
        tx.send(nastro).unwrap();
        // mentre parla la seconda parte del nastro
        let mut t = 0.0;
        while m.voci_radio.contate().0 < 1 || !m.voci_radio.viva() {
            suona(&mut m, 256.0 / SR);
            t += 256.0 / SR;
            assert!(t < 20.0, "la seconda parte del nastro non parla");
        }
        suona(&mut m, 1.0);
        // William aspetta che il nastro gli lasci il posto: qualcuno parla, ma Esc deve aprire la pausa
        assert!(m.racconto.parla() && !m.racconto.si_sente(), "Esc crede che parli William");
        assert!(m.si_parla());
        m.racconto.con_biblioteca(prese());
        tx.send(con_voci("arca biologica", "", r#""FU-014""#, "", ("", ""), "")).unwrap();
        let (t, insieme) = chi_parla(&mut m, 8.0);
        assert_eq!((ordine(&t).as_str(), insieme), ("W", 0.0), "il nastro si sente nell’arca: {t:?}");
        m.racconto.con_biblioteca(prese());
        tx.send(F2).unwrap();
        let (t, insieme) = chi_parla(&mut m, 16.0);
        assert_eq!((ordine(&t).as_str(), insieme), ("RWRW", 0.0), "{t:?}");
        assert_eq!(durate(&t), [2.4, 1.0, 1.8, 1.0], "{t:?}");
    }

    #[test]
    fn nel_colloquio_f2_ridice_anche_l_anziano_e_basta_fa_tacere_tutti() {
        let (mut m, tx) = mondo_in("santuario centrale", "");
        m.musica.lettore_voce().biblioteca = Some(biblioteca(&[(Pezzo::AN3, 11.5), (Pezzo::AN1, 6.0)]));
        m.racconto.con_biblioteca(biblioteca(&["PO-079-p2", "PO-079-p3", "FU-014"].map(|s| (Pezzo::della_presa(s).unwrap(), 1.0))));
        let nodo = |nome: &str, voce: &str, altri: &str| {
            turno(&format!(
                r#"{{"stati": {}, "eventi": [{{"evento": "nodo", "con": "anziano", "nodo": "{nome}", "voce": "{voce}"}}, {altri}]}}"#,
                stati("santuario centrale", "", &format!(r#", "dialogo": "anziano", "nodo": "{nome}""#))
            ))
        };
        let congedo = || nodo("congedo", "congedo-ascolto", r#"{"evento": "racconto", "prese": ["PO-079-p2"], "poi": ["PO-079-p3"], "dopo_voci": [0], "dopo_nave": [0], "dopo_anziano": [1]}"#);
        tx.send(turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "dialogo", "con": "anziano", "nodo": "benvenuto", "voce": "un nome che non c’è"}}]}}"#,
            stati("santuario centrale", "", r#", "dialogo": "anziano", "nodo": "benvenuto""#)
        )))
        .unwrap();
        suona(&mut m, 0.5);
        tx.send(congedo()).unwrap();
        let (t, insieme) = chi_parla(&mut m, 22.0);
        assert_eq!((ordine(&t).as_str(), insieme), ("WAWA", 0.0), "{t:?}");
        tx.send(F2).unwrap();
        suona(&mut m, 4.0);
        // «basta», nel mezzo: nessuno parla più, e non torna nessuno finché non glielo si chiede
        assert!(m.si_parla());
        tx.send(Comando::Racconto(super::super::AzioneRacconto::Basta)).unwrap();
        let (t, _) = chi_parla(&mut m, 10.0);
        assert!(t.is_empty() && !m.si_parla(), "dopo «basta» qualcuno parla: {t:?}");
        tx.send(F2).unwrap();
        let (t, insieme) = chi_parla(&mut m, 22.0);
        assert_eq!((ordine(&t).as_str(), insieme), ("WAWA", 0.0), "{t:?}");
        // finito il colloquio l’Anziano non c’è più: F2 non lo fa tornare
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "dialogo_fine", "con": "anziano"}}]}}"#, stati("santuario centrale", "", "")))).unwrap();
        suona(&mut m, 2.0);
        tx.send(F2).unwrap();
        let (t, _) = chi_parla(&mut m, 8.0);
        assert!(t.is_empty(), "F2 fa parlare l’Anziano che se n’è andato: {t:?}");
    }

    // ---- la registrazione del Piccolo (REG-2, REG-3, REG-7, VOC-3)

    /// Il nido con le voci del Piccolo, e William con le prese che servono.
    fn nido_con(prese: &[(&str, f32)]) -> (Mondo, std::sync::mpsc::Sender<Comando>) {
        let (mut m, tx) = mondo_in("nido", "");
        m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv08, 3.26), (Pezzo::Nv08b, 1.4), (Pezzo::Nv07c, 2.62)]));
        m.voci_nave.con_biblioteca_servizio(biblioteca(&[(Pezzo::Sv19, 1.0), (Pezzo::Sv73, 1.5)]));
        m.racconto.con_biblioteca(biblioteca(&prese.iter().map(|(s, d)| (Pezzo::della_presa(s).unwrap(), *d)).collect::<Vec<_>>()));
        (m, tx)
    }

    fn col_piccolo(nodo: &str, evento: &str, prese: &str, poi: &str, dopo_nave: &str, battute: &str) -> Comando {
        let voci = if battute.is_empty() { String::new() } else { format!(r#", {{"evento": "voci", "battute": [{battute}]}}"#) };
        turno(&format!(
            r#"{{"stati": {}, "eventi": [{{"evento": "{evento}", "con": "eco", "nodo": "{nodo}"}}, {{"evento": "racconto", "prese": [{prese}], "poi": [{poi}], "dopo_voci": [0], "dopo_nave": [{dopo_nave}]}}{voci}]}}"#,
            stati("nido", "", &format!(r#", "dialogo": "eco", "nodo": "{nodo}""#))
        ))
    }

    #[test]
    fn in_ogni_momento_del_giro_il_piccolo_e_william_si_danno_il_cambio() {
        for k in 0..12 {
            let (mut m, tx) = nido_con(&[("EQ-016", 1.5), ("EQ-023-p1", 2.0), ("EQ-023-p2", 4.0)]);
            tx.send(col_piccolo("domanda", "dialogo", "", r#""EQ-016""#, "0", r#""NV-08-piccolo""#)).unwrap();
            // la domanda, William, e poi la domanda che gira da sola
            let (t, insieme) = chi_parla(&mut m, 12.0 + k as f32 * 0.35);
            assert!(ordine(&t).starts_with("NWN") && insieme == 0.0, "{k}: {t:?}");
            // «Perché siete arrivati.»: il giro che suona finisce, William, la mezza domanda, William; e poi più niente
            tx.send(col_piccolo("arrivati", "nodo", r#""EQ-023-p1""#, r#""EQ-023-p2""#, "0", r#""NV-08b-piccolo-mezza""#)).unwrap();
            let (t, insieme) = chi_parla(&mut m, 24.0);
            let o = ordine(&t);
            assert!(o == "WNW" || o == "NWNW", "{k}: l’ordine del testo è rovesciato: {t:?}");
            assert_eq!(insieme, 0.0, "{k}: il Piccolo e William si parlano sopra: {t:?}");
            let mezza = t[t.len() - 2];
            assert!((mezza.2 - mezza.1 - 1.4).abs() < 0.1, "{k}: l’ultimo giro è a metà: {t:?}");
            assert!(m.anello.is_none(), "{k}: la domanda gira ancora");
        }
    }

    #[test]
    fn quando_a_schermo_la_domanda_non_c_e_il_piccolo_tace() {
        // «La registrazione è ferma. La domanda non ricomincia più.»: il nodo si chiama ancora «domanda», e il giro ripartiva
        let (mut m, tx) = nido_con(&[("EQ-018", 2.0), ("EQ-017-p1", 1.5), ("EQ-017-p2", 1.0)]);
        tx.send(col_piccolo("domanda", "dialogo", r#""EQ-018""#, "", "", "")).unwrap();
        let (t, _) = chi_parla(&mut m, 20.0);
        assert_eq!(ordine(&t), "W", "il Piccolo ripete la domanda che il testo dice finita: {t:?}");
        // con poca aria: William, la tuta, la cifra, William. Il giro muto teneva ferma la fila, e si sentiva solo l’inizio
        tx.send(col_piccolo("domanda", "dialogo", r#""EQ-017-p1""#, r#""EQ-017-p2""#, "2", r#""SV-19-analizzala", "SV-73-aria-ventisette-per-cento""#)).unwrap();
        let (t, insieme) = chi_parla(&mut m, 20.0);
        assert_eq!((ordine(&t).as_str(), insieme), ("WNNW", 0.0), "{t:?}");
    }

    #[test]
    fn l_eco_che_toglie_l_ultima_aria_si_sente_anche_con_la_protezione_vitale() {
        // la stessa eco, con la protezione che scatta nel suo turno e senza: la voce arriva uguale (era muta: REG-4)
        let livello = |protezione: bool| {
            let (mut m, tx) = mondo_in("laboratorio di risonanza", "");
            m.voci_nave.con_biblioteca(biblioteca(&[(Pezzo::Nv12p1, 6.0)]));
            tx.send(Comando::Solo(Some("filo".into()))).unwrap();
            let s = stati("laboratorio di risonanza", "", if protezione { r#", "protezione": true"# } else { "" }).replace(r#""aria": 80"#, if protezione { r#""aria": 26"# } else { r#""aria": 80"# });
            tx.send(turno(&format!(r#"{{"stati": {s}, "eventi": [{{"evento": "risuonata", "cosa": "generatore"}}, {{"evento": "voci", "battute": ["NV-12-ingegnere-1"]}}]}}"#))).unwrap();
            let y = suona(&mut m, 7.0);
            assert!(m.voci_nave.viva(), "l’eco non parla (la prova che lo scenario è quello vero)");
            rms_db(&y[(SR * 3.0) as usize..])
        };
        let (con, senza) = (livello(true), livello(false));
        assert!(con > senza - 3.0, "con la protezione vitale l’eco sta a {con:.1} dB, senza a {senza:.1}");
    }

    #[test]
    fn la_stanza_nuova_non_prende_il_brusio_di_quella_di_prima() {
        // entrando in fretta: la stanza di prima aveva in programma il suo brusio e la sua rampa (REG-6)
        let (mut m, tx) = mondo_in("camera di compensazione", "");
        m.dopo(1.0, Azione::Brusio(0.0, 1.0));
        m.dopo(1.0, Azione::Rampa(0.0, 1.0));
        tx.send(con_voci(CORRIDOIO, "", "", "", ("", ""), "")).unwrap();
        suona(&mut m, 4.0);
        assert!(m.brusio_base > 0.0 && (m.brusio.guadagno.meta() - m.brusio_base).abs() < 1e-6, "il brusio del corridoio è quello della stanza di prima");
        assert!(m.re_rampa.meta() > 0.9, "la rampa è quella della stanza di prima");
    }

    #[test]
    fn il_filo_di_un_eco_e_in_programma_con_il_suo_profilo() {
        let (mut m, tx) = mondo_in("corridoio principale", "");
        tx.send(turno(&format!(r#"{{"stati": {}, "eventi": [{{"evento": "risuonata", "cosa": "pareti del corridoio"}}]}}"#, stati("corridoio principale", "", "")))).unwrap();
        suona(&mut m, 0.1);
        let voci = m.automazioni.iter().filter(|a| matches!(a.azione, Azione::Voce(_))).count();
        assert_eq!(voci, 4, "le pareti del corridoio hanno quattro fili");
        // la ricerca (il fruscio di sintonia) dura più di un secondo: i fili vengono dopo
        let primo = m.automazioni.iter().filter(|a| matches!(a.azione, Azione::Voce(_))).map(|a| a.tra).fold(f32::MAX, f32::min);
        assert!(primo > 1.0, "il primo filo parte dopo {primo} s, in mezzo alla ricerca");
    }
}
