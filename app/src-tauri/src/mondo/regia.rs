//! La regia del suono: dal turno del gioco al mondo sonoro (bibbia sonora, §2–§5).
//!
//! A ogni turno il gioco manda gli stati e gli eventi del ponte. La regia ne ricava:
//! - **la stanza** (stanze.rs) e la sua aria: il riverbero, il re, i fondi, il brusio,
//!   le piogge di eventi, gli strati che sono solo suoi, la superficie dei passi;
//! - **la scena del mix** (§2.2): la Santa Maria, il visore, il vuoto, il relitto, la
//!   protezione vitale, la fuga, l’ipossia, l’anticamera, la casa;
//! - **il suono di ogni evento** (§4): i passi da una stanza all’altra, il boccaporto, la
//!   porta interna, il primo contatto, i tagli, il groviglio, la Grande Porta, l’energia,
//!   il sonaglio, il clic armonioso, i finali…
//!
//! Tutto quello che dura (un fondo, un ronzio, il battito del seme) dipende dallo stato,
//! e si ricalcola a ogni turno (`applica`); quello che accade una volta sola dipende
//! dall’evento (`evento_gioco`). Un caricamento rimette lo stato senza suonare gli
//! eventi.

use serde_json::Value;

use super::ambienti::FormaRonzio;
use super::colpi::{self, Bus, Corpo, Tonfo, CLIC_ARMONIOSO};
use super::dsp::{db, Biquad, Scorrevole};
use super::musica_file::Pezzo;
use super::racconto;
use super::stanze::{self, Luogo, Speciale, Specie, Superficie};
use super::sintonia::{self, voce, Eco, Forma, Profilo, GIRO_DELL_ANELLO};
use super::stato::{EventoGioco, StatiGioco, TurnoSuono};
use super::voce::Voce;
use super::voci_nave::SFUMA;
use super::{
    Ambiente, Anello, Azione, Brano, Chiusura, Elenco, Evento, Mondo, Nave, LIV_BRUSIO, LIV_FILO, LIV_GEMITO, LIV_PASSI, LIV_POMPE, LIV_RE,
    LIV_RE_OSSA, LIV_RE_RAMPA, LIV_VENTILAZIONE, LIV_VENTOLA,
};

/// Le note dell’accordo della traduzione completa: il sol diesis delle creature, con la
/// sua quinta, su due ottave.
const ACCORDO: [f32; 4] = [103.826, 155.563, 207.652, 311.127];

/// Tutti gli eventi che il ponte può mandare (collaudo/eventi.py, la tabella), più il
/// caricamento: la regia li conosce tutti, quelli che suonano e quelli che per il suono
/// sono solo stato. La prova delle partite controlla che non ne arrivi uno sconosciuto.
pub const EVENTI_NOTI: [&str; 89] = [
    "accostamento", "altare", "ambra", "archivio_forzato", "archivio_saluta", "aria", "arpioni", "assestamento",
    "attrezzo", "bengala_acceso", "bengala_spento", "boccaporto", "brusio_cala", "caricamento", "casco_tolto",
    "cassetta", "cella", "chiave", "connessione", "crollo", "dialogo", "dialogo_fine", "discesa", "disco_liberato",
    "dispositivo_medico", "eco", "energia", "faro_basso", "faro_pieno", "finale", "fuga", "giuntura_tagliata",
    "giuntura_trovata", "grande_porta", "groviglio_desto", "groviglio_prende", "groviglio_sente", "incrinature",
    "inizio", "ipossia", "kit", "matrice", "nodo", "nota_reattore", "nota_riconosciuta", "pannello", "pareti_lampo",
    "porta_interna", "porta_tonda", "postazione", "primo_contatto", "protezione", "protezione_fine",
    "protezione_fuga", "racconto", "radio", "reattore_ascoltato", "reattore_toccato", "registro", "ricarica", "rientro",
    "ripresa", "risonanza", "risuonata", "risuonatore_lasciato", "risuonatore_preso", "risuonatore_staccato",
    "risuonatore_toccato", "scansione_lunga", "scatola_nera", "seme_lasciato", "seme_preso", "seme_spento",
    "sistema", "sonaglio", "stanza", "tacche", "taglio", "teca_serra", "traccia",
    "traduzione_completa", "varco_richiuso", "venature_spente", "venature_verdi", "vestizione", "voce_ascoltata", "voce_dei_nomi",
    "voce_taciuta",
    "voci",
];

/// I tempi della nascita della mappa stellare, in secondi dall’evento: quelli dell’animazione
/// (`app/src/gioco/momenti/mappa.ts`, `TEMPI`). Il suono la segue, e una prova (`app/prove/mappa.test.ts`)
/// tiene uguali i numeri. La struttura si accende, la luce sale sulla cupola, i tre soli, la rotta, il rientro.
const MAPPA_STELLA: f32 = 1.9;
const MAPPA_CIELO: f32 = 2.8;
const MAPPA_SOLI: [f32; 3] = [8.0, 8.7, 9.4];
const MAPPA_ROTTA: (f32, f32) = (10.9, 15.1);
const MAPPA_RITIRO: f32 = 17.5;

/// Quando entra la prima voce della nave di un’eco, dopo l’evento: dove entrava il filo sintetico
/// (1,2 s, e 0,4 di salita), come nell’ascolto approvato (documento 35, §7).
const VOCI_DOPO_ECO: f32 = 1.6;
/// Quando entra una registrazione che non è un’eco (lo scanner, l’ultima voce, «Deve.»): dopo il
/// lavoro dell’attrezzo o i passi.
const VOCI_DOPO: f32 = 1.2;
/// La voce dei nomi (§5.3): bassa, paziente, il ritmo di un elenco, e un tic del traduttore a ogni nome.
const VOCE_DEI_NOMI: Profilo = Profilo { shift: 60.0, ..voce(78.0, 0.7) };
const LIV_ELENCO: f32 = LIV_FILO + 2.0;
const PASSO_DEI_NOMI: f32 = 0.68;
/// Per chi si ferma ad ascoltarla: quando l’elenco finisce, e quando la voce «ne dice uno in più, più piano degli altri». Con la
/// voce di William seguono la sua presa (FU-024): la fine sta nella pausa prima di «Poi l’elenco finisce», il nome in quella
/// prima di «Il traduttore scrive la sua riga». Senza, i tempi sono quelli di chi legge.
pub(super) const NOMI_CON_WILLIAM: (f32, f32) = (racconto::SUBITO + 10.5, racconto::SUBITO + 18.9);
const NOMI_DA_SOLI: (f32, f32) = (8.5, 10.3);
/// Il nome in più, sempre lo stesso: con questo seme la voce sintetica comincia subito, dice tre sillabe in sei decimi di
/// secondo e poi tace. Con la voce dell’elenco, in quell’istante, capitava che prendesse fiato.
const SEME_DEL_NOME: u64 = 7365;
/// Chi si ferma la sente meglio: il brusio scende come per le echi, l’elenco sale un poco, e il nome in più sta sotto («più
/// piano degli altri»).
const BRUSIO_IN_ASCOLTO: f32 = -10.0;
const PIU_VICINA: f32 = 3.0;
const PIU_PIANO: f32 = -4.0;
/// Per quante mosse una voce interrotta si può ancora riascoltare con F2.
const MOSSE_DEL_RIASCOLTO: u8 = 3;

impl Mondo {
    // --------------------------------------------------------------------------------
    //  Il turno
    // --------------------------------------------------------------------------------

    /// Un turno del gioco: lo stato nuovo, la stanza, la scena, gli eventi.
    pub(super) fn turno(&mut self, t: TurnoSuono) {
        let sr = self.sr;
        let prima = std::mem::replace(&mut self.gioco, t.stati);
        let primo = !self.modo_gioco;
        self.modo_gioco = true;
        let ha = |nome: &str| t.eventi.iter().any(|e| e.evento == nome);
        let inizio = ha("inizio");
        // un momento che suona ancora (la mappa stellare) se ne va con il turno che viene dopo: chi gioca è
        // andato avanti. Con lui torna il fondo, che per il momento si era abbassato
        if self.colpi.iter().any(|c| c.momento) {
            self.momento_g.verso(0.0, 0.8, sr);
            self.automazioni.retain(|a| !matches!(a.azione, Azione::Fondo(..)));
            self.fondo_mul.verso(1.0, 1.5, sr);
        }
        self.sintonia_nel_turno = t.eventi.iter().any(|e| e.evento == "attrezzo" && e.attrezzo.as_deref() == Some("sintonizzatore"));
        // Chi gioca è andato avanti: le altre voci non parlano più sopra William, e non arrivano in un’altra stanza.
        // La loro fila si svuota, e quella che parla sfuma se adesso parla William o se la stanza è un’altra; se no
        // finisce la frase (l’autore, 1° gennaio 2027: «Tace, e si riascolta»; revisione 44, REG-1). La registrazione
        // del Piccolo, mentre si parla con lui, non si taglia («ascolto la registrazione fino in fondo»): è William
        // che aspetta la fine della domanda
        let altrove = self.gioco.stanza != prima.stanza;
        let racconta = self.racconto.accesa && t.eventi.iter().any(|e| e.evento == "racconto" && !e.prese.is_empty());
        let col_piccolo = self.anello.is_some_and(|a| a.registrato) && !altrove && StatiGioco::e(&self.gioco.dialogo, "eco");
        let sfuma = altrove || racconta;
        self.ricorda_interrotte(sfuma);
        self.voci_nave.avanti(sfuma && !col_piccolo);
        self.voci_radio.avanti(sfuma);
        if altrove {
            self.anello = None;
            // quello che la stanza di prima aveva in programma porta il suo volume: il brusio del primo contatto
            // spariva a chi entrava in fretta (revisione 44, REG-6)
            self.automazioni.retain(|a| !matches!(a.azione, Azione::Brusio(..) | Azione::Rampa(..) | Azione::Voce(..) | Azione::Filo(..) | Azione::Nome));
            self.elenco = None;
            self.filo_g.verso(0.0, SFUMA, sr);
        }
        if ha("dialogo") || ha("nodo") {
            self.piccolo_a_schermo = t.eventi.iter().any(|e| e.evento == "voci" && e.battute.iter().any(|b| b.starts_with("NV-08")));
            if let Some(a) = self.anello.as_mut().filter(|_| self.piccolo_a_schermo) {
                a.giri = 0;
            }
        }
        // le voci della nave che il ponte ha trovato a schermo (documento 35)
        self.voci_turno.clear();
        self.voci_ritardo = t.eventi.iter().filter(|e| e.evento == "voci").filter_map(|e| e.dopo).fold(VOCI_DOPO, f32::max);
        for e in t.eventi.iter().filter(|e| e.evento == "voci") {
            for b in &e.battute {
                if let Some(p) = Pezzo::della_battuta(b) {
                    if self.voci_turno.len() < self.voci_turno.capacity() {
                        self.voci_turno.push(p);
                    }
                }
            }
        }
        // una parte di servizio senza il suo file si lascia: non deve tenere ferme le voci della nave
        let voci = &self.voci_nave;
        self.voci_turno.retain(|p| !p.servizio() || voci.disponibili(&[*p]));
        // «ripresa»: un ANNULLA che riporta la partita a uno stato di prima, anche dopo un
        // finale (revisione 25, G2). Per il suono vale come un caricamento.
        let carica = primo || inizio || ha("caricamento") || ha("ripresa");
        // La partita lascia lo schermo (i titoli di coda dopo un finale, il menu): la pagina manda una stanza
        // vuota, senza eventi (`taciSuono` in app/src/gioco/suono.ts). Il mondo sfuma come ha sempre fatto, ma
        // quello che era programmato non deve più arrivare (revisione 37, M12: scegliendo «Titoli di coda» entro
        // quattordici secondi dal finale tornavano sotto i titoli la plancia del risveglio, a 12 s, e la musica
        // del finale, a 14 s, al posto della canzone dei titoli)
        let esce = !carica && self.gioco.stanza.is_empty() && t.eventi.is_empty();
        if inizio {
            self.musica.nuova_partita();
        }
        if carica || esce {
            self.dimentica_il_programmato();
            self.voci_ultime.svuota();
            self.voci_interrotte.svuota();
        }
        if carica {
            // una partita che comincia o si riprende: niente di quello che restava della fine
            self.casa = false;
            self.spento = false;
            self.stiva_viva = false;
            self.ventola_spenta = false;
            self.ventola.giri = Scorrevole::nuovo(1.0);
            self.fiato.riprendi();
            // la voce registrata dell’Anziano non continua sopra la stanza caricata (revisione 37, M13)
            self.musica.taci_voce(0.3);
            // l’urto dell’aggancio non c’è appena stato: i ganci della stiva non tintinnano per quello di prima
            self.t_aggancio = 1e9;
            self.ingresso = Scorrevole::nuovo(0.0);
            self.ingresso.verso(1.0, if inizio { 3.0 } else { 1.5 }, sr);
        }

        // la voce di William (documento 41): un turno nuovo la fa tacere di colpo; le sue prese, se ce ne sono,
        // partono con il testo (la prima della partita, quando l’intro si è aperta sulla plancia)
        if carica {
            self.racconto.dimentica();
        }
        let (mut prima_w, mut poi_w) = ([Pezzo::Wi(0); 16], [racconto::Poi { presa: Pezzo::Wi(0), asciutte: 0, nave: 0, anziano: 0 }; 16]);
        let (mut n_prima, mut n_poi) = (0, 0);
        for e in t.eventi.iter().filter(|e| e.evento == "racconto") {
            for p in e.prese.iter().filter_map(|s| Pezzo::della_presa(s)) {
                if n_prima < prima_w.len() {
                    prima_w[n_prima] = p;
                    n_prima += 1;
                }
            }
            // ogni presa «poi» con quante voci asciutte, quante battute della nave e di servizio e quante frasi
            // dell’Anziano stanno prima di lei (documento 41, §5)
            for (i, s) in e.poi.iter().enumerate() {
                if let Some(p) = Pezzo::della_presa(s)
                    && n_poi < poi_w.len()
                {
                    let quante = |v: &[u8]| v.get(i).copied().unwrap_or(0);
                    poi_w[n_poi] = racconto::Poi { presa: p, asciutte: quante(&e.dopo_voci), nave: quante(&e.dopo_nave), anziano: quante(&e.dopo_anziano) };
                    n_poi += 1;
                }
            }
        }
        let ritardo = if inizio { racconto::ALL_INIZIO } else { racconto::SUBITO };
        self.racconto.turno(&prima_w[..n_prima], &poi_w[..n_poi], ritardo);
        if col_piccolo {
            self.racconto.dopo_chi_parla();
        }
        self.ricorda_il_turno(&t.eventi, &prima_w[..n_prima], &poi_w[..n_poi]);

        // la stanza
        let nuova = stanze::stanza(&self.gioco.stanza);
        let cambia = nuova.map(|s| s.id) != self.stanza.map(|s| s.id);
        // A un caricamento non si arriva da nessuna parte, nemmeno se la stanza ha lo stesso nome di quella di
        // prima: il re sullo scafo è quello di chi ci sta, non quello di chi esce adesso dal boccaporto (revisione
        // 37, M13: la discesa programmata si perdeva con il caricamento, e il re restava pieno per tutto lo scafo)
        if cambia || carica {
            let da = if carica { None } else { self.stanza.map(|s| s.id) };
            if cambia {
                self.stanza = nuova;
                self.t_stanza = 0.0;
                self.cuore.g.verso(0.0, 1.0, sr);
                self.acufene.g.verso(0.0, 1.0, sr);
            }
            // il re della rampa: sullo scafo si sente solo vicino al boccaporto
            match (da, nuova.map(|s| s.id)) {
                (_, Some("scafo")) if self.gioco.in_fuga() => {
                    // nella fuga, dal varco verso casa: il re torna nelle ossa piano
                    self.re_rampa = Scorrevole::nuovo(0.0);
                    self.re_rampa.verso(1.0, 8.0, sr);
                }
                (Some("stiva"), Some("scafo")) => {
                    self.re_rampa = Scorrevole::nuovo(1.0);
                    self.dopo(5.0, Azione::Rampa(0.0, 6.0));
                }
                (_, Some("scafo")) => self.re_rampa = Scorrevole::nuovo(0.3),
                _ => self.re_rampa.verso(1.0, 1.0, sr),
            }
        }

        // la tuta: vera subito, tranne quando la si indossa (il casco si blocca dopo tre secondi)
        if self.gioco.tuta != self.tuta {
            if ha("vestizione") && !carica {
                self.dopo(3.0, Azione::Tuta);
            } else {
                self.tuta = self.gioco.tuta;
            }
        }
        self.nave = match self.gioco.aggancio.as_deref() {
            Some("accostato") => Nave::Accostata,
            Some("fatto") => Nave::Agganciata,
            _ => Nave::Libera,
        };
        if carica {
            if let Some(a) = self.gioco.aria {
                self.aria = a;
                self.fiato.aria = a;
            }
            self.protezione = self.gioco.protezione;
            self.protezione_eff = self.protezione;
            self.aggiorna_ipossia();
        } else if self.gioco.protezione != self.protezione {
            self.cambia_protezione(self.gioco.protezione, true);
        }

        let passaggio = if carica {
            1.5
        } else if ha("boccaporto") {
            7.0
        } else if ha("rientro") {
            4.0
        } else if ha("discesa") {
            1.5
        } else if ha("porta_interna") {
            3.0
        } else {
            2.5
        };
        self.applica(passaggio);
        // la membrana dell’interfaccia (§5.8): cresce al primo contatto, e in una partita
        // che si riprende c’è già tutta
        self.aggiorna_membrana(carica);
        self.musica_del_turno(&prima, carica);

        self.voce_dei_nomi();
        if carica {
            self.voci_turno.clear();
            return;
        }
        let taglio = ha("taglio");
        for e in &t.eventi {
            self.evento_gioco(e, &prima, taglio);
        }
        self.registrazioni();
    }

    /// Quello che era programmato per dopo non arriva più: una partita che si carica, un «annulla» che la
    /// riporta indietro, il gioco che lascia lo schermo (revisione 37, M12 e M13). Le cose rimandate (la plancia
    /// del risveglio e la musica di un finale, il brusio che torna), i colpi che aspettavano il loro ritardo (il
    /// crollo e la nave che sale di «Due lettere», i tic del traduttore: quelli che suonano già finiscono la
    /// loro coda), le voci in fila e l’anello del Piccolo. E quello che le cose rimandate avrebbero rimesso a
    /// posto, perché non resti a metà: la radio della plancia, i fondi abbassati, il re toccato, il fiato in
    /// ascolto, il filo.
    pub(super) fn dimentica_il_programmato(&mut self) {
        let sr = self.sr;
        self.automazioni.clear();
        self.colpi.retain(|c| !c.in_attesa());
        self.anello = None;
        self.elenco = None;
        self.voci_nave.tace(0.3);
        self.voci_radio.tace(0.3);
        self.dopo_le_voci = super::DopoLeVoci::default();
        self.radio_accesa = false;
        self.fondi_mul.verso(1.0, 0.5, sr);
        self.fondo_mul.verso(1.0, 0.5, sr);
        self.re_tocco.verso(1.0, 0.5, sr);
        self.fiato.ascolto = false;
        self.filo_g.verso(0.0, 0.3, sr);
    }

    /// La nascita della mappa stellare (documento 30, §9.4; l’autore, 11 novembre 2026: «andrebbe sonorizzato
    /// in modo delicato […] quando si crea l’immagine, il viaggio»). Niente che brilla o tintinna: poche note
    /// tenute, piano, e il silenzio fra l’una e l’altra.
    /// - **le postazioni**: niente, come dice il testo;
    /// - **l’immagine**: l’accordo delle creature (il sol diesis con la sua quinta, su due ottave), una nota
    ///   alla volta dal basso, mentre la struttura si accende e la luce sale sulla cupola;
    /// - **i tre soli**: le tre note del clic armonioso, lente, una per sole, a sinistra dove sta l’ammasso;
    /// - **il viaggio**: una nota sola che parte dal loro sol diesis e scende attraverso il vuoto, da
    ///   sinistra a destra, fino al re (la nota della Santa Maria: casa); a ogni segnavia lascia un punto,
    ///   un’ottava sopra;
    /// - **il nostro sole**: la nota del viaggio, arrivata, resta e si perde piano; intorno le affiorano la sua
    ///   quinta e la sua ottava sotto.
    fn mappa_stellare(&mut self) {
        let sr = self.sr;
        // se un momento di prima suonava ancora, il suo posto lo prende questo
        self.colpi.retain(|c| !c.momento);
        self.momento_g = Scorrevole::nuovo(1.0);

        // l’immagine: l’accordo tace prima che il viaggio parta
        let fine = MAPPA_ROTTA.0 - 0.3;
        let entrate = [MAPPA_STELLA, MAPPA_CIELO, MAPPA_CIELO + 1.2, MAPPA_CIELO + 2.4];
        let livelli = [-32.0, -34.0, -35.0, -38.0];
        let posti = [-0.15, 0.2, -0.3, 0.3];
        for (k, f) in ACCORDO.into_iter().enumerate() {
            let c = colpi::alone(f, fine - entrate[k], 2.6, 2.4, sr);
            self.suona_momento(c, livelli[k], posti[k], entrate[k]);
        }

        // i tre soli
        for (k, f) in CLIC_ARMONIOSO.into_iter().enumerate() {
            self.suona_momento(colpi::nota(f, 3.2, sr), -30.0, -0.5 + 0.08 * k as f32, MAPPA_SOLI[k]);
        }

        // il viaggio: dal loro sol diesis al re di casa
        let (parte, arriva) = MAPPA_ROTTA;
        let corsa = arriva - parte;
        let (sol, re) = (CLIC_ARMONIOSO[0], 4.0 * super::re::RE as f32);
        let (da, a) = (-0.5, 0.45);
        // arrivata, la nota resta: è lei il nostro sole, e si perde in più di quattro secondi
        self.suona_momento_che_va(colpi::viaggio(sol, re, corsa, 4.4, sr), -30.5, da, a, corsa, parte);
        // i sei segnavia: la mappa li segna quando il tratto ci arriva (il tratto va piano all’inizio e alla
        // fine: 3x² − 2x³, e qui serve x)
        for n in 1..=6 {
            let u = n as f32 / 7.0;
            let x = 0.5 - ((1.0 - 2.0 * u).asin() / 3.0).sin();
            let f = 2.0 * sol * (re / sol).powf(u);
            self.suona_momento(colpi::nota(f, 1.4, sr), -40.0, da + (a - da) * x, parte + corsa * x);
        }

        // il nostro sole: intorno alla nota arrivata affiorano la sua quinta e la sua ottava sotto
        self.suona_momento(colpi::alone(re * 1.5, 3.8, 0.7, 3.0, sr), -34.0, a - 0.1, arriva + 0.3);
        self.suona_momento(colpi::alone(re * 0.5, 4.4, 0.8, 3.4, sr), -31.0, 0.2, arriva);
    }

    /// Le voci della nave rimaste nel turno, che nessuna eco ha preso: le registrazioni dello
    /// scanner, l’ultima voce, «Deve.» accanto alla nicchia, il «Dormi» del Navarca; e la voce di
    /// servizio (documento 35, §11), nell’ordine in cui le cose stanno a schermo. In fila, dopo
    /// quelle che suonano già. Il giro del Piccolo no: lo fa l’anello, che segue il dialogo.
    fn registrazioni(&mut self) {
        self.asciutte();
        self.voci_turno.retain(|p| !matches!(p, Pezzo::Nv08 | Pezzo::Nv08b));
        if !self.voci_turno.is_empty() && self.voci_nave.disponibili(&self.voci_turno) {
            let battute = std::mem::take(&mut self.voci_turno);
            // la tuta che legge l’aria viene dopo la prima domanda del Piccolo, come nel testo
            let col_piccolo = self.anello.is_some_and(|a| a.registrato && a.giri == 0);
            let ritardo = if col_piccolo { self.voci_ritardo.max(VOCI_DOPO_ECO + 0.5) } else { self.voci_ritardo };
            self.voci_nave.in_fila(&battute, ritardo);
            // il fiato trattenuto è per le voci della nave, non per la tuta
            if battute.iter().any(|p| !p.servizio()) {
                self.fiato.ascolto = true;
                self.dopo_le_voci.ascolto = true;
            }
            self.voci_turno = battute;
        }
        self.voci_turno.clear();
    }

    /// Le voci asciutte del turno. Yusuf: dalla radio di plancia nel dialogo, mezzo secondo dopo lo schiocco
    /// della linea; nella fuga dal canale della Santa Maria che la tuta aggancia. La scatola nera di L.V.: dopo il
    /// cavo innestato. Come per l’Anziano, una battuta nuova prende il posto di quella che stava ancora parlando.
    fn asciutte(&mut self) {
        let mut yu = [Pezzo::Yu06; 6];
        let mut n = 0;
        for p in &self.voci_turno {
            if p.asciutta() && n < yu.len() {
                yu[n] = *p;
                n += 1;
            }
        }
        self.voci_turno.retain(|p| !p.asciutta());
        if n == 0 || !self.voci_radio.disponibili(&yu[..n]) {
            return;
        }
        let ritardo = if StatiGioco::e(&self.gioco.dialogo, "yusuf") { 0.5 } else { VOCI_DOPO };
        self.voci_radio.sostituisci(&yu[..n], ritardo, 0.3);
    }

    /// Chi gioca va avanti: quello che le altre voci non hanno finito di dire si mette da parte, con il racconto di
    /// William che ci stava in mezzo, e F2 lo riprende dalla voce interrotta, da capo. La voce di servizio da sola no:
    /// una cifra dell’aria saltata non vale un riascolto. Dell’Anziano si tiene la battuta intera. Chi non le
    /// riascolta entro `MOSSE_DEL_RIASCOLTO` non le vuole più: F2 torna a ridire il turno.
    fn ricorda_interrotte(&mut self, sfuma: bool) {
        let v = &mut self.voci_interrotte;
        if self.musica.voce_attiva() && self.voci_ultime.anziano.is_some() {
            v.come(&self.voci_ultime);
        } else if self.voci_nave.resto(sfuma).any(|p| !p.servizio()) || self.voci_radio.resto(sfuma).next().is_some() {
            v.svuota();
            super::metti(&mut v.nave, self.voci_nave.resto(sfuma));
            super::metti(&mut v.radio, self.voci_radio.resto(sfuma));
            let (prese, poi) = self.racconto.resto();
            super::metti(&mut v.prese, prese);
            // le battute già dette non si contano più
            let (asciutte, nave) = (self.voci_radio.contate().0, self.voci_nave.contate().1);
            super::metti(&mut v.poi, poi.iter().map(|p| racconto::Poi { asciutte: p.asciutte.saturating_sub(asciutte), nave: p.nave.saturating_sub(nave), ..*p }));
        } else {
            v.mosse = v.mosse.saturating_sub(1);
            if v.mosse == 0 {
                v.svuota();
            }
            return;
        }
        v.mosse = MOSSE_DEL_RIASCOLTO;
        self.interrotte_ridette = false;
    }

    /// Le voci del turno, com’erano nel testo: F2 le ridice. Un turno senza voci lascia quelle di prima.
    fn ricorda_il_turno(&mut self, eventi: &[EventoGioco], prese: &[Pezzo], poi: &[racconto::Poi]) {
        // finito il colloquio, l’Anziano non c’è più: non si ridice niente di suo
        if eventi.iter().any(|e| e.evento == "dialogo_fine" && e.con.as_deref() == Some("anziano")) {
            self.voci_ultime.svuota();
            self.voci_interrotte.svuota();
        }
        let anziano = eventi.iter().filter(|e| e.con.as_deref() == Some("anziano")).find_map(|e| e.voce.as_deref().and_then(Pezzo::della_voce));
        let del_piccolo = |p: &Pezzo| matches!(p, Pezzo::Nv08 | Pezzo::Nv08b);
        if prese.is_empty() && poi.is_empty() && anziano.is_none() && self.voci_turno.iter().all(del_piccolo) {
            return;
        }
        let v = &mut self.voci_ultime;
        v.svuota();
        super::metti(&mut v.prese, prese.iter().copied());
        super::metti(&mut v.poi, poi.iter().copied());
        super::metti(&mut v.nave, self.voci_turno.iter().copied().filter(|p| !p.asciutta() && !del_piccolo(p)));
        super::metti(&mut v.radio, self.voci_turno.iter().copied().filter(|p| p.asciutta()));
        v.anziano = anziano;
    }

    /// F2, e il pulsante «ridici»: le voci da capo, nell’ordine del testo, senza togliere aria. Prima quelle che chi
    /// gioca ha interrotto andando avanti, dalla voce interrotta; premuto ancora, quelle dell’ultimo turno; e così via.
    pub(super) fn ridici(&mut self) {
        let interrotte = !self.voci_interrotte.vuote() && (!self.interrotte_ridette || self.voci_ultime.vuote());
        let v = std::mem::take(if interrotte { &mut self.voci_interrotte } else { &mut self.voci_ultime });
        if !v.vuote() {
            self.riparti(&v);
        }
        *(if interrotte { &mut self.voci_interrotte } else { &mut self.voci_ultime }) = v;
        self.interrotte_ridette = interrotte;
    }

    /// Chi sta parlando tace, e queste voci ripartono.
    fn riparti(&mut self, v: &super::VociDelTurno) {
        let ritardo = if self.si_parla() { SFUMA + 0.1 } else { racconto::SUBITO };
        self.racconto.zitto();
        self.racconto.turno(&v.prese, &v.poi, ritardo);
        self.voci_radio.tace(SFUMA);
        if !v.radio.is_empty() && self.voci_radio.disponibili(&v.radio) {
            self.voci_radio.sostituisci(&v.radio, ritardo, SFUMA);
        }
        // le voci della nave passano dalla cuffia della tuta: fuori dal relitto non si sentono, e non tengono fermo nessuno
        let si_sentono = self.w_voci.meta() > 0.0 || v.nave.iter().all(|p| p.servizio());
        self.voci_nave.tace(SFUMA);
        if !v.nave.is_empty() && si_sentono && self.voci_nave.disponibili(&v.nave) {
            self.voci_nave.sostituisci(&v.nave, ritardo, SFUMA);
            if v.nave.iter().any(|p| !p.servizio()) {
                // come la prima volta: il fiato si trattiene, e il brusio scende finché parlano
                self.fiato.ascolto = true;
                self.dopo_le_voci.ascolto = true;
                if self.brusio_base > 0.0 {
                    self.brusio.guadagno.verso(self.brusio_base * db(-10.0), 0.8, self.sr);
                    self.dopo_le_voci.brusio = true;
                }
            }
        }
        if self.musica.voce_attiva() {
            self.musica.taci_voce(SFUMA);
        }
        if let Some(p) = v.anziano.filter(|_| StatiGioco::e(&self.gioco.dialogo, "anziano")) {
            self.musica.ridici_voce(p, ritardo);
        }
    }

    /// Il pulsante «basta»: chiunque stia parlando tace, e quello che aspettava non arriva più (con «ridici» torna). La
    /// domanda del Piccolo no: gira finché non le si risponde.
    pub(super) fn basta(&mut self) {
        self.racconto.zitto();
        if self.voci_nave.fila_in_corso() {
            self.voci_nave.tace(SFUMA);
        }
        self.voci_radio.tace(SFUMA);
        self.musica.taci_voce(SFUMA);
    }

    /// Il tempo delle voci della nave; e quando tacciono, quello che le aspettava.
    pub(super) fn passo_voci_nave(&mut self, dt: f32) {
        // le file non si parlano sopra: quella che ha un’altra voce in corso aspetta che finisca. William racconta
        // per primo (documento 41): le altre aspettano lui; le sue prese che nel testo vengono dopo una voce
        // aspettano lei
        let william = self.racconto.occupato();
        let anziano = self.musica.voce_viva();
        let nave = self.voci_nave.viva();
        // la presa di William che nel testo sta fra due frasi di Yusuf: finita la prima, la radio cede a lui
        self.voci_radio.passo_con(dt, nave || william || anziano, self.racconto.soglia(), None);
        let radio = self.voci_radio.viva();
        // e quella che sta fra due battute della nave o di servizio (il computer di bordo nella scansione lunga, le
        // voci nel coro delle gole): finita quella che la precede, la fila cede a lui
        self.voci_nave.passo_con(dt, radio || william || anziano, None, self.racconto.soglia_nave());
        // l’Anziano parla per ultimo fra chi, nel suo turno, viene prima di lui nel testo: William, e la tuta che legge
        // l’aria al congedo (il collaudo controlla che le voci di servizio, nelle sue battute, stiano sempre prima di
        // lui). Dove William racconta in mezzo alla sua battuta, si ferma e gli lascia il posto
        self.musica.passo_voce(dt, william || radio || self.voci_nave.occupate(), self.racconto.soglia_anziano());
        // «La domanda gira ancora una volta», e poi non ricomincia: la mezza domanda che il Piccolo deve ancora dire sta fuori
        // dalla fila, e la seconda parte di William l’aspetta (revisione 44, VOC-3)
        let mezza_domanda = self.anello.is_some_and(|a| a.registrato && a.chiudi == Some(Chiusura::UnGiroAncora));
        let altri = self.voci_nave.viva() || self.voci_radio.viva() || self.musica.voce_viva() || (mezza_domanda && !self.racconto.occupato());
        self.racconto.passo(dt, altri, self.voci_radio.finite(), self.voci_nave.finite_turno(), self.musica.voce_dette());
        if self.voci_nave.nave_occupate() || self.anello.is_some() {
            return;
        }
        let d = std::mem::take(&mut self.dopo_le_voci);
        if d.brusio && self.brusio_base > 0.0 {
            self.dopo(1.0, Azione::Brusio(self.brusio_base, 2.5));
        }
        if d.ascolto {
            self.dopo(1.0, Azione::Ascolto(false));
        }
        if d.fruscio {
            // «Resta il fruscio della registrazione»
            let c = colpi::fruscio_registrazione(self.sr);
            self.suona_in(super::Canale::Voci, c, Bus::Em, -30.0, 0.0, 0.3);
        }
    }

    /// La musica che dipende dallo stato (documento 21): una partita che comincia o si
    /// riprende la azzera (o, se si riprende nel mezzo del colloquio con l’Anziano, la
    /// riaccende sul suo nodo); la soglia di un atto ha il suo brano.
    fn musica_del_turno(&mut self, prima: &StatiGioco, carica: bool) {
        if carica {
            if StatiGioco::e(&self.gioco.dialogo, "anziano") {
                let nodo = self.gioco.nodo.clone().unwrap_or_else(|| "benvenuto".to_string());
                // nel mezzo del colloquio: niente canto, e la battuta resta scritta
                self.musica.anziano_entra(&nodo, None, false);
            } else {
                self.musica.avvia(Brano::Silenzio);
            }
            return;
        }
        if prima.atto > 0
            && self.gioco.atto > prima.atto
            && let Some(b) = Brano::dell_atto(self.gioco.atto)
        {
            self.musica.avvia(b);
        }
    }

    /// Il mondo di adesso: la camera di compensazione è vuota finché la porta interna
    /// non si apre.
    pub(super) fn luogo(&self) -> Luogo {
        match self.stanza.map(|s| s.luogo) {
            Some(Luogo::Camera) => {
                if StatiGioco::e(&self.gioco.porta_interna, "aperta") {
                    Luogo::Relitto
                } else {
                    Luogo::Vuoto
                }
            }
            Some(l) => l,
            None => Luogo::SantaMaria,
        }
    }

    // --------------------------------------------------------------------------------
    //  Lo stato: la scena, la stanza, gli strati che durano
    // --------------------------------------------------------------------------------

    /// Ricava dallo stato tutto quello che dura, e ci va in `t` secondi.
    pub(super) fn applica(&mut self, t: f32) {
        let sr = self.sr;
        let s = self.stanza;
        let id = s.map(|s| s.id).unwrap_or("");
        let luogo = self.luogo();
        let tuta = self.tuta && !self.casa;
        let fuga = self.gioco.in_fuga();
        let p = self.protezione_eff && tuta;
        let muto = s.is_none() || self.spento;
        let ha = |sp: Speciale| s.is_some_and(|s| s.speciali.contains(&sp));
        let g = &self.gioco;
        let energia = g.energia_ripristinata();
        let bengala = StatiGioco::e(&g.bengala, "acceso");
        let relitto = luogo == Luogo::Relitto;

        // ---- le strade (§2.2)
        let (aria, guscio, cuffia, em, casco, ossa, fruscio) = if muto {
            (0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0)
        } else if self.casa {
            (1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0)
        } else {
            match luogo {
                Luogo::SantaMaria if tuta => (0.0, 1.0, 0.0, 0.0, 1.0, 1.0, 0.0),
                Luogo::SantaMaria => (1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0),
                Luogo::Vuoto => (0.0, 0.0, 0.0, 0.0, 1.0, 1.0, if p { 0.0 } else { 1.0 }),
                _ if p => (0.0, 1.0, 0.0, 0.0, 1.0, 1.0, 0.0),
                _ => (0.0, db(-8.0), 1.0, 1.0, 1.0, 1.0, 1.0),
            }
        };
        let ossa = ossa * if fuga && luogo != Luogo::SantaMaria { db(6.0) } else { 1.0 };
        self.w_aria.verso(aria, t, sr);
        self.w_guscio.verso(guscio, t, sr);
        self.w_cuffia.verso(cuffia, t, sr);
        self.w_em.verso(em, t, sr);
        self.w_voci.verso(if !muto && !self.casa && luogo == Luogo::Relitto { 1.0 } else { 0.0 }, t, sr);
        self.w_casco.verso(casco, t, sr);
        self.w_ossa.verso(ossa, t, sr);
        self.w_fruscio.verso(fruscio, t, sr);
        self.asciutto.verso(if id == "anticamera" { 1.0 } else { 0.0 }, t, sr);
        // con la protezione vitale il fiato si fa più vicino
        self.fiato_g.verso(if p { db(2.0) } else { 1.0 }, t.min(1.2), sr);
        if !self.fiato_morente() {
            self.fiato.acceso = tuta && !muto;
        }
        self.fiato.sforzo = fuga && !muto;
        let ventola = tuta && !muto && !self.ventola_spenta;
        if !self.ventola_spenta {
            self.ventola.g.verso(if ventola { db(LIV_VENTOLA) } else { 0.0 }, t, sr);
        }

        // ---- la stanza: la sua aria
        match s {
            Some(st) if !muto => {
                let (rb, ra, umido, dim) = st.riverbero;
                let umido = if luogo == Luogo::Vuoto { 0.0 } else { umido };
                self.riverbero.stanza(rb, ra, umido, dim, t);
            }
            _ => self.riverbero.stanza(0.5, 0.3, 0.0, 1.0, t),
        }

        // ---- il re
        let (mut re_a, mut re_o, mut taglio) = match s.and_then(|s| s.re) {
            Some(r) => (r.aria.map(|x| db(LIV_RE + x)).unwrap_or(0.0), r.ossa.map(|x| db(LIV_RE_OSSA + x)).unwrap_or(0.0), r.taglio),
            None => (0.0, 0.0, 180.0),
        };
        if id == "scafo" {
            re_o = db(LIV_RE_RAMPA);
        }
        if self.casa {
            // il casco tolto: «l’aria piena, il re pieno»
            re_a = db(LIV_RE + 2.0);
            re_o = db(LIV_RE_OSSA);
            taglio = 600.0;
        }
        if self.nave != Nave::Libera {
            re_a *= db(-6.0);
            re_o *= db(-6.0);
        }
        if muto {
            re_a = 0.0;
            re_o = 0.0;
        }
        self.re.g.verso(if re_a + re_o > 0.0 { 1.0 } else { 0.0 }, t, sr);
        self.re_aria.verso(re_a, t, sr);
        self.re_ossa.verso(re_o, t, sr);
        self.re_taglio.verso(taglio, t, sr);
        // «Il reattore abbassa il suo lamento»: meno armonici alti, l’altezza ferma
        self.re.alti.verso(if self.nave == Nave::Libera { 1.0 } else { db(-12.0) }, 4.0, sr);
        // agganciata, «ogni minuto così costa reattore»: i battimenti si stringono
        self.re.scarto.verso(if self.nave == Nave::Agganciata { 0.2 } else { 0.11 }, 6.0, sr);
        // la nota riconosciuta: il re risuona in due, l’ottavo armonico un poco più forte
        self.re.ottavo.verso(if StatiGioco::e(&g.nota, "riconosciuta") { 1.0 } else { 0.0 }, 3.0, sr);

        // ---- i fondi della Santa Maria
        match s.and_then(|s| s.ventilazione) {
            Some((d, griglia)) if !muto => {
                self.ventilazione.g.verso(db(LIV_VENTILAZIONE + d), t, sr);
                self.ventilazione.griglia_g = griglia;
            }
            _ => self.ventilazione.g.verso(0.0, t, sr),
        }
        match s.and_then(|s| s.pompe) {
            Some((d, taglio)) if !muto => {
                self.pompe.g.verso(db(LIV_POMPE + d), t, sr);
                self.pompe_taglio.verso(taglio, t, sr);
            }
            _ => self.pompe.g.verso(0.0, t, sr),
        }

        // ---- il fondo del relitto: l’aria ferma
        match s.and_then(|s| s.fondo) {
            Some(f) if !muto && luogo != Luogo::Vuoto => {
                // la teca aperta: «anche il fondo della cuffia scende di 6 dB»
                let liv = f.livello - if id == "serra morente" && StatiGioco::e(&g.teca, "svuotata") { 6.0 } else { 0.0 };
                self.fondo.imposta(f.taglio, f.respiro, t);
                self.fondo.g.verso(db(liv), t, sr);
            }
            _ => self.fondo.g.verso(0.0, t, sr),
        }

        // ---- il brusio (§5.2)
        let incastrato = StatiGioco::e(&g.risuonatore, "incastrato");
        let (quanti, livello, via, lato) = if muto || p {
            (0.0, None, Bus::Em, 0.0)
        } else if self.stiva_viva {
            // la fine, con il risuonatore: «un brusio che viene da giù, dalla stiva»
            (12.0, Some(LIV_BRUSIO - 10.0), Bus::Esterno, 0.0)
        } else if g.risuonatore_con_te {
            // il risuonatore portato: dalla mano, un poco a destra, in ogni stanza
            let via = if self.casa || (luogo == Luogo::SantaMaria && !tuta) { Bus::Esterno } else { Bus::Em };
            (40.0, Some(LIV_BRUSIO + 6.0), via, 0.35)
        } else if relitto {
            match s.and_then(|s| s.brusio) {
                // staccato il risuonatore, nel vestibolo resta solo la gola
                Some(_) if id == "vestibolo delle gole" && !incastrato => (10.0, Some(LIV_BRUSIO - 4.0), Bus::Em, -0.2),
                Some((n, d)) => (n, Some(LIV_BRUSIO + d), Bus::Em, 0.0),
                None => (0.0, None, Bus::Em, 0.0),
            }
        } else {
            (0.0, None, Bus::Em, 0.0)
        };
        self.brusio_base = livello.map(db).unwrap_or(0.0);
        self.brusio_quanti = quanti;
        if quanti > 0.0 {
            self.brusio_via = via;
            self.brusio.quanti.verso(quanti, t, sr);
            self.brusio.guadagno.verso(self.brusio_base, t, sr);
            self.brusio.lato.verso(lato, t, sr);
        } else if !self.radio_accesa {
            self.brusio.guadagno.verso(0.0, t.min(1.0), sr);
            self.brusio.quanti.verso(0.0, t, sr);
        }
        // la radio agganciata, in plancia: «un fruscio che non è statica», a tratti
        if self.nave == Nave::Agganciata && id == "plancia" && !muto && quanti == 0.0 {
            if self.t_radio > 1e8 {
                self.t_radio = 6.0;
            }
        } else {
            self.t_radio = 1e9;
        }

        // ---- gli strati che sono solo di qualche stanza
        self.toppe.g.verso(if ha(Speciale::Toppe) && !muto { db(-8.0) } else { 0.0 }, t, sr);

        // il groviglio: segue il faro, il bengala, l’energia, la fuga (§3.9, §5.6)
        let gr = &mut self.groviglio;
        if muto {
            gr.g.verso(0.0, t, sr);
        } else if ha(Speciale::Groviglio) {
            let (densita, vicino, centro, larghezza, frusta, liv, tv) = if StatiGioco::e(&g.groviglio, "desto") {
                (14.0, 0.9, 0.0, 1.0, 0.75, -2.0, 2.0)
            } else if bengala {
                // tutto il groviglio va verso il finto sole: la strada libera intorno a te
                (16.0, 0.45, 0.0, 0.25, 0.1, -4.0, 3.0)
            } else if energia {
                // il campo regge a tratti: dove passa, il groviglio si piega e tace
                (2.5, 0.3, 0.0, 1.0, 0.0, -8.0, 3.0)
            } else if StatiGioco::e(&g.minaccia, "vicina") {
                (10.0, 0.85, 0.0, 0.9, 0.2, -2.0, 3.0)
            } else if StatiGioco::e(&g.faro, "pieno") {
                // sente la luce e viene verso di te, piano
                (6.0, 0.7, 0.0, 0.9, 0.05, -4.0, 25.0)
            } else {
                // «si è fermato a mezz’aria e cerca»: fruscii radi, lenti, che girano
                (3.0, 0.3, 0.0, 1.0, 0.0, -6.0, 4.0)
            };
            gr.densita.verso(densita, t, sr);
            gr.vicino.verso(vicino, tv, sr);
            gr.centro.verso(centro, 3.0, sr);
            gr.larghezza.verso(larghezza, 3.0, sr);
            gr.frusta.verso(frusta, t, sr);
            gr.g.verso(db(liv), t, sr);
        } else if ha(Speciale::GroviglioLontano) {
            // di là dalla parete est, verso il calore del vivaio
            gr.densita.verso(3.0, t, sr);
            gr.vicino.verso(0.12, t, sr);
            gr.centro.verso(0.75, t, sr);
            gr.larghezza.verso(0.15, t, sr);
            gr.frusta.verso(0.0, t, sr);
            gr.g.verso(db(-10.0), t, sr);
        } else if ha(Speciale::GroviglioInFondo) {
            // «In fondo, a ovest, sento un fruscio che conosco»
            gr.densita.verso(4.0, t, sr);
            gr.vicino.verso(0.25, t, sr);
            gr.centro.verso(-0.7, t, sr);
            gr.larghezza.verso(0.2, t, sr);
            gr.frusta.verso(0.3, t, sr);
            gr.g.verso(db(-8.0), t, sr);
        } else {
            gr.g.verso(0.0, t, sr);
        }

        // i soffi d’aria: il germinatoio che respira, il filo d’aria nel tubo, le canne
        let (cfg, banda, q, liv) = if ha(Speciale::Germinatoio) {
            (1, (180.0, 420.0), 2.5, -8.0)
        } else if ha(Speciale::VentoTubo) {
            (2, (350.0, 1100.0), 7.0, -16.0)
        } else if ha(Speciale::VentoCanne) {
            (3, (900.0, 2600.0), 9.0, -20.0)
        } else {
            (0, (400.0, 900.0), 4.0, -60.0)
        };
        if cfg != 0 && cfg != self.vento_cfg {
            self.vento.imposta(banda, q);
            self.vento_cfg = cfg;
        }
        self.vento.g.verso(if cfg != 0 && !muto { db(liv) } else { 0.0 }, t, sr);

        // i crepitii: le scintille del proiettore rotto, la statica, la polvere che cade
        let disco_libero = StatiGioco::e(&g.disco, "staccato");
        let (cfg, liv, casco_bus) = if ha(Speciale::Scintille) && !disco_libero {
            (1, -14.0, false)
        } else if ha(Speciale::Statica) {
            (2, -24.0, true)
        } else if ha(Speciale::Tremito) {
            (3, -28.0, false)
        } else {
            (0, -60.0, false)
        };
        if cfg != 0 && cfg != self.crepitio_cfg {
            match cfg {
                1 => self.crepitio.imposta(16.0, 0.9, [1900.0, 3300.0, 5200.0], 0.02, 2500.0, sr),
                2 => self.crepitio.imposta(7.0, 0.6, [3200.0, 5600.0, 8100.0], 0.004, 3000.0, sr),
                _ => self.crepitio.imposta(70.0, 0.5, [3100.0, 4700.0, 6500.0], 0.003, 2500.0, sr),
            }
            self.crepitio_cfg = cfg;
        }
        if cfg != 0 {
            self.crepitio_casco = casco_bus;
        }
        self.crepitio.g.verso(if cfg != 0 && !muto { db(liv) } else { 0.0 }, t, sr);

        // il fuoco del bengala, finché brucia
        let fuoco = bengala && relitto && !muto;
        self.fuoco.g.verso(if fuoco { db(-16.0) } else { 0.0 }, if fuoco { 0.6 } else { 2.5 }, sr);
        self.fuoco_crepitio.g.verso(if fuoco { db(-18.0) } else { 0.0 }, if fuoco { 0.6 } else { 2.5 }, sr);

        // il tremito: nella fuga, ovunque fuori dalla Santa Maria
        let tremito = if muto {
            0.0
        } else if ha(Speciale::Tremito) {
            db(-4.0)
        } else if fuga && luogo != Luogo::SantaMaria {
            db(-8.0)
        } else {
            0.0
        };
        self.tremito.g.verso(tremito, t, sr);

        // il battito: la serra finché la teca è sigillata, poi il seme nella mano
        let serra = ha(Speciale::Vibrazione) && !StatiGioco::e(&g.teca, "svuotata");
        let seme = g.seme_con_te && StatiGioco::e(&g.seme, "vivente");
        if !muto && serra {
            self.seme.periodo = 1.15;
            self.seme.f = 38.0;
            self.seme.g.verso(db(-4.0), t, sr);
        } else if !muto && seme {
            self.seme.periodo = 1.15;
            self.seme.f = 44.0;
            self.seme.g.verso(db(-12.0), t, sr);
        } else {
            self.seme.g.verso(0.0, t.min(1.0), sr);
        }

        // l’anticamera: il cuore e il fischio arrivano dopo, da soli (mod.rs)
        if id != "anticamera" || muto || self.mix.intensi_ridotti {
            self.cuore.g.verso(0.0, 1.0, sr);
            self.acufene.g.verso(0.0, 1.0, sr);
        }

        // i ronzii, intorno al sol diesis
        let archivio = g.archivio.as_deref();
        let ronzio = if ha(Speciale::Proiettori) {
            Some((FormaRonzio::Coro, -20.0))
        } else if ha(Speciale::Pilastro) {
            match archivio {
                Some("salutato") => Some((FormaRonzio::Continuo, -14.0)),
                Some("forzato") => None,
                _ => Some((FormaRonzio::Pulsante, -16.0)),
            }
        } else if ha(Speciale::Statica) && energia {
            Some((FormaRonzio::Denso, -14.0))
        } else if ha(Speciale::Groviglio) && energia {
            Some((FormaRonzio::Passante, -18.0))
        } else {
            None
        };
        match ronzio {
            Some((forma, liv)) if !muto => {
                if self.ronzio_forma != Some(forma) {
                    self.ronzio.imposta(forma);
                    self.ronzio_forma = Some(forma);
                }
                self.ronzio.g.verso(db(liv), t, sr);
            }
            // l’archivio forzato: il ronzio muore, e la caverna resta muta
            _ => self.ronzio.g.verso(0.0, if archivio == Some("forzato") { 0.8 } else { t }, sr),
        }

        // il canale della radio, finché si parla con Yusuf; la voce, finché parla l’eco
        let yusuf = StatiGioco::e(&g.dialogo, "yusuf") && !muto;
        self.canale.g.verso(if yusuf { db(-14.0) } else { 0.0 }, 0.3, sr);
        // il Piccolo, mentre si parla con lui: il suo anello non si ferma (§5.3); ma se si resta in
        // silenzio, o gli si dice che sono arrivati, la domanda smette di girare (equipaggio.fav)
        let chiude = match g.nodo.as_deref() {
            Some("taciuto") => Some(Chiusura::Subito),
            Some("arrivati") => Some(Chiusura::UnGiroAncora),
            _ => None,
        };
        if StatiGioco::e(&g.dialogo, "eco") && !muto && chiude.is_some() {
            if let Some(a) = self.anello.as_mut() {
                a.in_dialogo = false;
                a.chiudi = a.chiudi.or(chiude);
            }
        } else if StatiGioco::e(&g.dialogo, "eco") && !self.piccolo_a_schermo {
            // «La registrazione è ferma»; la tuta che non lascia ascoltare; il coro che copre ogni eco: a schermo la sua
            // domanda non c’è, e non gira (revisione 44, REG-2, REG-3 e PON-4)
            self.anello = None;
        } else if StatiGioco::e(&g.dialogo, "eco") && !muto {
            match self.anello.as_mut() {
                Some(a) => a.in_dialogo = true,
                None => {
                    let piccolo = sintonia::eco_della_cosa("culla").map(|e| e.primo[0].voce).unwrap_or(voce(255.0, 1.25));
                    self.avvia_anello(piccolo);
                    if let Some(a) = self.anello.as_mut() {
                        a.prossimo = 0.0;
                        a.in_dialogo = true;
                    }
                }
            }
        } else if StatiGioco::e(&self.prima_dialogo, "eco") {
            // «Quando smette, resta il fruscio della registrazione»
            self.ferma_anello();
        }
        self.prima_dialogo = self.gioco.dialogo.clone();

        // ---- le piogge della stanza
        let piogge = s.map(|s| s.piogge).unwrap_or(&[]);
        for (i, slot) in self.piogge.iter_mut().enumerate() {
            match piogge.get(i) {
                // i ganci tintinnano solo dopo l’urto dell’aggancio, per un minuto e mezzo
                Some(&(Specie::Gancio, _, _)) if self.t_aggancio > 90.0 => slot.attiva = false,
                Some(&(specie, intervallo, guadagno)) if !muto => slot.accendi(specie, intervallo, guadagno, &mut self.caso),
                _ => slot.attiva = false,
            }
        }

        self.aggiorna_ipossia();
    }

    fn fiato_morente(&self) -> bool {
        self.ventola_spenta
    }

    // --------------------------------------------------------------------------------
    //  L’aria, il visore, la protezione vitale
    // --------------------------------------------------------------------------------

    /// La cifra dell’aria cambia: i tic del visore, le due note dell’ambra (§4.4).
    pub(super) fn imposta_aria(&mut self, nuova: f32) {
        let vecchia = self.aria;
        self.aria = nuova.clamp(0.0, 100.0);
        self.fiato.aria = self.aria;
        let sr = self.sr;
        if self.tuta && !self.casa && !self.spento {
            let d = (self.aria - vecchia).round() as i32;
            // un tic per punto: in discesa sempre uguale, in salita sempre più chiaro
            for i in 0..d.unsigned_abs().min(25) {
                let chiaro = if d < 0 { 0.0 } else { 45.0 * i as f32 };
                self.suona(colpi::tic(chiaro, sr), Bus::Casco, -30.0, 0.0, i as f32 * 0.06);
            }
            if vecchia > 60.0 && self.aria <= 60.0 {
                // l’ambra: due note che scendono, sottovoce
                self.suona(colpi::nota(880.0, 0.14, sr), Bus::Casco, -33.0, 0.0, 0.2);
                self.suona(colpi::nota(660.0, 0.2, sr), Bus::Casco, -33.0, 0.0, 0.38);
            }
        }
        self.aggiorna_ipossia();
    }

    /// L’ipossia: un passa-basso che scende da 9 kHz (a 15) a 2,5 kHz (a 1), e lo stereo
    /// che si stringe. Solo con il casco in testa.
    pub(super) fn aggiorna_ipossia(&mut self) {
        let sr = self.sr;
        if self.tuta && !self.casa && self.aria <= 15.0 && self.stanza.is_some() {
            let x = ((15.0 - self.aria) / 14.0).clamp(0.0, 1.0);
            let taglio = 9000.0 * (2500.0f32 / 9000.0).powf(x);
            self.ipossia.aggiorna(Biquad::passabasso(taglio, 0.7, sr));
            self.ipossia_attiva = true;
            self.larghezza.verso(1.0 - 0.7 * x, 3.0, sr);
        } else {
            self.ipossia_attiva = false;
            self.larghezza.verso(1.0, 3.0, sr);
        }
    }

    /// La protezione vitale (§4.4): tre note d’allarme, poi i relè, e la cuffia che si
    /// spegne; il faro scende da solo. Al contrario quando l’aria torna sopra il rosso.
    pub(super) fn cambia_protezione(&mut self, on: bool, suoni: bool) {
        let sr = self.sr;
        self.protezione = on;
        // un cambio di prima che aspetta ancora i suoi relè non vale più: accesa e spenta in meno di 0,6 s, lo
        // spegnimento della cuffia programmato per primo arrivava per ultimo, e la protezione restava accesa per
        // il suono (revisione 37, L21)
        self.automazioni.retain(|a| !matches!(a.azione, Azione::Protezione(_)));
        if !(suoni && self.tuta && !self.casa) {
            self.protezione_eff = on;
            self.applica(1.2);
            return;
        }
        if on {
            for (k, f) in [988.0, 988.0, 740.0].into_iter().enumerate() {
                self.suona(colpi::nota(f, 0.15, sr), Bus::Casco, -28.0, 0.0, k as f32 * 0.18);
            }
            let r1 = colpi::rele(true, &mut self.caso, sr);
            let r2 = colpi::rele(true, &mut self.caso, sr);
            self.suona(r1, Bus::Casco, -24.0, -0.3, 0.75);
            self.suona(r2, Bus::Casco, -26.0, 0.3, 0.9);
            let gh = colpi::ghiera(&mut self.caso, sr);
            self.suona(gh, Bus::Casco, -28.0, 0.0, 1.1);
            self.dopo(0.75, Azione::Protezione(true));
        } else {
            let r1 = colpi::rele(false, &mut self.caso, sr);
            let r2 = colpi::rele(true, &mut self.caso, sr);
            self.suona(r1, Bus::Casco, -26.0, 0.3, 0.0);
            self.suona(r2, Bus::Casco, -24.0, -0.3, 0.15);
            self.dopo(0.15, Azione::Protezione(false));
        }
    }

    // --------------------------------------------------------------------------------
    //  I passi
    // --------------------------------------------------------------------------------

    /// Da una stanza all’altra: due passi sulla superficie di partenza, due su quella
    /// d’arrivo, ognuno per la sua strada.
    fn passi(&mut self, da: Option<&str>, a: Option<&str>) {
        let (Some(da), Some(a)) = (da, a) else { return };
        let sr = self.sr;
        let scaletta = da == "sala macchine" || a == "sala macchine";
        let tappe = [(da, 0.0, -0.15), (da, 0.42, 0.15), (a, 0.95, -0.12), (a, 1.4, 0.12)];
        for (k, (nome, t, p)) in tappe.into_iter().enumerate() {
            let Some(st) = stanze::stanza(nome) else { continue };
            let luogo = match st.luogo {
                Luogo::Camera if StatiGioco::e(&self.gioco.porta_interna, "aperta") => Luogo::Relitto,
                Luogo::Camera => Luogo::Vuoto,
                l => l,
            };
            if luogo == Luogo::Vuoto {
                // i magneti degli stivali, solo per le ossa
                let c = colpi::stivale(k % 2 == 0, &mut self.caso, sr);
                self.suona(c, Bus::Ossa, if k % 2 == 0 { -6.0 } else { -12.0 }, 0.0, t);
                continue;
            }
            let sup = if scaletta { Superficie::Grigliato } else { st.passi };
            let Some(c) = colpi::passo(sup, &mut self.caso, sr) else { continue };
            if luogo == Luogo::SantaMaria && !self.tuta {
                self.suona(c, Bus::Esterno, LIV_PASSI, p, t);
            } else {
                // con la tuta il passo arriva per le ossa, e per il guscio o la cuffia
                self.suona(c, Bus::Ossa, LIV_PASSI + 6.0, 0.0, t);
                self.suona(c, Bus::Esterno, LIV_PASSI - 3.0, p, t);
            }
        }
    }

    /// Un suono di fuori: nel vuoto arriva solo per le ossa.
    fn fuori(&mut self, corpo: Corpo, guadagno_db: f32, p: f32, ritardo: f32) {
        if self.luogo() == Luogo::Vuoto && !self.casa {
            self.suona(corpo, Bus::Ossa, guadagno_db + 10.0, 0.0, ritardo);
        } else {
            self.suona(corpo, Bus::Esterno, guadagno_db, p, ritardo);
        }
    }

    /// Chi parla nel filo, da adesso: l’altezza, il ritmo, il carattere, lo spostamento di
    /// frequenza (§5.3).
    pub(super) fn voce_del_filo(&mut self, p: &Profilo) {
        self.filo.regola(p.f0, p.scala, p.ritmo);
        self.filo.carattere(p.intonazione, p.tremito, p.soffio);
        self.filo_shift.verso(p.shift, 0.15, self.sr);
    }

    /// Una voce che si stacca dal coro (§5.3): il brusio si abbassa e un filo solo
    /// resta in primo piano, per `durata` secondi. `livello` in dB (sommato a quello della voce).
    fn filo_per(&mut self, p: Profilo, durata: f32, ritardo: f32, livello: f32) {
        self.dopo(ritardo, Azione::Voce(p));
        self.dopo(ritardo, Azione::Filo(db(livello + p.livello), 0.4));
        self.dopo(ritardo + durata, Azione::Filo(0.0, 0.8));
    }

    /// Il Sintonizzatore trova un’eco (§5.3): il brusio scende, un filo solo resta in primo
    /// piano con il ritmo di una frase, e il flusso passa per lo spostamento di frequenza.
    /// La ricerca (il fruscio di sintonia) l’ha già fatta l’attrezzo. Il secondo strato è lo
    /// stesso filo, più grave e più nudo, senza il coro intorno: il brusio sparisce.
    ///
    /// Se il ponte ha mandato le battute registrate di questa eco (documento 35) e i file ci sono,
    /// al posto del filo parlano loro, in fila; il brusio e il fiato tornano quando hanno finito.
    fn eco_trovata(&mut self, eco: &'static Eco, secondo: bool) {
        let sr = self.sr;
        let fili = if secondo { eco.secondo } else { eco.primo };
        let fine = sintonia::durata_dei_fili(fili) + 1.2;
        let registrate = eco.forma == Forma::Fili
            && self.voci_turno.iter().any(|p| !p.servizio())
            && self.voci_nave.disponibili(&self.voci_turno);
        if self.brusio_base > 0.0 {
            let giu = if secondo { -20.0 } else { -10.0 };
            self.brusio.guadagno.verso(self.brusio_base * db(giu), 0.8, sr);
            if registrate {
                self.dopo_le_voci.brusio = true;
            } else {
                self.dopo(fine + 1.0, Azione::Brusio(self.brusio_base, 2.5));
            }
        }
        if secondo {
            // «la frequenza scende sotto la soglia di prima»
            let c = colpi::sintonia_giu(sr);
            self.suona_in(super::Canale::Voci, c, Bus::Em, -26.0, 0.0, 0.0);
        }
        self.fiato.ascolto = true;
        match (eco.forma, fili.first()) {
            (Forma::Anello, Some(f)) => {
                self.avvia_anello(f.voce);
                self.dopo(fine + 1.0, Azione::Ascolto(false));
            }
            _ if registrate => {
                let battute = std::mem::take(&mut self.voci_turno);
                self.voci_nave.in_fila(&battute, VOCI_DOPO_ECO);
                self.voci_turno = battute;
                self.voci_turno.clear();
                self.dopo_le_voci.ascolto = true;
            }
            _ => {
                for f in fili {
                    self.filo_per(f.voce, f.durata, 1.2 + f.dopo, LIV_FILO);
                }
                self.dopo(fine + 1.0, Azione::Ascolto(false));
            }
        }
    }

    /// La lastra incisa (§5.3): non una voce, «una punta contro la pietra, ostinata, che
    /// incide, si ferma, riprende»: e si ferma sempre allo stesso punto.
    fn graffio_della_lastra(&mut self) {
        let sr = self.sr;
        for k in 0..3 {
            let c = colpi::graffio(1.0, &mut self.caso, sr);
            self.suona_in(super::Canale::Voci, c, Bus::Em, -22.0, -0.15 + 0.15 * k as f32, 1.2 + k as f32 * 1.7);
        }
        self.fiato.ascolto = true;
        self.dopo(7.0, Azione::Ascolto(false));
    }

    /// La voce dei nomi nella fuga: comincia quando William arriva nella gola di mezzo e va avanti finché ci resta
    /// (revisione 44, PON-5: l’elenco e il nome in più suonavano già all’arrivo, a chi passava e basta). Segue lo stato, così
    /// la ritrova anche chi scende e risale, o riprende la partita da lì.
    fn voce_dei_nomi(&mut self) {
        let continua = self.gioco.in_fuga() && self.gioco.stanza == "gola di mezzo" && StatiGioco::e(&self.gioco.voce_nomi, "udita");
        if continua && self.elenco.is_none() {
            self.dopo(0.5, Azione::Voce(VOCE_DEI_NOMI));
            self.dopo(0.5, Azione::Filo(db(LIV_ELENCO), 0.4));
            self.elenco = Some(Elenco { nome: 0.8, fine: None });
        }
    }

    /// «Ne dice uno in più, più piano degli altri»: un nome intero, dall’inizio.
    pub(super) fn un_nome_in_piu(&mut self) {
        self.filo = Voce::nuova(self.sr, SEME_DEL_NOME, 76.0, VOCE_DEI_NOMI.scala, 0.48, VOCE_DEI_NOMI.soffio);
        self.filo_shift.verso(VOCE_DEI_NOMI.shift, 0.0, self.sr);
        self.filo_g.verso(db(LIV_ELENCO + PIU_VICINA + PIU_PIANO), 0.02, self.sr);
        self.dopo(0.85, Azione::Filo(0.0, 0.1));
    }

    pub(super) fn passo_elenco(&mut self, dt: f32) {
        let Some(mut e) = self.elenco else { return };
        e.nome -= dt;
        e.fine = e.fine.map(|f| f - dt);
        if e.fine.is_some_and(|f| f <= 0.0) {
            self.elenco = None;
            self.filo_g.verso(0.0, 0.5, self.sr);
            return;
        }
        if e.nome <= 0.0 {
            e.nome += PASSO_DEI_NOMI;
            self.suona(colpi::tic(-400.0, self.sr), Bus::Casco, -32.0, 0.0, 0.0);
        }
        self.elenco = Some(e);
    }

    /// L’anello del Piccolo: la voce giovane che «gira su se stessa», quattro secondi che
    /// ricominciano uguali, cinque giri o finché si parla con lei (§5.3).
    fn avvia_anello(&mut self, voce: Profilo) {
        // con il file, il giro è la voce registrata del Piccolo (documento 35)
        let registrato = self.voci_nave.disponibili(&[Pezzo::Nv08, Pezzo::Nv08b]);
        if registrato {
            self.voci_nave.precarica(Pezzo::Nv08);
            self.voci_nave.precarica(Pezzo::Nv08b);
        }
        self.anello = Some(Anello {
            voce,
            seme: 0x91C0,
            giri: 0,
            prossimo: if registrato { VOCI_DOPO_ECO } else { 1.2 },
            // cinque giri: il quinto finisce prima che ne cominci un sesto
            restano: 1.2 + 5.0 * GIRO_DELL_ANELLO - 0.5,
            in_dialogo: StatiGioco::e(&self.gioco.dialogo, "eco"),
            registrato,
            chiudi: None,
        });
    }

    /// Il tempo dell’anello: a ogni giro la voce ricomincia da capo, identica.
    pub(super) fn passo_anello(&mut self, dt: f32) {
        let Some(mut a) = self.anello else { return };
        a.prossimo -= dt;
        a.restano -= dt;
        if a.registrato {
            // quando la registrazione deve finire, finisce con il giro che suona; e con la protezione vitale la tuta chiude
            // i canali: il giro che si sta dicendo finisce, e non ne comincia un altro
            let finisce = a.chiudi == Some(Chiusura::Subito) || (a.chiudi.is_none() && a.giri > 0 && self.protezione);
            if finisce && !self.voci_nave.viva() {
                self.ferma_anello();
                return;
            }
            // un giro nuovo non parla sopra nessuno (revisione 44, REG-7). Il primo, e la mezza domanda che chiude, nel
            // testo vengono prima del racconto che li segue: aspettano soltanto le prese che stanno prima di loro
            let presto = a.giri == 0 || a.chiudi.is_some();
            let william = if presto { self.racconto.occupato() } else { self.racconto.parla() };
            if william || (!presto && self.voci_nave.fila_in_corso()) || self.voci_radio.viva() || (a.prossimo <= 0.0 && self.voci_nave.viva()) {
                a.prossimo = a.prossimo.max(racconto::PAUSA);
            }
        }
        if a.prossimo > 0.0 {
            self.anello = Some(a);
            return;
        }
        match a.chiudi {
            // «taciuto»: il giro che suonava è finito, e non ricomincia
            Some(Chiusura::Subito) => {
                self.ferma_anello();
                return;
            }
            // «arrivati»: un giro ancora, a metà («…perché non si muove…»), e basta
            Some(Chiusura::UnGiroAncora) => {
                if a.registrato {
                    self.voci_nave.subito(Pezzo::Nv08b);
                    self.ferma_anello();
                } else {
                    a.chiudi = Some(Chiusura::Subito);
                    self.giro_del_filo(&mut a);
                    self.anello = Some(a);
                }
                return;
            }
            None => {}
        }
        if a.registrato && (a.restano > 0.0 || a.in_dialogo) {
            self.voci_nave.subito(Pezzo::Nv08);
            a.giri += 1;
            a.prossimo += GIRO_DELL_ANELLO;
            self.anello = Some(a);
        } else if a.restano > 0.0 || a.in_dialogo {
            let sr = self.sr;
            let v = a.voce;
            self.filo = Voce::nuova(sr, a.seme, v.f0, v.scala, v.ritmo, v.soffio);
            self.filo.carattere(v.intonazione, v.tremito, v.soffio);
            self.spostatore.azzera_fase();
            self.filo_shift.verso(v.shift, 0.0, sr);
            self.filo_g.verso(db(LIV_FILO + v.livello), 0.1, sr);
            a.prossimo += GIRO_DELL_ANELLO;
            self.anello = Some(a);
        } else {
            self.ferma_anello();
        }
    }

    /// Un giro del filo sintetico, da capo, identico (senza i file).
    fn giro_del_filo(&mut self, a: &mut Anello) {
        let sr = self.sr;
        let v = a.voce;
        self.filo = Voce::nuova(sr, a.seme, v.f0, v.scala, v.ritmo, v.soffio);
        self.filo.carattere(v.intonazione, v.tremito, v.soffio);
        self.spostatore.azzera_fase();
        self.filo_shift.verso(v.shift, 0.0, sr);
        self.filo_g.verso(db(LIV_FILO + v.livello), 0.1, sr);
        a.prossimo += GIRO_DELL_ANELLO;
    }

    /// L’anello smette: «Resta il fruscio della registrazione». Il giro registrato non si taglia:
    /// finisce, e il fruscio viene dopo l’ultima voce (anche dopo il «Dormi» del Navarca).
    fn ferma_anello(&mut self) {
        if let Some(a) = self.anello.take() {
            if a.registrato {
                self.dopo_le_voci.fruscio = true;
                return;
            }
            let sr = self.sr;
            self.filo_g.verso(0.0, 0.5, sr);
            let c = colpi::fruscio_registrazione(sr);
            self.suona_in(super::Canale::Voci, c, Bus::Em, -30.0, 0.0, 0.3);
        }
    }

    // --------------------------------------------------------------------------------
    //  Gli eventi del gioco
    // --------------------------------------------------------------------------------

    fn evento_gioco(&mut self, e: &EventoGioco, prima: &StatiGioco, taglio_nel_turno: bool) {
        let sr = self.sr;
        let vuoto = self.luogo() == Luogo::Vuoto;
        match e.evento.as_str() {
            "stanza" => self.passi(e.da_stanza(), e.a_stanza()),

            // ---- Atto I
            "scansione_lunga" => {
                // il computer «se la prende comoda»: relè e dischi che lavorano tre volte,
                // poi un segnale sordo di due note
                for k in 0..3 {
                    let t = k as f32 * 1.3;
                    let r = colpi::rele(true, &mut self.caso, sr);
                    self.suona(r, Bus::Esterno, -30.0, 0.3, t);
                    self.suona(colpi::salita(280.0, 330.0, 0.9, 0.8, sr), Bus::Esterno, -34.0, 0.3, t + 0.25);
                }
                self.suona(colpi::nota(440.0, 0.18, sr), Bus::Esterno, -28.0, 0.3, 4.0);
                self.suona(colpi::nota(330.0, 0.26, sr), Bus::Esterno, -28.0, 0.3, 4.25);
            }
            "accostamento" => self.evento_nave(Nave::Accostata),
            "arpioni" => {
                self.evento_nave(Nave::Agganciata);
                self.t_aggancio = 0.0;
            }
            "registro" => {
                for t in [0.0, 0.45, 0.95] {
                    let c = colpi::pagina(&mut self.caso, sr);
                    self.suona(c, Bus::Esterno, -26.0, -0.2, t);
                }
                self.suona(colpi::ottone(sr), Bus::Esterno, -30.0, -0.1, 1.3);
            }
            "cassetta" => {
                let c = colpi::chiave(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -24.0, 0.2, 0.0);
                // «il coperchio si alza con il suo cigolio di sempre»
                let c = colpi::cigolio(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -26.0, 0.2, 0.7);
            }
            "kit" => {
                for t in [0.0, 0.35] {
                    let c = colpi::chiusura(&mut self.caso, sr);
                    self.suona(c, Bus::Esterno, -22.0, 0.1, t);
                }
                let c = colpi::tessuto(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -30.0, 0.1, 0.7);
            }
            "vestizione" => {
                // «Strato su strato»: il tessuto, le chiusure, l’anello del casco che si
                // blocca, la tuta che si pressurizza, il visore, il faro
                for t in [0.0, 0.7] {
                    let c = colpi::tessuto(&mut self.caso, sr);
                    self.suona(c, Bus::Esterno, -24.0, 0.0, t);
                }
                let c = colpi::cerniera(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -26.0, 0.0, 1.3);
                for t in [2.1, 2.35] {
                    let c = colpi::chiusura(&mut self.caso, sr);
                    self.suona(c, Bus::Esterno, -24.0, 0.0, t);
                }
                self.suona(colpi::anello(sr), Bus::Esterno, -20.0, 0.0, 3.0);
                self.suona(colpi::anello(sr), Bus::Ossa, -10.0, 0.0, 3.0);
                self.suona(colpi::pressione(sr), Bus::Casco, -26.0, 0.0, 3.25);
                self.suona(colpi::nota(988.0, 0.09, sr), Bus::Casco, -31.0, 0.0, 3.9);
                self.suona(colpi::nota(1318.5, 0.12, sr), Bus::Casco, -31.0, 0.0, 4.05);
                let c = colpi::scatto(&mut self.caso, sr);
                self.suona(c, Bus::Casco, -26.0, 0.0, 4.5);
            }
            "faro_basso" | "faro_pieno" => {
                let c = colpi::ghiera(&mut self.caso, sr);
                self.suona(c, Bus::Casco, -28.0, 0.0, 0.0);
            }
            "cella" => {
                // lo sgancio della cella esausta, l’innesto della nuova, «La valvola sibila»
                let c = colpi::connettore(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -10.0, 0.0, 0.0);
                let c = colpi::scatto(&mut self.caso, sr);
                self.suona(c, Bus::Casco, -24.0, 0.0, 0.5);
                let c = colpi::sibilo(0.9, &mut self.caso, sr);
                self.suona(c, Bus::Casco, -28.0, 0.0, 0.8);
            }
            "boccaporto" => {
                // il portello interno che si chiude; le pompe che svuotano, e il loro suono
                // che muore con la pressione; il portello esterno, sentito solo nelle mani
                let c = colpi::arpione(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -26.0, 0.0, 0.0);
                self.suona(c, Bus::Ossa, -16.0, 0.0, 0.0);
                self.suona(colpi::svuota(sr), Bus::Esterno, -18.0, 0.0, 0.4);
                let c = colpi::spinta(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -12.0, 0.0, 6.6);
            }
            "rientro" => {
                self.suona(colpi::riempie(sr), Bus::Esterno, -20.0, 0.0, 0.2);
                let c = colpi::arpione(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -26.0, 0.0, 3.6);
                self.suona(c, Bus::Ossa, -16.0, 0.0, 3.6);
            }

            // ---- Atto II
            "discesa" => {
                for (k, t) in [0.1, 0.55].into_iter().enumerate() {
                    let c = colpi::stivale(k == 0, &mut self.caso, sr);
                    self.suona(c, Bus::Ossa, -8.0, 0.0, t);
                }
            }
            "varco_richiuso" => {
                // il lembo si chiude senza suono; lo strappo del cavo arriva alla cintura
                let c = Corpo::Tonfo(Tonfo::nuovo(150.0, 90.0, 0.02, 0.12, 1.0, 0.006, 0.8, 900.0, sr));
                self.suona(c, Bus::Ossa, -10.0, 0.0, 0.0);
                self.fiato.sorpresa();
            }
            "pannello" => {
                let c = colpi::connettore(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -10.0, 0.0, 0.0);
                // «Dalla porta arriva un clac sordo»: nel vuoto, per il pavimento
                let c = colpi::spinta(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -10.0, 0.0, 0.6);
            }
            "porta_interna" => {
                // «Con un sibilo appena percepibile»: l’aria della nave che entra; un
                // soffio di brusio nella cuffia, che si ritira
                let c = colpi::sibilo(2.8, &mut self.caso, sr);
                self.suona(c, Bus::Esterno, -24.0, 0.0, 0.0);
                self.brusio_via = Bus::Em;
                self.brusio.quanti.verso(6.0, 0.3, sr);
                self.brusio.guadagno.verso(db(LIV_BRUSIO - 12.0), 0.8, sr);
                self.dopo(2.6, Azione::Brusio(0.0, 1.5));
            }
            "primo_contatto" => self.evento(Evento::PrimoContatto),
            "risuonatore_staccato" => {
                // «mi cade nel palmo»
                let c = Corpo::Tonfo(Tonfo::nuovo(190.0, 120.0, 0.02, 0.18, 1.0, 0.004, 0.4, 1200.0, sr));
                self.suona(c, Bus::Ossa, -12.0, 0.0, 0.6);
            }
            "taglio" => {
                // la taglierina in atmosfera sibila davvero; il brusio si alza di colpo
                let c = colpi::getto(1.4, &mut self.caso, sr);
                self.suona(c, Bus::Esterno, -24.0, 0.15, 0.0);
                if self.brusio_base > 0.0 {
                    self.brusio.guadagno.verso(self.brusio_base * db(8.0), 0.3, sr);
                    self.dopo(1.8, Azione::Brusio(self.brusio_base, 2.0));
                }
                match e.valore.map(|v| v as i32) {
                    // una voce si stacca: «chiede qualcosa, in fretta, a qualcuno»
                    Some(1) => self.filo_per(Profilo { shift: 82.0, ..voce(175.0, 1.6) }, 2.2, 0.4, LIV_FILO),
                    // «tante e vicine», e una «sembra contare»
                    Some(2) => self.filo_per(Profilo { shift: 70.0, ..voce(118.0, 1.0) }, 3.0, 0.4, LIV_FILO),
                    _ => {}
                }
            }
            "connessione" => {
                // il Sintonizzatore si accende da solo: una voce bassa, paziente, con il ritmo
                // di un elenco, e un tic del traduttore a ogni parola; l’interruttore premuto
                // due volte, a vuoto
                let c = colpi::sintonia(&mut self.caso, sr);
                self.suona_in(super::Canale::Voci, c, Bus::Em, -24.0, 0.0, 0.0);
                self.filo_per(Profilo { shift: 60.0, ..voce(82.0, 0.75) }, 8.5, 1.0, LIV_FILO + 2.0);
                for k in 0..12 {
                    self.suona(colpi::tic(-400.0, sr), Bus::Casco, -32.0, 0.0, 1.2 + k as f32 * 0.65);
                }
                for t in [10.4, 10.8] {
                    let c = colpi::scatto(&mut self.caso, sr);
                    self.suona(c, Bus::Casco, -28.0, 0.0, t);
                }
                self.fiato.ascolto = true;
                self.dopo(10.0, Azione::Ascolto(false));
            }

            // ---- Atto III
            "groviglio_sente" => {
                // «uno ti sfiora lo stivale»
                let c = colpi::frustata(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -14.0, 0.0, 1.4);
            }
            "groviglio_prende" => {
                // «Un filamento mi trova il fianco»; mi strappo via, scalcio. Alla caviglia, nella fuga, mi tira indietro: un
                // colpo solo, i calci vengono quando mi strappo
                let calci = if e.cosa.as_deref() == Some("caviglia") { 1 } else { 3 };
                for t in [0.0, 0.25] {
                    let c = colpi::frustata(&mut self.caso, sr);
                    self.suona(c, Bus::Esterno, -14.0, 0.4, t);
                }
                for (k, t) in [0.45, 0.8, 1.15].into_iter().take(calci).enumerate() {
                    let c = colpi::stivale(k != 1, &mut self.caso, sr);
                    self.suona(c, Bus::Ossa, -8.0, 0.0, t);
                }
                self.fiato.sorpresa();
            }
            "bengala_acceso" => {
                let c = colpi::scatto(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -22.0, 0.2, 0.0);
                self.suona(colpi::accensione(sr), Bus::Esterno, -16.0, 0.2, 0.15);
            }
            "bengala_spento" => {
                // «Il bengala sfrigola, si fa arancione, poi si spegne»
                let c = colpi::sfrigolio(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -26.0, 0.0, 0.0);
            }
            "tacche" => {
                // la taglierina al minimo: un sibilo sottile; il materiale resiste, poi cede
                let c = colpi::getto(1.0, &mut self.caso, sr);
                self.suona(c, Bus::Esterno, -32.0, 0.1, 0.0);
                let c = colpi::crepa(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -36.0, 0.1, 1.0);
            }
            "grande_porta" => {
                // le tre luci all’unisono, il ronzio che accelera e diventa un gong che
                // vibra in tutta la nave; poi la porta si dissolve in particelle di luce
                self.suona(colpi::salita(207.65, 415.3, 1.6, 0.7, sr), Bus::Esterno, -22.0, 0.0, 0.0);
                let c = colpi::gong(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -12.0, 0.0, 1.6);
                self.suona(c, Bus::Ossa, -14.0, 0.0, 1.6);
                let c = colpi::granelli_acuti(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -22.0, 0.0, 4.0);
                // e il tema, «Held by the Dark», fino al Ponte (l’autore, 25 novembre 2026)
                self.musica.avvia(Brano::GrandePorta);
            }
            "energia" => {
                // «Con un rombo che sale, i macchinari si svegliano»; gli archi fra le bobine;
                // poi il brivido dello scafo, e i sistemi che tornano a respirare
                self.suona(colpi::salita(35.0, 90.0, 2.6, 1.0, sr), Bus::Ossa, -10.0, 0.0, 0.0);
                self.suona(colpi::salita(70.0, 180.0, 2.6, 1.0, sr), Bus::Esterno, -22.0, 0.0, 0.0);
                for t in [1.2, 1.7, 2.3, 2.6] {
                    let p = self.caso.tra(-0.7, 0.7);
                    let c = colpi::scarica(&mut self.caso, sr);
                    self.suona(c, Bus::Esterno, -22.0, p, t);
                }
                let c = colpi::crollo(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -12.0, 0.0, 3.4);
                for t in [4.5, 5.6, 7.0] {
                    let c = colpi::sibilo(1.6, &mut self.caso, sr);
                    let p = self.caso.tra(-0.8, 0.8);
                    self.suona(c, Bus::Esterno, -34.0, p, t);
                }
            }
            "ricarica" => self.suona(colpi::salita(300.0, 620.0, 1.6, 0.4, sr), Bus::Casco, -30.0, 0.0, 0.0),
            "dispositivo_medico" => {
                self.suona(colpi::nota(830.6, 1.5, sr), Bus::Esterno, -36.0, 0.0, 0.0);
                self.suona(colpi::vetro(1661.2, sr), Bus::Esterno, -34.0, 0.0, 0.5);
            }
            "altare" => {
                // il disco nell’incavo; «dall’interno della pietra arriva un colpo profondo»
                let c = colpi::pietra(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -20.0, 0.0, 0.0);
                let c = Corpo::Tonfo(Tonfo::nuovo(62.0, 42.0, 0.08, 0.9, 1.0, 0.05, 0.6, 200.0, sr));
                self.suona(c, Bus::Ossa, -10.0, 0.0, 0.9);
                self.suona(c, Bus::Esterno, -24.0, 0.0, 0.9);
            }
            "disco_liberato" => {
                let c = colpi::pietra(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -24.0, 0.0, 0.0);
                let c = colpi::scatto(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -26.0, 0.0, 0.4);
            }
            "teca_serra" => {
                // i simboli «con un clic armonioso»; la teca in un pulviscolo; la vibrazione
                // che «cessa di colpo»: uno dei pochissimi tagli secchi del gioco
                for (k, f) in CLIC_ARMONIOSO.into_iter().enumerate() {
                    self.suona(colpi::vetro(f, sr), Bus::Esterno, -22.0, -0.2 + 0.2 * k as f32, k as f32 * 0.12);
                }
                let c = colpi::granelli_acuti(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -28.0, 0.0, 0.6);
                self.seme.g = Scorrevole::nuovo(0.0);
            }
            "risuonatore_toccato" | "venature_spente" => {
                if self.protezione_eff {
                    // con la protezione vitale il brusio «si ferma lì», e nessun tic
                } else {
                    self.evento(Evento::ToccaVenature);
                }
            }
            "venature_verdi" => self.suona(colpi::soffio_vetroso(sr), Bus::Esterno, -24.0, 0.0, 0.0),
            "archivio_saluta" => {
                // lo scomparto si apre «piano, come una mano»
                let c = colpi::pietra(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -30.0, 0.0, 1.0);
            }
            "archivio_forzato" => {
                // il terminale sfrigola; la scintilla dell’ultimo pilastro, «più forte delle
                // altre», e il suo ronzio che muore
                let c = colpi::sfrigolio(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -18.0, 0.2, 0.0);
                let c = colpi::scarica(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -14.0, -0.3, 0.9);
            }
            "postazione" => {
                // «Le postazioni si accendono una dopo l’altra lungo la sala, senza un suono»: il mix si
                // svuota, e resta vuoto finché la carta sta sulla cupola
                self.fondo_mul.verso(db(-6.0), 0.4, sr);
                self.dopo(MAPPA_RITIRO - 0.5, Azione::Fondo(1.0, 2.5));
                // la musica che suona ancora (il tema della Grande Porta, o la soglia dell’atto IV, che parte
                // entrando nel Ponte e dura quasi un minuto) lascia il posto alle note della mappa: l’autore le ha
                // sentite sovrapporsi (25 novembre 2026)
                if matches!(self.musica.brano(), Brano::GrandePorta | Brano::Atto4) {
                    self.musica.sfuma(3.0);
                }
                self.mappa_stellare();
            }
            "sistema" => {
                for k in 0..3 {
                    self.suona(colpi::tic(600.0, sr), Bus::Casco, -32.0, 0.0, 0.1 + k as f32 * 0.09);
                }
            }
            "porta_tonda" => {
                // tre scatti e «Un clic armonioso»; poi la porta si apre senza attrito
                for t in [0.0, 0.28, 0.56] {
                    let c = colpi::scatto(&mut self.caso, sr);
                    self.suona(c, Bus::Esterno, -22.0, 0.0, t);
                }
                for (k, f) in CLIC_ARMONIOSO.into_iter().enumerate() {
                    self.suona(colpi::vetro(f, sr), Bus::Esterno, -22.0, -0.2 + 0.2 * k as f32, 0.95 + k as f32 * 0.12);
                }
            }
            "sonaglio" => {
                // §5.4: «Resto fermo finché non si spegne»: il fiato si ferma
                let c = colpi::sonaglio(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -12.0, 0.1, 0.0);
                self.fiato.trattieni(8.0);
            }

            // ---- Atto IV e V
            "fuga" => {
                // «La nave trema»: un rombo che cresce nelle ossa; il pavimento si apre su
                // una gola, la pietra che si spacca, la polvere
                // nella fuga le ossa hanno già sei decibel in più
                let c = colpi::crollo(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -12.0, 0.0, 0.0);
                for (k, t) in [1.0, 1.4, 2.0].into_iter().enumerate() {
                    let c = colpi::crepa(&mut self.caso, sr);
                    self.suona(c, Bus::Esterno, -27.0, -0.5 + 0.5 * k as f32, t);
                }
                let c = colpi::polvere(&mut self.caso, sr);
                self.suona(c, Bus::Esterno, -24.0, 0.0, 1.5);
            }
            // comincia con lo stato (`voce_dei_nomi`, qui sopra): va avanti finché si resta lì
            "voce_dei_nomi" => {}
            "voce_ascoltata" => {
                // «Poi l’elenco finisce, e la voce, dopo una pausa, ne dice uno in più, più piano degli altri. Il
                // traduttore scrive la sua riga di sempre»
                let (fine, nome) = if self.racconto.occupato() { NOMI_CON_WILLIAM } else { NOMI_DA_SOLI };
                self.elenco = Some(Elenco { nome: self.elenco.map_or(0.3, |e| e.nome), fine: Some(fine) });
                self.brusio.guadagno.verso(self.brusio_base * db(BRUSIO_IN_ASCOLTO), 1.5, sr);
                self.dopo(nome + 1.6, Azione::Brusio(self.brusio_base, 3.0));
                self.dopo(0.5, Azione::Filo(db(LIV_ELENCO + PIU_VICINA), 1.5));
                self.dopo(nome, Azione::Nome);
                self.suona(colpi::tic(-400.0, sr), Bus::Casco, -32.0, 0.0, nome + 1.1);
                self.fiato.ascolto = true;
                self.dopo(nome + 1.6, Azione::Ascolto(false));
            }
            "voce_taciuta" => {
                // «Sotto di me, nella gola, la voce dei nomi tace a metà di un nome»: dal vestibolo la si sente ancora un
                // attimo, più lontana, e si interrompe di colpo
                self.voce_del_filo(&VOCE_DEI_NOMI);
                self.filo_g.verso(db(LIV_ELENCO - 8.0), 0.1, sr);
                self.dopo(0.9, Azione::Filo(0.0, 0.03));
            }
            "casco_tolto" => {
                // «Mi strappo il casco prima che la pressione sia pareggiata»: un colpo d’aria,
                // e tutto il mondo che torna insieme
                self.casa = true;
                self.suona(colpi::colpo_d_aria(sr), Bus::Esterno, -14.0, 0.0, 0.0);
                self.applica(0.4);
            }
            "finale" => self.finale(e.finale.as_deref(), prima.in_fuga()),

            // ---- i dialoghi
            "dialogo" => match e.con.as_deref() {
                Some("yusuf") => self.suona(colpi::squelch(sr), Bus::Altoparlante, -12.0, 0.0, 0.0),
                Some("eco") => {
                    let c = colpi::sintonia(&mut self.caso, sr);
                    self.suona_in(super::Canale::Voci, c, Bus::Em, -24.0, 0.0, 0.0);
                }
                // «L’Anziano»: la musica, sul nodo da cui parte; al primo contatto il canto, e la voce
                Some("anziano") => {
                    let voce = e.voce.as_deref().and_then(Pezzo::della_voce);
                    // il canto è del primo colloquio della partita: se il ponte lo dice, vale quello, anche in
                    // un mondo sonoro nuovo (dopo «Continua») o dopo un «annulla» (revisione 37, M13)
                    if let Some(primo) = e.primo {
                        self.musica.primo_contatto(primo);
                    }
                    let parole = self.musica.anziano_entra(e.nodo.as_deref().unwrap_or("benvenuto"), voce, true);
                    // William, che nel testo racconta prima di lui, comincia quando le parole compaiono: al primo
                    // incontro dopo il canto, le altre volte quando la figura si è riformata
                    self.racconto.rimanda(parole);
                }
                _ => {}
            },
            "nodo" => {
                if let (Some("anziano"), Some(nodo)) = (e.con.as_deref(), e.nodo.as_deref()) {
                    self.musica.anziano_nodo(nodo, e.voce.as_deref().and_then(Pezzo::della_voce));
                }
            }
            "dialogo_fine" => {
                if e.con.as_deref() == Some("anziano") {
                    self.musica.anziano_esce();
                }
                if e.con.as_deref() == Some("yusuf") {
                    // «La linea fa il suo schiocco», e la voce se ne va con lei
                    self.voci_radio.tace(0.15);
                    self.suona(colpi::squelch(sr), Bus::Altoparlante, -12.0, 0.0, 0.0);
                    let c = colpi::scatto(&mut self.caso, sr);
                    self.suona(c, Bus::Altoparlante, -14.0, 0.0, 0.1);
                }
            }

            // ---- i contatori, la matrice, le echi
            "chiave" => self.suona(colpi::vetro(CLIC_ARMONIOSO[1] * 2.0, sr), Bus::Esterno, -34.0, 0.0, 0.0),
            // le echi (§5.3): la ricerca la fa l’attrezzo; «eco» conta soltanto. Il filo arriva con
            // la cosa che risuona; il secondo strato (e la lastra incisa, che non è una voce) con
            // la risonanza, nella stanza dell’eco
            "eco" => {}
            "risuonata" => {
                if let Some(eco) = e.cosa.as_deref().and_then(sintonia::eco_della_cosa) {
                    self.eco_trovata(eco, false);
                }
            }
            // senza il Sintonizzatore al lavoro la risonanza è un’altra cosa (la scatola nera nella serra, il
            // Piccolo): niente secondo strato
            "risonanza" if self.sintonia_nel_turno => {
                let stanza = self.gioco.stanza.clone();
                for eco in sintonia::echi_della_stanza(&stanza) {
                    if eco.forma == Forma::Graffio {
                        self.graffio_della_lastra();
                        break;
                    }
                    if !eco.secondo.is_empty() && prima.risonate.iter().any(|r| r == eco.cosa) {
                        self.eco_trovata(eco, true);
                        break;
                    }
                }
            }
            "matrice" => {}
            "traduzione_completa" => {
                // nessun suono di vittoria: per tre secondi il brusio diventa un accordo di
                // voci tenute
                self.brusio.accordo(&ACCORDO, 3.0);
                if self.brusio_base > 0.0 {
                    self.brusio.guadagno.verso(self.brusio_base * db(4.0), 0.5, sr);
                    self.dopo(3.0, Azione::Brusio(self.brusio_base, 1.5));
                }
            }

            // ---- il visore
            "aria" => {
                if let Some(a) = e.a.as_ref().and_then(Value::as_f64) {
                    self.imposta_aria(a as f32);
                }
            }
            "protezione_fuga" => {
                // tre note d’allarme e nessun relè: «Adesso la tuta non mi protegge più da niente»
                for (k, f) in [988.0, 988.0, 740.0].into_iter().enumerate() {
                    self.suona(colpi::nota(f, 0.15, sr), Bus::Casco, -28.0, 0.0, k as f32 * 0.18);
                }
            }

            // ---- gli attrezzi (§5.7)
            "attrezzo" => match e.attrezzo.as_deref() {
                Some("multiscanner") => {
                    // il motorino arriva per la spalla; i segnali dei dati, nel casco
                    let c = colpi::motorino(&mut self.caso, sr);
                    if vuoto {
                        self.suona(c, Bus::Ossa, -12.0, 0.0, 0.0);
                    } else {
                        self.suona(c, Bus::Casco, -34.0, 0.3, 0.0);
                    }
                    for k in 0..6 {
                        let chiaro = self.caso.tra(-300.0, 1500.0);
                        self.suona(colpi::tic(chiaro, sr), Bus::Casco, -33.0, 0.0, 0.35 + k as f32 * 0.11);
                    }
                }
                Some("matrice") => {
                    // un aggancio: tre impulsi rapidi e un tono che si ferma
                    for k in 0..3 {
                        self.suona(colpi::nota(1400.0, 0.04, sr), Bus::Casco, -32.0, 0.0, k as f32 * 0.07);
                    }
                    self.suona(colpi::nota(1050.0, 0.35, sr), Bus::Casco, -33.0, 0.0, 0.25);
                }
                Some("sintonizzatore") => {
                    let c = colpi::sintonia(&mut self.caso, sr);
                    let bus = if vuoto { Bus::Casco } else { Bus::Em };
                    self.suona_in(super::Canale::Voci, c, bus, -26.0, 0.0, 0.0);
                }
                Some("taglierina") if !taglio_nel_turno => {
                    let c = colpi::taglierina_nel_guanto(1.8, &mut self.caso, sr);
                    self.suona(c, Bus::Ossa, -12.0, 0.0, 0.0);
                    if !vuoto {
                        let c = colpi::getto(1.4, &mut self.caso, sr);
                        self.suona(c, Bus::Esterno, -24.0, 0.15, 0.0);
                    }
                }
                _ => {}
            },

            // ---- per comando
            "reattore_ascoltato" => {
                // il mix toglie per otto secondi tutto il resto e lascia la nota sola
                self.fondi_mul.verso(db(-12.0), 0.8, sr);
                self.dopo(8.0, Azione::Fondi(1.0, 2.0));
            }
            "reattore_toccato" => {
                // la vibrazione «sale per il braccio fino ai denti»
                self.re_tocco.verso(db(9.0), 0.3, sr);
                self.dopo(3.0, Azione::Tocco(1.0, 1.0));
            }
            // la scatola nera di L.V. con la sua voce: soltanto il cavo che si innesta; la voce, sul nastro, viene dopo
            "scatola_nera" if self.voci_turno.contains(&Pezzo::Lv02a) && self.voci_radio.disponibili(&[Pezzo::Lv02a]) => {
                let c = colpi::scatto(&mut self.caso, sr);
                self.suona(c, Bus::Casco, -24.0, 0.2, 0.0);
            }
            "radio" | "scatola_nera" => {
                self.suona(colpi::squelch(sr), Bus::Altoparlante, -12.0, 0.0, 0.0);
                let c = super::colpi::Corpo::Fruscio(
                    super::colpi::Fruscio::nuovo(if e.evento == "radio" { 2.2 } else { 3.5 }, 0.1, (1300.0, 1900.0), 0.6, super::colpi::Filtro::Banda, sr).ruvido(0.6),
                );
                self.suona(c, Bus::Altoparlante, -20.0, 0.0, 0.1);
                self.suona(colpi::squelch(sr), Bus::Altoparlante, -14.0, 0.0, if e.evento == "radio" { 2.4 } else { 3.7 });
            }

            // ---- i segni a sorte
            "assestamento" => self.gemito(),
            "brusio_cala" => self.evento(Evento::SalaTace),
            "pareti_lampo" => {
                let c = colpi::scarica(&mut self.caso, sr);
                self.fuori(c, -24.0, 0.0, 0.0);
            }
            "crollo" => {
                // solo nella fuga: le ossa hanno già sei decibel in più
                let c = colpi::crollo(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -17.0, 0.0, 0.0);
            }
            "incrinature" => {
                for (k, p) in [-0.8, 0.0, 0.8].into_iter().enumerate() {
                    let c = colpi::crepa(&mut self.caso, sr);
                    self.fuori(c, -32.0, p, k as f32 * 0.35);
                }
            }

            // gli eventi che sono solo stato (il seme, il risuonatore, la nota, il
            // groviglio desto, i contatori senza suono) e quelli del visore che l’aria fa
            // già suonare (ambra, ipossia, protezione)
            _ => {}
        }
    }

    /// I finali (§4.6): il suono del mondo si ferma dove si ferma il testo.
    fn finale(&mut self, quale: Option<&str>, in_fuga: bool) {
        let sr = self.sr;
        // la musica della chiusura (06, §11): «Mani vuote» non ne ha, il reattore e basta.
        // Entra dove il mondo si è fatto silenzio: a «Due lettere» quando il fiato si è
        // fermato, agli altri sulla plancia del risveglio.
        if let Some(b) = quale.and_then(Brano::del_finale) {
            let quando = if quale == Some("due-lettere") { 10.0 } else { 14.0 };
            self.dopo(quando, Azione::Musica(b));
        }
        if quale == Some("due-lettere") {
            // «il visore non ha più niente da dirmi»: la ventola rallenta e si ferma; il
            // fiato si fa lento, poi l’ultimo
            self.ventola_spenta = true;
            self.ventola.giri.verso(0.15, 5.0, sr);
            self.ventola.g.verso(0.0, 6.0, sr);
            self.fiato.ultimi();
            if in_fuga {
                // «la nave trema, e poi, dopo tanto tempo, si muove. Mi porta con sé»
                let c = colpi::crollo(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -6.0, 0.0, 2.0);
                self.suona(colpi::salita(28.0, 18.0, 6.0, 0.3, sr), Bus::Ossa, -8.0, 0.0, 3.0);
            }
            self.dopo(24.0, Azione::Silenzio(6.0));
        } else {
            // il casco tolto nella stiva: «Il pavimento si avvicina. Dormo.»; poi la plancia
            self.dopo(4.0, Azione::Silenzio(6.0));
            self.dopo(12.0, Azione::Risveglio);
        }
    }

    /// La plancia del risveglio: il re, la ventilazione, il radar che non suona. Con il
    /// risuonatore, il brusio sale dalla stiva per l’aria.
    pub(super) fn risveglio(&mut self) {
        let sr = self.sr;
        let risuonatore = self.gioco.risuonatore_con_te;
        self.stanza = stanze::stanza("plancia");
        self.casa = true;
        self.spento = false;
        self.gioco.fuga = None;
        self.gioco.dialogo = None;
        self.gioco.seme_con_te = false;
        self.gioco.risuonatore_con_te = false;
        self.protezione = false;
        self.protezione_eff = false;
        self.stiva_viva = risuonatore;
        self.applica(0.1);
        self.aggiorna_membrana(false);
        self.ingresso.verso(db(-4.0), 6.0, sr);
    }

    // --------------------------------------------------------------------------------
    //  Il prototipo dei tre ambienti (la pagina di prova, i rendering)
    // --------------------------------------------------------------------------------

    pub(super) fn prototipo(&mut self, a: Ambiente) {
        let (id, tuta) = match a {
            Ambiente::Silenzio => ("", false),
            Ambiente::Plancia => ("plancia", false),
            Ambiente::Scafo => ("scafo", true),
            Ambiente::Vestibolo => ("vestibolo delle gole", true),
        };
        self.gioco.stanza = id.to_string();
        self.gioco.tuta = tuta;
        self.gioco.porta_interna = Some("aperta".to_string());
        self.gioco.risuonatore = Some("incastrato".to_string());
        self.gioco.aria = if tuta { Some(self.aria) } else { None };
        let nuova = stanze::stanza(id);
        if nuova.map(|s| s.id) != self.stanza.map(|s| s.id) {
            self.stanza = nuova;
            self.t_stanza = 0.0;
            self.t_gemito = self.caso.tra(20.0, 50.0);
        }
        self.tuta = tuta;
        self.casa = false;
        self.spento = false;
        self.protezione = tuta && self.aria < 30.0;
        self.protezione_eff = self.protezione;
        let rampa = if id == "scafo" { self.rampa * self.rampa } else { 1.0 };
        self.re_rampa.verso(rampa, 1.0, self.sr);
        self.applica(2.5);
    }

    pub(super) fn aria_prototipo(&mut self, v: f32) {
        self.gioco.aria = Some(v);
        self.imposta_aria(v);
        let p = self.tuta && self.aria < 30.0 && !self.gioco.in_fuga();
        if p != self.protezione {
            self.cambia_protezione(p, true);
        } else {
            self.applica(1.2);
        }
    }

    /// Gli eventi del prototipo.
    pub(super) fn evento(&mut self, e: Evento) {
        let sr = self.sr;
        match e {
            Evento::PrimoContatto => {
                // il multiscanner si impenna, e il brusio entra nella cuffia
                for _ in 0..14 {
                    let chiaro = self.caso.tra(-600.0, 1800.0);
                    let t = self.caso.tra(0.0, 1.2);
                    self.suona(colpi::tic(chiaro, sr), Bus::Casco, -30.0, 0.0, t);
                }
                self.brusio.guadagno.verso(0.0, 0.03, sr);
                self.dopo(0.3, Azione::Brusio(self.brusio_base, 0.8));
                self.suona(colpi::tic(0.0, sr), Bus::Casco, -30.0, 0.0, 1.0);
                self.suona(colpi::tic(0.0, sr), Bus::Casco, -30.0, 0.0, 1.06);
            }
            Evento::ToccaVenature => {
                if self.brusio_base > 0.0 {
                    self.brusio.guadagno.verso(self.brusio_base * db(8.0), 0.4, sr);
                    self.brusio.quanti.verso(self.brusio_quanti.max(16.0) + 8.0, 0.4, sr);
                    self.dopo(1.2, Azione::Brusio(self.brusio_base, 1.5));
                    self.dopo(1.2, Azione::BrusioQuanti(self.brusio_quanti, 1.5));
                    self.suona(colpi::tic(0.0, sr), Bus::Casco, -30.0, 0.0, 0.3);
                }
            }
            Evento::SalaTace => {
                // «come una sala piena che smette di parlare quando entro. Poi riprende»
                if self.brusio_base > 0.0 {
                    self.brusio.guadagno.verso(0.0, 2.0, sr);
                    self.dopo(5.0, Azione::Brusio(self.brusio_base, 4.0));
                }
            }
            Evento::Gemito => self.gemito(),
            Evento::Goccia => {
                let c = colpi::goccia(&mut self.caso, sr);
                let p = self.caso.tra(-0.7, 0.7);
                self.suona(c, Bus::Esterno, -30.0, p, 0.0);
            }
            Evento::Sorpresa => self.fiato.sorpresa(),
        }
    }

    /// «Qualcosa si assesta, con un gemito lungo e basso che ti arriva nei denti prima
    /// che nelle cuffie»: prima le ossa, poi la cuffia.
    pub(super) fn gemito(&mut self) {
        let corpo = colpi::gemito(&mut self.caso, self.sr);
        let p = self.caso.tra(-0.6, 0.6);
        let piu = if self.stanza.is_some_and(|s| s.id == "corridoio principale") { 3.0 } else { 0.0 };
        self.suona_in(super::Canale::Ambienti, corpo, Bus::Ossa, LIV_GEMITO + piu, 0.0, 0.0);
        self.suona_in(super::Canale::Ambienti, corpo, Bus::Esterno, LIV_GEMITO - 12.0 + piu, p, 0.3);
    }

    pub(super) fn evento_nave(&mut self, n: Nave) {
        let sr = self.sr;
        match n {
            Nave::Libera => {}
            Nave::Accostata => {
                // «a spinte corte»: i propulsori, dentro, sono colpi sordi nella struttura
                for k in 0..4 {
                    let t = k as f32 * 0.6 + self.caso.tra(0.0, 0.15);
                    let c = colpi::spinta(&mut self.caso, sr);
                    self.suona(c, Bus::Ossa, -4.0, 0.0, t);
                    self.suona(c, Bus::Esterno, -22.0, 0.0, t);
                }
            }
            Nave::Agganciata => {
                // «Due colpi sordi, che sento nelle ossa più che nelle orecchie»
                for t in [0.0, 0.45] {
                    let c = colpi::arpione(&mut self.caso, sr);
                    self.suona(c, Bus::Ossa, -11.0, 0.0, t);
                    self.suona(c, Bus::Esterno, -25.0, 0.0, t);
                }
                // «un urto lungo che fa tremare la plancia»
                let c = colpi::urto_lungo(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -15.0, 0.0, 1.6);
                self.suona(c, Bus::Esterno, -29.0, 0.0, 1.6);
            }
        }
    }

    pub(super) fn colpo_di_pioggia(&mut self, specie: Specie, g: f32, p: f32) {
        let sr = self.sr;
        let c = match specie {
            Specie::Lamiera => {
                let k = self.caso.indice(self.lastre.len());
                let lastra = self.lastre[k];
                colpi::lamiera(&lastra, &mut self.caso, sr)
            }
            Specie::Rele => {
                // un relè che scatta, e dopo un poco si riapre
                let chiude = colpi::rele(true, &mut self.caso, sr);
                let apre = colpi::rele(false, &mut self.caso, sr);
                let dopo = self.caso.tra(0.4, 6.0);
                self.suona_in(super::Canale::Ambienti, chiude, Bus::Esterno, g, p, 0.0);
                self.suona_in(super::Canale::Ambienti, apre, Bus::Esterno, g - 3.0, p, dopo);
                return;
            }
            Specie::Cigolio => colpi::cigolio(&mut self.caso, sr),
            Specie::Goccia => colpi::goccia(&mut self.caso, sr),
            Specie::Crepa => colpi::crepa(&mut self.caso, sr),
            Specie::Granello => colpi::granello(&mut self.caso, sr),
            Specie::Gancio => colpi::gancio(&mut self.caso, sr),
            Specie::Vetro => {
                let f = self.caso.tra(1800.0, 3200.0);
                colpi::vetro(f, sr)
            }
        };
        self.suona_in(super::Canale::Ambienti, c, Bus::Esterno, g, p, 0.0);
    }

    pub(super) fn prova(&mut self, nome: &str) {
        let sr = self.sr;
        let p = self.caso.tra(-0.5, 0.5);
        match nome {
            "lamiera" => self.colpo_di_pioggia(Specie::Lamiera, -32.0, p),
            "rele" => self.colpo_di_pioggia(Specie::Rele, -33.0, p),
            "cigolio" => self.colpo_di_pioggia(Specie::Cigolio, -35.0, p),
            "goccia" => self.colpo_di_pioggia(Specie::Goccia, -27.0, p),
            "crepa" => self.colpo_di_pioggia(Specie::Crepa, -36.0, p),
            "granello" => self.colpo_di_pioggia(Specie::Granello, -31.0, p),
            "gemito" => self.gemito(),
            "spinta" => {
                let c = colpi::spinta(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -4.0, 0.0, 0.0);
                self.suona(c, Bus::Esterno, -22.0, 0.0, 0.0);
            }
            "arpione" => {
                let c = colpi::arpione(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -2.0, 0.0, 0.0);
                self.suona(c, Bus::Esterno, -20.0, 0.0, 0.0);
            }
            "urto" => {
                let c = colpi::urto_lungo(&mut self.caso, sr);
                self.suona(c, Bus::Ossa, -11.0, 0.0, 0.0);
                self.suona(c, Bus::Esterno, -25.0, 0.0, 0.0);
            }
            "una_voce" => self.brusio.quanti.verso(1.0, 0.5, sr),
            "coro" => self.brusio.quanti.verso(16.0, 0.5, sr),
            _ => {}
        }
    }
}

#[cfg(test)]
mod prove {
    use super::super::*;

    /// Un turno scritto a mano, come lo manderebbe il ponte.
    fn turno(json: &str) -> Comando {
        Comando::Turno(serde_json::from_str(json).unwrap())
    }

    fn suona(m: &mut Mondo, secondi: f32) -> f32 {
        let mut buf = vec![kira::Frame::ZERO; 256];
        let mut massimo = 0.0f32;
        let n = (secondi * 48000.0 / 256.0) as usize;
        for _ in 0..n {
            m.rendi(&mut buf, 1.0 / 48000.0);
            for f in &buf {
                assert!(f.left.is_finite() && f.right.is_finite());
                massimo = massimo.max(f.left.abs()).max(f.right.abs());
            }
        }
        massimo
    }

    #[test]
    fn una_partita_corta_suona_e_non_si_rompe() {
        let (mut m, tx, _) = Mondo::nuovo(48000.0, 3);
        tx.send(turno(r#"{"stati": {"stanza": "plancia", "tuta": false, "fuga": "lontana", "aggancio": "lontano", "esito": "in_corso"},
                         "eventi": [{"evento": "inizio", "stanza": "plancia"}]}"#)).unwrap();
        let picco = suona(&mut m, 4.0);
        assert!(picco > 0.01, "la plancia tace");
        tx.send(turno(r#"{"stati": {"stanza": "plancia", "tuta": false, "fuga": "lontana", "aggancio": "accostato", "esito": "in_corso"},
                         "eventi": [{"evento": "accostamento"}]}"#)).unwrap();
        suona(&mut m, 3.0);
        tx.send(turno(r#"{"stati": {"stanza": "stiva", "tuta": true, "aria": 100, "fuga": "lontana", "aggancio": "fatto", "esito": "in_corso"},
                         "eventi": [{"evento": "stanza", "da": "plancia", "a": "stiva"}, {"evento": "vestizione"}]}"#)).unwrap();
        suona(&mut m, 5.0);
        tx.send(turno(r#"{"stati": {"stanza": "vestibolo delle gole", "tuta": true, "aria": 70, "fuga": "lontana",
                         "porta_interna": "aperta", "risuonatore": "incastrato", "esito": "in_corso"},
                         "eventi": [{"evento": "stanza", "da": "camera di compensazione", "a": "vestibolo delle gole"},
                                    {"evento": "primo_contatto"}, {"evento": "aria", "da": 80, "a": 70, "differenza": -10}]}"#)).unwrap();
        let picco = suona(&mut m, 5.0);
        assert!(picco > 0.005 && picco < 1.0, "il vestibolo: picco {picco}");
        // un evento che il suono non conosce non rompe niente
        tx.send(turno(r#"{"stati": {"stanza": "vestibolo delle gole", "tuta": true, "aria": 69, "esito": "in_corso"},
                         "eventi": [{"evento": "qualcosa_di_nuovo", "valore": 3}]}"#)).unwrap();
        suona(&mut m, 1.0);
    }

    /// Il livello efficace (dB) di `secondi` di mondo.
    fn livello(m: &mut Mondo, secondi: f32) -> f32 {
        let mut buf = vec![kira::Frame::ZERO; 256];
        let (mut somma, mut n) = (0.0f64, 0usize);
        for _ in 0..(secondi * 48000.0 / 256.0) as usize {
            m.rendi(&mut buf, 1.0 / 48000.0);
            for f in &buf {
                somma += (f.left * f.left + f.right * f.right) as f64 * 0.5;
                n += 1;
            }
        }
        10.0 * ((somma / n.max(1) as f64) + 1e-12).log10() as f32
    }

    /// Il vestibolo, a metà dell’aria: lo stato da cui si muore e a cui «annulla» riporta.
    const VESTIBOLO: &str = r#""stanza": "vestibolo delle gole", "tuta": true, "aria": 40, "fuga": "lontana",
        "porta_interna": "aperta", "risuonatore": "incastrato", "contatto": "avvenuto", "atto": 2"#;

    fn morte_nel_vestibolo(seme: u64) -> (Mondo, std::sync::mpsc::Sender<Comando>, f32) {
        let (mut m, tx, _) = Mondo::nuovo(48000.0, seme);
        tx.send(turno(&format!(r#"{{"stati": {{{VESTIBOLO}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 4.0);
        let vivo = livello(&mut m, 6.0);
        tx.send(turno(&format!(
            r#"{{"stati": {{{VESTIBOLO}, "esito": "persa"}}, "eventi": [{{"evento": "finale", "finale": "due-lettere", "esito": "persa"}}]}}"#
        )))
        .unwrap();
        // la musica della chiusura entra dieci secondi dopo il finale
        livello(&mut m, 12.0);
        (m, tx, vivo)
    }

    #[test]
    fn annullare_un_finale_riporta_il_mondo_di_prima() {
        // revisione 25, G2. Senza «annulla», «Due lettere» fa quello che deve: la musica della
        // chiusura sopra il mondo, poi il silenzio (la prova che lo scenario è quello vero)
        let (mut m, _tx, _) = morte_nel_vestibolo(5);
        assert_eq!(m.musica.brano(), Brano::DueLettere, "senza annulla dovrebbe suonare la chiusura");
        // il mondo tace a 30 s dal finale, la chiusura sfuma fino a 66 s: dopo, niente
        livello(&mut m, 60.0);
        let fine = livello(&mut m, 10.0);
        assert!(fine < -80.0, "senza annulla il mondo dovrebbe spegnersi: {fine:.1} dB");

        // con «annulla» dieci secondi dopo il finale: il ponte manda una ripresa, e il mondo
        // torna quello di prima, senza la musica della chiusura e senza il silenzio
        let (mut m, tx, vivo) = morte_nel_vestibolo(5);
        tx.send(turno(&format!(r#"{{"stati": {{{VESTIBOLO}, "esito": "in_corso"}}, "eventi": [{{"evento": "ripresa"}}]}}"#))).unwrap();
        livello(&mut m, 4.0);
        assert_eq!(m.musica.brano(), Brano::Silenzio, "dopo annulla la chiusura dovrebbe tacere");
        let dove_suonava_la_chiusura = livello(&mut m, 20.0);
        livello(&mut m, 26.0);
        let dove_era_il_silenzio = livello(&mut m, 12.0);
        assert!(
            (dove_suonava_la_chiusura - vivo).abs() < 4.0,
            "dopo annulla il mondo dovrebbe essere quello di prima: {dove_suonava_la_chiusura:.1} contro {vivo:.1} dB"
        );
        assert!(
            (dove_era_il_silenzio - vivo).abs() < 4.0,
            "dopo annulla il mondo non dovrebbe spegnersi: {dove_era_il_silenzio:.1} contro {vivo:.1} dB"
        );
        // e il fiato, fermato dagli ultimi respiri, è tornato
        assert!(m.fiato.acceso, "dopo annulla il fiato dovrebbe essere acceso");
        tx.send(Comando::Solo(Some("fiato".to_string()))).unwrap();
        let fiato = livello(&mut m, 12.0);
        assert!(fiato > -70.0, "dopo annulla il fiato dovrebbe sentirsi: {fiato:.1} dB");
    }

    /// La stiva alla fine della fuga, con il casco appena tolto: da qui partono i finali che si svegliano in plancia.
    const STIVA_ALLA_FINE: &str = r#""stanza": "stiva", "tuta": true, "aria": 22, "fuga": "iniziata", "aggancio": "fatto",
        "contatto": "avvenuto", "seme_con_te": true, "atto": 5"#;

    /// Il finale «Vivi», dalla stiva: il casco tolto, e il finale.
    fn finale_vivi(seme: u64) -> (Mondo, std::sync::mpsc::Sender<Comando>) {
        let (mut m, tx, _) = Mondo::nuovo(48000.0, seme);
        tx.send(turno(&format!(r#"{{"stati": {{{STIVA_ALLA_FINE}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 3.0);
        tx.send(turno(&format!(
            r#"{{"stati": {{{STIVA_ALLA_FINE}, "esito": "vinta"}}, "eventi": [{{"evento": "casco_tolto"}}, {{"evento": "finale", "finale": "vivi", "esito": "vinta"}}]}}"#
        )))
        .unwrap();
        (m, tx)
    }

    #[test]
    fn dal_finale_ai_titoli_non_tornano_la_plancia_ne_la_musica_del_finale() {
        // revisione 37, M12. Chi legge il finale per intero: il silenzio a 4 s, il risveglio sulla plancia a 12 s,
        // la musica del finale a 14 s (la prova che lo scenario è quello vero)
        let (mut m, _tx) = finale_vivi(5);
        livello(&mut m, 16.0);
        assert_eq!(m.stanza.map(|s| s.id), Some("plancia"), "senza uscire ci si sveglia in plancia");
        assert_eq!(m.musica.brano(), Brano::Vivi, "senza uscire suona la musica del finale");
        let plancia = livello(&mut m, 6.0);
        assert!(plancia > -60.0, "la plancia del risveglio dovrebbe sentirsi: {plancia:.1} dB");

        // Chi sceglie «Titoli di coda» cinque secondi dopo il finale: la pagina manda la stanza vuota (`taciSuono`),
        // e i titoli chiedono la loro canzone. Né la plancia né la musica del finale devono tornare
        let (mut m, tx) = finale_vivi(5);
        livello(&mut m, 5.0);
        tx.send(turno(r#"{"stati": {"stanza": "", "esito": "in_corso"}, "eventi": []}"#)).unwrap();
        tx.send(Comando::Musica(Brano::Titoli)).unwrap();
        livello(&mut m, 12.0);
        assert!(m.automazioni.is_empty(), "uscendo dal gioco quello che era programmato non deve più arrivare: {:?}", m.automazioni);
        assert_eq!(m.stanza.map(|s| s.id), None, "sotto i titoli è tornata una stanza");
        assert_eq!(m.musica.brano(), Brano::Titoli, "la musica del finale ha preso il posto della canzone dei titoli");
        // il mondo, senza la musica: silenzio, per tutto il tempo in cui prima tornava la plancia
        tx.send(Comando::Solo(Some("senza musica".to_string()))).unwrap();
        let mondo = livello(&mut m, 12.0);
        assert!(mondo < -80.0, "sotto i titoli di coda il mondo dovrebbe tacere: {mondo:.1} dB");
        assert_eq!(m.musica.brano(), Brano::Titoli);
    }

    #[test]
    fn la_scena_di_un_finale_prende_il_posto_del_mondo() {
        // documento 43, §13. Quando la scena comincia la pagina manda i suoi momenti (`mandaFinale` in suono.ts), e
        // quando finisce o chi guarda la salta manda il comando vuoto: qui con le parole della pagina, e con una
        // scena senza suoni suoi, per sentire soltanto quello che resta del mondo
        let scena = |valore: &str| serde_json::from_str::<Comando>(&format!(r#"{{"tipo": "finale", "valore": {valore}}}"#)).expect("il comando della pagina");
        // (a) com'è nel gioco: l'ultima mossa non manda il suo turno, e la scena parte sopra la stiva che suona
        let (mut m, tx, _) = Mondo::nuovo(48000.0, 5);
        tx.send(turno(&format!(r#"{{"stati": {{{STIVA_ALLA_FINE}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 3.0);
        let stiva = livello(&mut m, 3.0);
        assert!(stiva > -60.0, "la stiva dovrebbe sentirsi (la prova che lo scenario è quello vero): {stiva:.1} dB");
        tx.send(scena(r#"{"durata": 60.0, "da": 0}"#)).unwrap();
        livello(&mut m, 2.0);
        let sotto = livello(&mut m, 14.0);
        assert!(sotto < -80.0, "sotto la scena il mondo dovrebbe tacere: {sotto:.1} dB");

        // (b) se il turno del finale è già partito (il silenzio a 4 s, la plancia del risveglio a 12 s, la musica a
        // 14 s): quello che la regia aveva in programma non deve più arrivare, lo racconta la scena
        let (mut m, tx) = finale_vivi(5);
        livello(&mut m, 2.0);
        tx.send(scena(r#"{"durata": 60.0, "da": 0}"#)).unwrap();
        livello(&mut m, 2.0);
        assert!(m.automazioni.is_empty(), "con la scena quello che era programmato non deve più arrivare: {:?}", m.automazioni);
        let sotto = livello(&mut m, 16.0);
        assert!(sotto < -80.0, "sotto la scena la plancia del risveglio non deve tornare: {sotto:.1} dB");
        assert_eq!(m.musica.brano(), Brano::Silenzio, "la musica della chiusura la suona la scena, dal suo file");
        // la scena finisce: il mondo non torna (dopo vengono i titoli di coda, con la loro canzone)
        tx.send(scena("null")).unwrap();
        let dopo = livello(&mut m, 6.0);
        assert!(dopo < -80.0, "finita la scena il mondo dovrebbe tacere ancora: {dopo:.1} dB");
        assert_eq!(m.musica.brano(), Brano::Silenzio);
    }

    #[test]
    fn un_caricamento_ferma_la_voce_dell_anziano_e_i_colpi_che_aspettavano() {
        use super::super::musica_file::{Biblioteca, Pcm, Pezzo};
        // revisione 37, M13. (a) La voce registrata dell’Anziano: un caricamento in un’altra stanza la fa tacere
        let santuario = r#""stanza": "santuario centrale", "tuta": true, "aria": 60, "fuga": "lontana", "porta_interna": "aperta",
            "energia": "ripristinata", "contatto": "avvenuto", "atto": 4"#;
        let (mut m, tx, _) = Mondo::nuovo(48000.0, 9);
        let mut b = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
        b.inserisci(Pezzo::AN1, Pcm::da_frame(48000.0, (0..(48000.0 * 20.0) as usize).map(|n| {
            let v = 0.3 * (n as f32 * 0.05).sin();
            (v, v)
        })));
        m.musica.lettore_voce().biblioteca = Some(b);
        tx.send(turno(&format!(r#"{{"stati": {{{santuario}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 2.0);
        tx.send(turno(&format!(
            r#"{{"stati": {{{santuario}, "dialogo": "anziano", "nodo": "benvenuto", "esito": "in_corso"}}, "eventi": [{{"evento": "dialogo", "con": "anziano", "nodo": "benvenuto", "voce": "benvenuto"}}]}}"#
        )))
        .unwrap();
        livello(&mut m, 5.0);
        assert!(m.musica.voce_viva(), "l’Anziano dovrebbe parlare (la prova che lo scenario è quello vero)");
        tx.send(turno(&format!(r#"{{"stati": {{{VESTIBOLO}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 1.0);
        assert!(!m.musica.voce_viva(), "dopo un caricamento l’Anziano parla ancora sopra la stanza caricata");

        // (b) I colpi programmati con ritardo: «Due lettere» nella fuga ha il crollo a due secondi e la nave che
        // sale a tre. Un «annulla» subito dopo non deve portarli nella partita ripresa
        let in_fuga = r#""stanza": "vestibolo delle gole", "tuta": true, "aria": 3, "fuga": "iniziata", "porta_interna": "aperta",
            "contatto": "avvenuto", "atto": 5"#;
        let (mut m, tx, _) = Mondo::nuovo(48000.0, 9);
        tx.send(turno(&format!(r#"{{"stati": {{{in_fuga}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 2.0);
        // lo stato da cui «annulla» riporta: non deve avere colpi suoi che aspettano
        assert!(m.colpi.iter().all(|c| !c.in_attesa()));
        tx.send(turno(&format!(
            r#"{{"stati": {{{in_fuga}, "esito": "persa"}}, "eventi": [{{"evento": "finale", "finale": "due-lettere", "esito": "persa"}}]}}"#
        )))
        .unwrap();
        livello(&mut m, 0.5);
        assert!(m.colpi.iter().filter(|c| c.in_attesa()).count() >= 2, "il crollo e la salita dovrebbero aspettare il loro momento");
        tx.send(turno(&format!(r#"{{"stati": {{{in_fuga}, "esito": "in_corso"}}, "eventi": [{{"evento": "ripresa"}}]}}"#))).unwrap();
        livello(&mut m, 0.2);
        assert!(m.colpi.iter().all(|c| !c.in_attesa()), "dopo «annulla» il crollo arriva nella partita ripresa");
    }

    #[test]
    fn un_caricamento_rimette_a_posto_i_ganci_della_stiva_e_il_re_sullo_scafo() {
        use super::super::stanze::Specie;
        // revisione 37, M13 (c). I ganci della stiva tintinnano per un minuto e mezzo dopo l’urto dell’aggancio:
        // in una partita caricata l’urto non c’è appena stato
        let in_nave = |stanza: &str, aggancio: &str| format!(r#""stanza": "{stanza}", "tuta": false, "fuga": "lontana", "aggancio": "{aggancio}", "atto": 1"#);
        let ganci = |m: &Mondo| m.piogge.iter().any(|p| p.attiva && p.specie == Specie::Gancio);
        let (mut m, tx, _) = Mondo::nuovo(48000.0, 11);
        tx.send(turno(&format!(r#"{{"stati": {{{}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#, in_nave("stiva", "accostato")))).unwrap();
        livello(&mut m, 1.0);
        assert!(!ganci(&m), "senza l’aggancio i ganci non tintinnano");
        // l’aggancio dalla plancia, e poi giù in stiva: i ganci tintinnano
        tx.send(turno(&format!(r#"{{"stati": {{{}, "esito": "in_corso"}}, "eventi": [{{"evento": "stanza", "da": "stiva", "a": "plancia"}}]}}"#, in_nave("plancia", "accostato")))).unwrap();
        livello(&mut m, 1.0);
        tx.send(turno(&format!(r#"{{"stati": {{{}, "esito": "in_corso"}}, "eventi": [{{"evento": "arpioni"}}]}}"#, in_nave("plancia", "fatto")))).unwrap();
        livello(&mut m, 1.0);
        tx.send(turno(&format!(r#"{{"stati": {{{}, "esito": "in_corso"}}, "eventi": [{{"evento": "stanza", "da": "plancia", "a": "stiva"}}]}}"#, in_nave("stiva", "fatto")))).unwrap();
        livello(&mut m, 1.0);
        assert!(ganci(&m), "dopo l’urto dell’aggancio i ganci tintinnano (la prova che lo scenario è quello vero)");
        // un salvataggio di prima dell’aggancio, caricato adesso, nella stessa stiva
        tx.send(turno(&format!(r#"{{"stati": {{{}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#, in_nave("stiva", "accostato")))).unwrap();
        livello(&mut m, 1.0);
        assert!(!ganci(&m), "in una partita caricata i ganci tintinnano ancora per l’aggancio di prima");

        // Il re sullo scafo: uscendo dal boccaporto è pieno, e scende dopo cinque secondi. Un caricamento sullo scafo
        // in quei cinque secondi toglieva la discesa programmata, e il re restava pieno per tutto lo scafo
        let scafo = r#""stanza": "scafo", "tuta": true, "aria": 96, "fuga": "lontana", "aggancio": "fatto", "atto": 2"#;
        let (mut m, tx, _) = Mondo::nuovo(48000.0, 11);
        tx.send(turno(&format!(r#"{{"stati": {{{}, "tuta": true, "aria": 100, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#, r#""stanza": "stiva", "fuga": "lontana", "aggancio": "fatto", "atto": 1"#))).unwrap();
        livello(&mut m, 1.0);
        tx.send(turno(&format!(r#"{{"stati": {{{scafo}, "esito": "in_corso"}}, "eventi": [{{"evento": "stanza", "da": "stiva", "a": "scafo"}}, {{"evento": "boccaporto"}}]}}"#))).unwrap();
        livello(&mut m, 1.0);
        assert_eq!(m.re_rampa.meta(), 1.0, "appena fuori dal boccaporto il re è ancora pieno");
        tx.send(turno(&format!(r#"{{"stati": {{{scafo}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 12.0);
        assert!(m.re_rampa.meta() < 0.5 && m.re_rampa.v < 0.5, "dopo un caricamento sullo scafo il re resta pieno: {} (verso {})", m.re_rampa.v, m.re_rampa.meta());
    }

    #[test]
    fn il_colloquio_con_l_anziano_dice_se_e_il_primo_della_partita() {
        // revisione 37, M13 (d). Il canto del primo contatto si ricordava per mondo sonoro e non per partita. Se il
        // ponte dice nell’evento «dialogo» se il colloquio si apre per la prima volta in questa partita (`primo`),
        // vale quello; se non lo dice, resta il ricordo del mondo sonoro
        let santuario = r#""stanza": "santuario centrale", "tuta": true, "aria": 60, "fuga": "lontana", "porta_interna": "aperta",
            "energia": "ripristinata", "contatto": "avvenuto", "atto": 4"#;
        let apre = |primo: &str| {
            turno(&format!(
                r#"{{"stati": {{{santuario}, "dialogo": "anziano", "nodo": "benvenuto", "esito": "in_corso"}}, "eventi": [{{"evento": "dialogo", "con": "anziano", "nodo": "benvenuto"{primo}}}]}}"#
            ))
        };
        // un mondo nuovo (dopo «Continua»), in una partita dove l’Anziano ha già parlato: il canto non deve tornare
        let (mut m, tx, _) = Mondo::nuovo(48000.0, 13);
        tx.send(turno(&format!(r#"{{"stati": {{{santuario}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 0.5);
        assert!(!m.musica.canto_gia_sentito());
        tx.send(apre(r#", "primo": false"#)).unwrap();
        livello(&mut m, 0.5);
        assert!(m.musica.canto_gia_sentito(), "il ponte dice che non è il primo colloquio: il canto non deve tornare");
        // dopo un «annulla» che riporta a prima del primo colloquio: il canto deve poterci essere di nuovo
        tx.send(turno(&format!(r#"{{"stati": {{{santuario}, "esito": "in_corso"}}, "eventi": [{{"evento": "ripresa"}}]}}"#))).unwrap();
        livello(&mut m, 0.5);
        tx.send(apre(r#", "primo": true"#)).unwrap();
        livello(&mut m, 0.5);
        assert!(!m.musica.canto_gia_sentito(), "il ponte dice che è il primo colloquio: il canto deve poter tornare");
        // un ponte che non lo dice: come prima
        tx.send(apre("")).unwrap();
        livello(&mut m, 0.5);
        assert!(!m.musica.canto_gia_sentito());
    }

    #[test]
    fn la_protezione_vitale_accesa_e_spenta_in_fretta_non_resta_accesa() {
        // revisione 37, L21. La cuffia si spegne 0,75 s dopo l’allarme e si riaccende 0,15 s dopo i relè: se la
        // protezione si accende e si spegne in meno di 0,6 s, lo spegnimento programmato prima arrivava dopo
        let in_tuta = |protezione: bool, aria: u32| {
            turno(&format!(
                r#"{{"stati": {{"stanza": "vestibolo delle gole", "tuta": true, "aria": {aria}, "protezione": {protezione}, "fuga": "lontana",
                "porta_interna": "aperta", "contatto": "avvenuto", "atto": 2, "esito": "in_corso"}}, "eventi": []}}"#
            ))
        };
        let (mut m, tx, _) = Mondo::nuovo(48000.0, 17);
        tx.send(turno(&format!(r#"{{"stati": {{{VESTIBOLO}, "esito": "in_corso"}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 1.0);
        // con i suoi tempi: accesa, e dopo i relè la cuffia è spenta
        tx.send(in_tuta(true, 29)).unwrap();
        livello(&mut m, 1.5);
        assert!(m.protezione_eff, "la protezione dovrebbe essere accesa anche per il suono");
        tx.send(in_tuta(false, 31)).unwrap();
        livello(&mut m, 1.5);
        assert!(!m.protezione_eff);
        // in fretta: accesa, e spenta tre decimi dopo (una ricarica, un «annulla» che non è una ripresa)
        tx.send(in_tuta(true, 29)).unwrap();
        livello(&mut m, 0.3);
        tx.send(in_tuta(false, 31)).unwrap();
        livello(&mut m, 3.0);
        assert!(!m.protezione && !m.protezione_eff, "la protezione è spenta per il gioco e resta accesa per il suono");
    }

    /// Il Ponte con l’energia, in tuta: dove la postazione si usa.
    const PONTE: &str = r#""stanza": "ponte di comando", "tuta": true, "aria": 92, "fuga": "lontana", "porta_interna": "aperta",
        "energia": "ripristinata", "contatto": "avvenuto", "atto": 3, "esito": "in_corso""#;

    /// Sul Ponte, con i colpi soltanto: il suono della mappa senza il resto del mondo.
    fn sul_ponte(seme: u64) -> (Mondo, std::sync::mpsc::Sender<Comando>) {
        let (mut m, tx, _) = Mondo::nuovo(48000.0, seme);
        tx.send(turno(&format!(r#"{{"stati": {{{PONTE}}}, "eventi": [{{"evento": "caricamento"}}]}}"#))).unwrap();
        livello(&mut m, 4.0);
        tx.send(Comando::Solo(Some("voci".to_string()))).unwrap();
        livello(&mut m, 2.0);
        (m, tx)
    }

    fn usa_la_postazione(tx: &std::sync::mpsc::Sender<Comando>) {
        tx.send(turno(&format!(r#"{{"stati": {{{PONTE}}}, "eventi": [{{"evento": "postazione"}}]}}"#))).unwrap();
    }

    #[test]
    fn la_mappa_stellare_suona_piano_sui_tempi_dell_animazione() {
        use super::{MAPPA_RITIRO, MAPPA_ROTTA, MAPPA_STELLA};
        for seme in [3, 7, 19] {
            let (mut m, tx) = sul_ponte(seme);
            usa_la_postazione(&tx);
            // «Le postazioni si accendono una dopo l’altra lungo la sala, senza un suono»
            let postazioni = livello(&mut m, MAPPA_STELLA - 0.1);
            assert!(m.colpi.iter().any(|c| c.momento), "la mappa ha le sue note");
            // l’immagine che si forma e i tre soli, fino a che la rotta parte
            let immagine = livello(&mut m, MAPPA_ROTTA.0 - MAPPA_STELLA);
            // il viaggio
            let viaggio = livello(&mut m, MAPPA_ROTTA.1 - MAPPA_ROTTA.0);
            // il nostro sole, fino al rientro
            let mut buf = vec![kira::Frame::ZERO; 256];
            let (mut somma, mut n, mut picco) = (0.0f64, 0usize, 0.0f32);
            for _ in 0..((MAPPA_RITIRO - MAPPA_ROTTA.1) * 48000.0 / 256.0) as usize {
                m.rendi(&mut buf, 1.0 / 48000.0);
                for f in &buf {
                    somma += (f.left * f.left + f.right * f.right) as f64 * 0.5;
                    picco = picco.max(f.left.abs()).max(f.right.abs());
                    n += 1;
                }
            }
            let casa = 10.0 * ((somma / n as f64) + 1e-12).log10() as f32;
            println!("seme {seme}: postazioni {postazioni:.1}, immagine {immagine:.1}, viaggio {viaggio:.1}, casa {casa:.1} dB; picco {picco:.3}");
            assert!(postazioni < immagine - 12.0, "le postazioni tacciono: {postazioni:.1} contro {immagine:.1} dB");
            // sottovoce: si sente, e resta lontana dai colpi veri (il clic armonioso, il gong)
            for (che, liv) in [("l’immagine", immagine), ("il viaggio", viaggio), ("il nostro sole", casa)] {
                assert!(liv > -50.0 && liv < -28.0, "{che} dovrebbe stare sottovoce: {liv:.1} dB");
            }
            assert!(picco < 0.12, "nessun picco: {picco:.3}");
            // finita la mappa non resta niente
            livello(&mut m, 4.0);
            assert!(!m.colpi.iter().any(|c| c.momento), "le note della mappa finiscono da sole");
        }
    }

    #[test]
    fn alle_postazioni_la_soglia_dell_atto_quattro_sfuma() {
        let (mut m, tx) = sul_ponte(9);
        m.musica.avvia(Brano::Atto4);
        livello(&mut m, 1.0);
        assert_eq!(m.musica.brano(), Brano::Atto4);
        usa_la_postazione(&tx);
        livello(&mut m, 0.5);
        assert_eq!(m.musica.brano(), Brano::Silenzio, "la musica dell'atto IV non deve stare sotto le note della mappa");
    }

    #[test]
    fn la_grande_porta_fa_partire_il_suo_tema_e_le_postazioni_lo_fanno_sfumare() {
        let (mut m, tx) = sul_ponte(5);
        tx.send(turno(&format!(r#"{{"stati": {{{PONTE}}}, "eventi": [{{"evento": "grande_porta"}}]}}"#))).unwrap();
        livello(&mut m, 1.0);
        assert_eq!(m.musica.brano(), Brano::GrandePorta, "con la porta che si apre suona il tema");
        usa_la_postazione(&tx);
        livello(&mut m, 0.5);
        assert_eq!(m.musica.brano(), Brano::Silenzio, "alle postazioni il tema lascia il posto alla mappa");
        // caricando una partita con la porta già aperta il tema non riparte
        tx.send(turno(&format!(r#"{{"stati": {{{PONTE}}}, "eventi": [{{"evento": "caricamento"}}, {{"evento": "grande_porta"}}]}}"#))).unwrap();
        livello(&mut m, 1.0);
        assert_ne!(m.musica.brano(), Brano::GrandePorta);
    }

    #[test]
    fn la_mappa_stellare_se_ne_va_con_il_turno_dopo() {
        let (mut m, tx) = sul_ponte(7);
        usa_la_postazione(&tx);
        livello(&mut m, 4.0);
        let accordo = livello(&mut m, 2.0);
        // chi gioca va avanti a metà: le note sfumano, e il fondo torna
        tx.send(turno(&format!(r#"{{"stati": {{{PONTE}}}, "eventi": [{{"evento": "sistema"}}]}}"#))).unwrap();
        livello(&mut m, 2.5);
        assert!(!m.colpi.iter().any(|c| c.momento), "al turno dopo le note della mappa se ne vanno");
        assert_eq!(m.fondo_mul.meta(), 1.0, "e il fondo torna");
        assert!(!m.automazioni.iter().any(|a| matches!(a.azione, Azione::Fondo(..))));
        let dopo = livello(&mut m, 3.0);
        assert!(dopo < accordo - 20.0, "dopo: {dopo:.1} dB, con l’accordo {accordo:.1} dB");
        // e una mappa nuova (un caricamento, poi di nuovo la postazione) suona intera
        usa_la_postazione(&tx);
        livello(&mut m, 4.0);
        let di_nuovo = livello(&mut m, 2.0);
        assert!((di_nuovo - accordo).abs() < 3.0, "la seconda volta: {di_nuovo:.1} contro {accordo:.1} dB");
    }
}
