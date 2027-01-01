//! Il mondo sonoro: tutti gli strati del suono in un solo `Sound` di kira, mescolati
//! lungo le cinque strade della bibbia sonora (§1.1): l’aria, il guscio del casco, la
//! cuffia, il casco, le ossa. Tutto è sintetizzato qui dentro, in tempo reale:
//! nessun campione registrato (decisione dell’autore, 15 ottobre 2026; bibbia, §10).
//!
//! Il gioco manda un turno alla volta (`Comando::Turno`): gli stati e gli eventi che il
//! ponte calcola, così come sono. La regia (regia.rs) ne ricava la stanza, la scena del
//! mix e il suono di ogni evento; le stanze sono in stanze.rs, gli strati continui in
//! fondi.rs e ambienti.rs, i colpi in colpi.rs. Le scene del prototipo
//! (`Comando::Ambiente` e gli altri) restano per la pagina di prova e per i rendering.
//!
//! La pagina manda comandi per un canale; il thread dell’audio li legge a ogni blocco.
//! Lo stesso motore gira anche fuori dall’app, in `examples/`, per rendere gli ambienti
//! e le partite su file e misurarli.

pub mod ambienti;
pub mod brusio;
pub mod colpi;
pub mod dsp;
pub mod fiato;
pub mod finale;
pub mod fondi;
pub mod interfaccia;
pub mod intro;
pub mod livelli;
pub mod musica;
pub mod musica_file;
pub mod prese_william;
pub mod racconto;
pub mod re;
mod regia;
pub mod sintonia;
pub mod riverbero;
pub mod stanze;
pub mod stato;
pub mod voce;
pub mod voce_anziano;
pub mod voci_nave;

use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::Arc;

use kira::info::Info;
use kira::sound::{Sound, SoundData};
use kira::Frame;
use serde::{Deserialize, Serialize};

use ambienti::{Acufene, Battito, Canale as CanaleRadio, Crepitio, Fondo, FormaRonzio, Groviglio, Ronzio, Soffio, Toppe, Tremito};
use brusio::Brusio;
use colpi::{Bus, Canale, Colpo, Corpo, Lastra};
use dsp::{db, morbido, Biquad, Caso, Inseguitore, Pettine, Scorrevole, UnPolo};
use fiato::Fiato;
use finale::Finale;
use fondi::{Pompe, Ventilazione, Ventola};
use intro::Intro;
use livelli::Lineari;
use musica::Musica;
use re::Re;
use riverbero::Riverbero;
use sintonia::{Profilo, Spostatore};
use stanze::{Specie, Stanza};
use voce::Voce;
use voci_nave::VociNave;
use racconto::Racconto;
use musica_file::{Lettore, Pezzo};

pub use interfaccia::Gesto;
pub use livelli::Livelli;
pub use musica::Brano;
pub use regia::EVENTI_NOTI;
pub use stato::{EventoGioco, StatiGioco, TurnoSuono};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Ambiente {
    Silenzio,
    Plancia,
    Scafo,
    Vestibolo,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Nave {
    Libera,
    Accostata,
    Agganciata,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Evento {
    PrimoContatto,
    ToccaVenature,
    SalaTace,
    Gemito,
    Goccia,
    Sorpresa,
}

/// I cursori e le opzioni del suono (06, §9.2; bibbia sonora, §2.5). I volumi vanno
/// da 0 a 1, come i cursori; il motore li sente al quadrato, come l’orecchio.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Mix {
    pub generale: f32,
    pub ambienti: f32,
    pub effetti: f32,
    pub voci: f32,
    /// la musica (06, §9.2: il quinto cursore)
    pub musica: f32,
    /// il tocco dei pulsanti: un cursore a parte, non è un effetto del mondo
    pub interfaccia: f32,
    /// il parlato (06, §9.2): le voci registrate, del narratore e dei personaggi
    pub parlato: f32,
    /// la voce di William, il racconto letto da Leonardo Tomassetti (documento 41): l’opzione «Voce di William»
    pub william: bool,
    /// i due canali sommati, con le differenze di volume
    pub mono: bool,
    /// la dinamica ridotta: per chi gioca piano o di notte (3:1 sopra −30 dBFS)
    pub dinamica_ridotta: bool,
    /// riduci i suoni intensi: le ossa e i bassi profondi a −12 dB, niente picchi,
    /// niente battito né fischio nell’anticamera
    pub intensi_ridotti: bool,
}

impl Default for Mix {
    fn default() -> Self {
        Mix { generale: 1.0, ambienti: 1.0, effetti: 1.0, voci: 1.0, musica: 1.0, interfaccia: 1.0, parlato: 1.0, william: true, mono: false, dinamica_ridotta: false, intensi_ridotti: false }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(tag = "tipo", content = "valore", rename_all = "snake_case")]
pub enum Comando {
    /// un turno del gioco: gli stati e gli eventi del suono, come li manda il ponte
    Turno(TurnoSuono),
    /// i cursori e le opzioni
    Mix(Mix),
    /// la pausa, il diario, i pannelli: il mondo si abbassa, non si ferma
    Pausa(bool),
    /// il mix d’autore: i livelli dei canali in dB (la console di regia)
    Livelli(Livelli),
    /// l'intro comincia, con i momenti dell'animatic (`Some`), o si ferma (`None`)
    Intro(Option<intro::DatiIntro>),
    /// la scena di un finale comincia, o salta avanti, con i suoi momenti (`Some`), o si ferma (`None`)
    Finale(Option<finale::DatiFinale>),
    /// un tocco su un pulsante: il suono dell’interfaccia (bibbia sonora, §5.8)
    Tocco(Gesto),
    /// il menu principale: il mondo tace, l’interfaccia è tutta membrana, e suona la musica
    /// del menu (`true`); o se ne va (`false`)
    Menu(bool),
    /// un brano della musica, a comando (le prove e i rendering; di solito lo accende la regia;
    /// i titoli di coda lo chiedono dalla pagina)
    Musica(Brano),
    /// tutta la musica sfuma in tanti secondi (la fine dei titoli di coda, nel nero)
    Sfuma(f32),
    /// l'inno degli alieni, dal colloquio con l'Anziano: `true` «Ascolta il canto», `false` lo interrompe
    Inno(bool),
    /// la voce di William (documento 41): F2 la ridice, un tasto la zittisce, una risposta sotto il mouse la fa dire
    Racconto(AzioneRacconto),
    // ---- il prototipo dei tre ambienti (la pagina di prova, i rendering)
    Ambiente(Ambiente),
    /// la cifra dell’aria, da 0 a 100
    Aria(f32),
    Nave(Nave),
    /// sullo scafo: quanto si è vicini alla rampa della Santa Maria (1 sopra, 0 lontano)
    Rampa(f32),
    Cammina(bool),
    Sforzo(bool),
    Evento(Evento),
    /// il volume generale, in dB
    Volume(f32),
    /// per le misure: suona solo uno strato («re», «ventilazione», «pompe», «ventola»,
    /// «fiato», «brusio», «voci», «segnali», «fruscio», «stanza», «musica», «filo»), o tutti
    /// tranne uno («senza filo»); `None` li riaccende
    Solo(Option<String>),
    /// sfuma tutto e chiude
    Ferma,
    /// per le prove: fa suonare un colpo per nome («lamiera», «rele», «cigolio»,
    /// «goccia», «crepa», «granello», «gemito», «spinta», «arpione», «urto»), o mette
    /// il brusio a una voce sola («una_voce») o al coro («coro»)
    Prova(String),
}

/// Che cosa la pagina chiede alla voce di William.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AzioneRacconto {
    /// F2, e il pulsante «ridici»: le voci da capo; prima quelle interrotte andando avanti, poi quelle dell’ultimo turno
    Ridici,
    /// un tasto, Esc: William tace di colpo
    Zitto,
    /// il pulsante «basta»: chiunque stia parlando tace
    Basta,
    /// una risposta di un dialogo sotto il mouse: la sigla della sua presa
    Anteprima(String),
}

const S_RE: u32 = 1;
const S_VENTILAZIONE: u32 = 2;
const S_POMPE: u32 = 4;
const S_VENTOLA: u32 = 8;
const S_FIATO: u32 = 16;
const S_BRUSIO: u32 = 32;
const S_VOCI: u32 = 64;
const S_SEGNALI: u32 = 128;
const S_FRUSCIO: u32 = 256;
const S_STANZA: u32 = 512;
const S_MUSICA: u32 = 1024;
const S_FILO: u32 = 2048;

fn maschera(solo: Option<&str>) -> u32 {
    match solo {
        None => u32::MAX,
        Some(s) if s.starts_with("senza ") => !maschera(Some(&s["senza ".len()..])),
        Some("re") => S_RE,
        Some("ventilazione") => S_VENTILAZIONE,
        Some("pompe") => S_POMPE,
        Some("ventola") => S_VENTOLA,
        Some("fiato") => S_FIATO,
        Some("brusio") => S_BRUSIO,
        Some("voci") => S_VOCI,
        Some("segnali") => S_SEGNALI,
        Some("fruscio") => S_FRUSCIO,
        Some("stanza") => S_STANZA,
        Some("musica") => S_MUSICA,
        Some("filo") => S_FILO,
        Some(_) => 0,
    }
}

/// Quello che la pagina può leggere mentre il mondo suona.
#[derive(Default)]
pub struct StatoMondo {
    fase: AtomicU32,
    al_minuto: AtomicU32,
    livello: AtomicU32,
    protezione: AtomicBool,
    voci: AtomicU32,
    /// William sta parlando (documento 41): con Esc la pagina lo zittisce, invece di aprire la pausa
    racconto: AtomicBool,
    /// qualcuno parla, o ha ancora qualcosa da dire in questo turno: il pulsante «ridici» diventa «basta»
    parlato: AtomicBool,
}

#[derive(Serialize, Clone, Debug)]
pub struct Istantanea {
    /// dove siamo nel respiro (0–1), −1 fra un respiro e l’altro
    pub fase: f32,
    pub respiri_al_minuto: f32,
    pub livello_db: f32,
    pub protezione: bool,
    pub voci: u32,
    pub racconto: bool,
    pub parlato: bool,
}

impl StatoMondo {
    pub fn istantanea(&self) -> Istantanea {
        Istantanea {
            fase: f32::from_bits(self.fase.load(Ordering::Relaxed)),
            respiri_al_minuto: f32::from_bits(self.al_minuto.load(Ordering::Relaxed)),
            livello_db: f32::from_bits(self.livello.load(Ordering::Relaxed)),
            protezione: self.protezione.load(Ordering::Relaxed),
            voci: self.voci.load(Ordering::Relaxed),
            racconto: self.racconto.load(Ordering::Relaxed),
            parlato: self.parlato.load(Ordering::Relaxed),
        }
    }
}

/// Una pioggia di eventi: a intervalli casuali, un colpo della sua specie.
#[derive(Clone, Copy)]
struct Pioggia {
    specie: Specie,
    intervallo: (f32, f32),
    guadagno: (f32, f32),
    attiva: bool,
    prossimo: f32,
}

impl Pioggia {
    const SPENTA: Pioggia = Pioggia { specie: Specie::Lamiera, intervallo: (60.0, 60.0), guadagno: (-60.0, -60.0), attiva: false, prossimo: 0.0 };

    fn accendi(&mut self, specie: Specie, intervallo: (f32, f32), guadagno: (f32, f32), caso: &mut Caso) {
        let era = self.attiva && self.specie == specie;
        self.specie = specie;
        self.intervallo = intervallo;
        self.guadagno = guadagno;
        if !era {
            self.prossimo = caso.tra(intervallo.0 * 0.3, intervallo.1);
        }
        self.attiva = true;
    }

    /// Vero quando è il momento di un colpo.
    fn passo(&mut self, dt: f32, caso: &mut Caso) -> bool {
        if !self.attiva {
            return false;
        }
        self.prossimo -= dt;
        if self.prossimo <= 0.0 {
            self.prossimo = caso.tra(self.intervallo.0, self.intervallo.1);
            return true;
        }
        false
    }
}

const PIOGGE: usize = 6;

/// L’anello del Piccolo (§5.3): la voce giovane che «gira su se stessa», identica a ogni giro.
#[derive(Clone, Copy)]
struct Anello {
    voce: Profilo,
    seme: u64,
    /// i secondi al prossimo giro, e quelli che restano all’anello
    prossimo: f32,
    restano: f32,
    /// i giri fatti da quando la sua domanda è a schermo
    giri: u32,
    /// finché si parla con l’eco, l’anello non si ferma
    in_dialogo: bool,
    /// il giro è la voce registrata (documento 35), non il filo
    registrato: bool,
    /// come finisce, quando il dialogo lo dice: «taciuto» e «arrivati»
    chiudi: Option<Chiusura>,
}

/// La voce dei nomi nella fuga (fuga.fav, U2; documento 10, §5.3).
#[derive(Clone, Copy, Debug)]
struct Elenco {
    /// i secondi al prossimo nome: a ognuno il traduttore fa un tic
    nome: f32,
    /// i secondi alla fine dell’elenco: c’è solo per chi si ferma ad ascoltarlo
    fine: Option<f32>,
}

/// Come si chiude l’anello del Piccolo nel dialogo (equipaggio.fav).
#[derive(Clone, Copy, Debug, PartialEq)]
enum Chiusura {
    /// «taciuto»: il giro che suona finisce, e non ne comincia un altro
    Subito,
    /// «arrivati»: «La domanda gira ancora una volta», a metà, e poi non ricomincia
    UnGiroAncora,
}

/// Quello che aspetta la fine delle voci della nave: il brusio che torna, il fiato che riprende,
/// il fruscio della registrazione.
#[derive(Clone, Copy, Default)]
struct DopoLeVoci {
    brusio: bool,
    ascolto: bool,
    fruscio: bool,
}

/// Le voci di un turno, nell’ordine del testo: il racconto di William, la nave con la voce di servizio, la radio e il
/// nastro, la battuta dell’Anziano. Servono a F2 e al pulsante «ridici». I posti si prendono una volta sola: il turno
/// arriva nel thread audio.
#[derive(Default)]
struct VociDelTurno {
    prese: Vec<Pezzo>,
    poi: Vec<racconto::Poi>,
    nave: Vec<Pezzo>,
    radio: Vec<Pezzo>,
    anziano: Option<Pezzo>,
    /// fra quante mosse si dimenticano (soltanto quelle interrotte)
    mosse: u8,
}

impl VociDelTurno {
    fn nuove() -> Self {
        let posti = 16;
        VociDelTurno {
            prese: Vec::with_capacity(posti),
            poi: Vec::with_capacity(posti),
            nave: Vec::with_capacity(posti),
            radio: Vec::with_capacity(posti),
            anziano: None,
            mosse: 0,
        }
    }

    fn svuota(&mut self) {
        self.prese.clear();
        self.poi.clear();
        self.nave.clear();
        self.radio.clear();
        self.anziano = None;
        self.mosse = 0;
    }

    fn vuote(&self) -> bool {
        self.prese.is_empty() && self.poi.is_empty() && self.nave.is_empty() && self.radio.is_empty() && self.anziano.is_none()
    }

    /// Le stesse voci di un altro turno.
    fn come(&mut self, v: &VociDelTurno) {
        self.svuota();
        metti(&mut self.prese, v.prese.iter().copied());
        metti(&mut self.poi, v.poi.iter().copied());
        metti(&mut self.nave, v.nave.iter().copied());
        metti(&mut self.radio, v.radio.iter().copied());
        self.anziano = v.anziano;
    }
}

/// Mette in `v` quello che ci sta, senza chiedere altra memoria.
fn metti<T>(v: &mut Vec<T>, cose: impl Iterator<Item = T>) {
    let liberi = v.capacity() - v.len();
    v.extend(cose.take(liberi));
}

#[derive(Clone, Copy, Debug)]
enum Azione {
    /// il brusio verso un volume (lineare), in secondi
    Brusio(f32, f32),
    BrusioQuanti(f32, f32),
    RadioFine,
    /// il casco si blocca: la tuta diventa vera per il suono
    Tuta,
    /// il re nelle ossa sullo scafo: (quanto, 0–1; secondi)
    Rampa(f32, f32),
    /// i fondi della Santa Maria per un attimo: (moltiplicatore, secondi)
    Fondi(f32, f32),
    /// il fondo del relitto per un attimo: (moltiplicatore, secondi)
    Fondo(f32, f32),
    /// la voce in primo piano: (volume lineare, secondi)
    Filo(f32, f32),
    /// il re toccato: il moltiplicatore nelle ossa
    Tocco(f32, f32),
    /// la protezione vitale arriva dopo i relè: la cuffia si spegne (o si riaccende)
    Protezione(bool),
    /// il fiato torna come prima
    Ascolto(bool),
    /// tutto scende a zero, in secondi
    Silenzio(f32),
    /// la plancia del risveglio, alla fine
    Risveglio,
    /// la musica di una chiusura
    Musica(Brano),
    /// chi parla nel filo, da adesso (il Sintonizzatore, §5.3)
    Voce(Profilo),
    /// la voce dei nomi ne dice uno in più (§5.3)
    Nome,
}

#[derive(Clone, Copy, Debug)]
struct Automazione {
    tra: f32,
    azione: Azione,
}

const MAX_COLPI: usize = 128;

pub struct Mondo {
    sr: f32,
    rx: Receiver<Comando>,
    stato: Arc<StatoMondo>,
    caso: Caso,
    maschera: u32,
    // --- lo stato del gioco, per il suono
    gioco: StatiGioco,
    stanza: Option<&'static Stanza>,
    /// il gioco manda i turni (altrimenti: il prototipo dei tre ambienti)
    modo_gioco: bool,
    /// la tuta per il suono: diventa vera quando il casco si blocca
    tuta: bool,
    /// il casco tolto nella stiva, alla fine
    casa: bool,
    /// la fine: dopo il silenzio, il mondo non riparte da sé
    spento: bool,
    /// la protezione vitale come la dice il gioco, e come la sente il suono (dopo i relè)
    protezione: bool,
    protezione_eff: bool,
    /// la fine con il risuonatore: il brusio sale dalla stiva, per l’aria
    stiva_viva: bool,
    /// il dialogo del turno prima: la voce dell’eco si spegne quando finisce
    prima_dialogo: Option<String>,
    aria: f32,
    nave: Nave,
    rampa: f32,
    t_stanza: f32,
    t_aggancio: f32,
    ventola_spenta: bool,
    /// quanta membrana c’è nell’interfaccia (0–1), e dove sta andando: i tocchi la seguono
    membrana: f32,
    membrana_meta: f32,
    // --- la musica: i suoi strati, la sua sala, il suo cursore
    musica: Musica,
    riverbero_musica: Riverbero,
    c_musica: Scorrevole,
    /// il canale del parlato: segue il suo cursore, senza ancora niente che ci passi
    c_parlato: Scorrevole,
    // --- gli strati
    re: Re,
    re_pavimento: Biquad,
    re_taglio: Scorrevole,
    re_aria: Scorrevole,
    re_ossa: Scorrevole,
    re_tocco: Scorrevole,
    re_rampa: Scorrevole,
    ventilazione: Ventilazione,
    pompe: Pompe,
    pompe_pavimento: Biquad,
    pompe_taglio: Scorrevole,
    fondi_mul: Scorrevole,
    ventola: Ventola,
    fiato: Fiato,
    fiato_g: Scorrevole,
    brusio: Brusio,
    brusio_base: f32,
    brusio_quanti: f32,
    brusio_via: Bus,
    filo: Voce,
    filo_g: Scorrevole,
    /// lo spostamento di frequenza del filo (§5.3: +60–90 Hz), e di quanto sposta adesso
    spostatore: Spostatore,
    filo_shift: Scorrevole,
    /// l’anello del Piccolo: quattro secondi che ricominciano uguali
    anello: Option<Anello>,
    elenco: Option<Elenco>,
    /// le voci della nave (documento 35), registrate: al posto del filo, quando ci sono i file
    voci_nave: VociNave,
    /// la voce di William (documento 41): il racconto, letto da Leonardo Tomassetti
    racconto: Racconto,
    /// Yusuf e la scatola nera di L.V. (documento 35): la radio e il nastro ce l’hanno già nel file, ed escono
    /// asciutti
    voci_radio: VociNave,
    /// nel turno c’è il Sintonizzatore al lavoro: una risonanza può essere il secondo strato di un’eco (senza, è
    /// la scatola nera o il Piccolo, che fanno salire le risonanze anche loro)
    sintonia_nel_turno: bool,
    /// le battute che il ponte ha mandato in questo turno (l’evento «voci»), non ancora suonate
    voci_turno: Vec<Pezzo>,
    /// fra quanti secondi entrano le voci rimaste nel turno (`VOCI_DOPO`, o quello che ha detto il ponte)
    voci_ritardo: f32,
    dopo_le_voci: DopoLeVoci,
    /// a schermo c’è la domanda del Piccolo: lo dice il ponte, che in quel turno manda la sua battuta
    piccolo_a_schermo: bool,
    /// le voci dell’ultimo turno che ne aveva, e quelle che chi gioca ha interrotto andando avanti: per F2
    voci_ultime: VociDelTurno,
    voci_interrotte: VociDelTurno,
    /// quelle interrotte sono state appena ridette: la prossima volta toccano le altre
    interrotte_ridette: bool,
    fondo: Fondo,
    fondo_mul: Scorrevole,
    /// i colpi di un momento con un’animazione sua (la mappa stellare): interi finché il momento dura, e al
    /// turno dopo sfumano
    momento_g: Scorrevole,
    ronzio: Ronzio,
    ronzio_forma: Option<FormaRonzio>,
    groviglio: Groviglio,
    vento: Soffio,
    vento_cfg: u8,
    crepitio: Crepitio,
    crepitio_cfg: u8,
    crepitio_casco: bool,
    fuoco: Soffio,
    fuoco_crepitio: Crepitio,
    tremito: Tremito,
    seme: Battito,
    cuore: Battito,
    acufene: Acufene,
    canale: CanaleRadio,
    toppe: Toppe,
    piogge: [Pioggia; PIOGGE],
    lastre: Vec<Lastra>,
    colpi: Vec<Colpo>,
    automazioni: Vec<Automazione>,
    riverbero: Riverbero,
    // --- le strade
    w_aria: Scorrevole,
    w_guscio: Scorrevole,
    w_cuffia: Scorrevole,
    w_em: Scorrevole,
    /// la strada delle voci registrate della nave: nella cuffia come il brusio, ma la protezione vitale non la chiude
    /// (revisione 44, REG-4: l’eco che la faceva scattare restava muta)
    w_voci: Scorrevole,
    w_casco: Scorrevole,
    w_ossa: Scorrevole,
    w_fruscio: Scorrevole,
    asciutto: Scorrevole,
    guscio: UnPolo,
    cuffia_hp: Biquad,
    cuffia_lp: Biquad,
    compressore: Inseguitore,
    radio_hp: Biquad,
    radio_lp: Biquad,
    casco_eq1: Biquad,
    casco_eq2: Biquad,
    casco_vicino: Biquad,
    casco_pettine: Pettine,
    ossa_lp1: Biquad,
    ossa_lp2: Biquad,
    fruscio_lp: UnPolo,
    ipossia: Biquad,
    ipossia_attiva: bool,
    larghezza: Scorrevole,
    // --- il mix
    mix: Mix,
    c_ambienti: Scorrevole,
    c_effetti: Scorrevole,
    c_voci: Scorrevole,
    /// il cursore dell’interfaccia
    c_interfaccia: Scorrevole,
    /// il mix d’autore, in dB, e i suoi valori lineari (che seguono i dB un blocco alla volta)
    livelli: Livelli,
    lv: Lineari,
    /// il suono dell'intro (intro.rs)
    intro: Intro,
    /// il suono della scena di un finale (finale.rs)
    finale: Finale,
    c_generale: Scorrevole,
    c_ossa: Scorrevole,
    pausa: Scorrevole,
    ingresso: Scorrevole,
    volume: Scorrevole,
    dinamica: Inseguitore,
    limitatore: Inseguitore,
    /// il tetto dei picchi di William, suo soltanto (vedi LIV_WILLIAM)
    tetto_william: Inseguitore,
    /// e quello della voce di servizio (vedi LIV_SERVIZIO)
    tetto_servizio: Inseguitore,
    /// e quello dell’Anziano (voce_anziano.rs, LIVELLO)
    tetto_anziano: Inseguitore,
    /// lo stesso per Yusuf, L.V. e le voci dell’intro, con i suoni o la dinamica ridotti
    tetto_radio: Inseguitore,
    /// i picchi del mondo e della musica, con i suoni intensi ridotti
    tetto_mondo: Inseguitore,
    fermo: bool,
    /// fermo e muto, ha lasciato i pezzi decodificati (revisione 37, M15)
    sgombro: bool,
    // --- il prototipo
    cammina: bool,
    piede: bool,
    t_stivali: f32,
    t_gemito: f32,
    t_radio: f32,
    radio_accesa: bool,
    conto: u32,
    energia: f64,
    campioni_misurati: u32,
}

impl Mondo {
    pub fn nuovo(sr: f32, seme: u64) -> (Self, Sender<Comando>, Arc<StatoMondo>) {
        let (tx, rx) = channel();
        let stato = Arc::new(StatoMondo::default());
        let mut caso = Caso::nuovo(seme);
        // le lamiere della Santa Maria: sei pannelli, ognuno con il suo suono
        let lastre = (0..6).map(|_| Lastra::a_caso((380.0, 1100.0), (0.25, 0.7), &mut caso)).collect();
        let mut m = Mondo {
            sr,
            rx,
            stato: stato.clone(),
            maschera: u32::MAX,
            gioco: StatiGioco::default(),
            stanza: None,
            modo_gioco: false,
            tuta: false,
            casa: false,
            spento: false,
            protezione: false,
            protezione_eff: false,
            stiva_viva: false,
            prima_dialogo: None,
            aria: 100.0,
            nave: Nave::Libera,
            rampa: 1.0,
            t_stanza: 0.0,
            t_aggancio: 1e9,
            ventola_spenta: false,
            membrana: 0.0,
            membrana_meta: 0.0,
            musica: Musica::nuova(sr, seme ^ 0x4D55),
            riverbero_musica: Riverbero::nuovo(sr),
            c_musica: Scorrevole::nuovo(1.0),
            c_parlato: Scorrevole::nuovo(1.0),
            re: Re::nuovo(sr, seme ^ 0x7E),
            re_pavimento: Biquad::passabasso(180.0, 0.7, sr),
            re_taglio: Scorrevole::nuovo(180.0),
            re_aria: Scorrevole::nuovo(0.0),
            re_ossa: Scorrevole::nuovo(0.0),
            re_tocco: Scorrevole::nuovo(1.0),
            re_rampa: Scorrevole::nuovo(1.0),
            ventilazione: Ventilazione::nuova(sr, seme ^ 0x7E47),
            pompe: Pompe::nuove(sr, seme ^ 0x90),
            pompe_pavimento: Biquad::passabasso(240.0, 0.7, sr),
            pompe_taglio: Scorrevole::nuovo(240.0),
            fondi_mul: Scorrevole::nuovo(1.0),
            ventola: Ventola::nuova(sr, seme ^ 0x7E0),
            fiato: Fiato::nuovo(sr, seme ^ 0xF1A7),
            fiato_g: Scorrevole::nuovo(1.0),
            brusio: Brusio::nuovo(sr, seme ^ 0xB2),
            brusio_base: 0.0,
            brusio_quanti: 0.0,
            brusio_via: Bus::Em,
            filo: Voce::nuova(sr, seme ^ 0xF110, 95.0, 0.84, 0.85, 0.06),
            filo_g: Scorrevole::nuovo(0.0),
            spostatore: Spostatore::nuovo(sr),
            filo_shift: Scorrevole::nuovo(0.0),
            anello: None,
            elenco: None,
            voci_nave: VociNave::nuove(sr),
            racconto: Racconto::nuovo(sr),
            voci_radio: VociNave::nuove(sr),
            sintonia_nel_turno: false,
            voci_turno: Vec::with_capacity(16),
            voci_ritardo: 0.0,
            dopo_le_voci: DopoLeVoci::default(),
            piccolo_a_schermo: false,
            voci_ultime: VociDelTurno::nuove(),
            voci_interrotte: VociDelTurno::nuove(),
            interrotte_ridette: false,
            fondo: Fondo::nuovo(sr, seme ^ 0xF0),
            fondo_mul: Scorrevole::nuovo(1.0),
            momento_g: Scorrevole::nuovo(1.0),
            ronzio: Ronzio::nuovo(sr, seme ^ 0x2A),
            ronzio_forma: None,
            groviglio: Groviglio::nuovo(sr, seme ^ 0x6206),
            vento: Soffio::nuovo(sr, seme ^ 0x7E7),
            vento_cfg: 0,
            crepitio: Crepitio::nuovo(sr, seme ^ 0xC2E),
            crepitio_cfg: 0,
            crepitio_casco: false,
            fuoco: Soffio::nuovo(sr, seme ^ 0xF0C),
            fuoco_crepitio: Crepitio::nuovo(sr, seme ^ 0xF0CC),
            tremito: Tremito::nuovo(sr, seme ^ 0x7E3),
            seme: Battito::nuovo(sr, seme ^ 0x5E, 1.15, 40.0, false, 0.45),
            cuore: Battito::nuovo(sr, seme ^ 0xC0, 0.95, 55.0, true, 0.12),
            acufene: Acufene::nuovo(sr),
            canale: CanaleRadio::nuovo(sr, seme ^ 0xCA),
            toppe: Toppe::nuove(sr, seme ^ 0x70),
            piogge: [Pioggia::SPENTA; PIOGGE],
            lastre,
            colpi: Vec::with_capacity(MAX_COLPI),
            automazioni: Vec::with_capacity(64),
            riverbero: Riverbero::nuovo(sr),
            w_aria: Scorrevole::nuovo(0.0),
            w_guscio: Scorrevole::nuovo(0.0),
            w_cuffia: Scorrevole::nuovo(0.0),
            w_em: Scorrevole::nuovo(0.0),
            w_voci: Scorrevole::nuovo(0.0),
            w_casco: Scorrevole::nuovo(0.0),
            w_ossa: Scorrevole::nuovo(0.0),
            w_fruscio: Scorrevole::nuovo(0.0),
            asciutto: Scorrevole::nuovo(0.0),
            // la legge di massa di un casco di policarbonato: un polo solo a 140 Hz
            guscio: UnPolo::nuovo(140.0, sr),
            cuffia_hp: Biquad::passaalto(150.0, 0.7, sr),
            cuffia_lp: Biquad::passabasso(7000.0, 0.7, sr),
            compressore: Inseguitore::nuovo(0.005, 0.12, sr),
            radio_hp: Biquad::passaalto(300.0, 0.7, sr),
            radio_lp: Biquad::passabasso(3400.0, 0.9, sr),
            // la bolla: due risonanze, la vicinanza della bocca e le riflessioni a mezzo millisecondo
            casco_eq1: Biquad::picco(700.0, 1.2, 4.0, sr),
            casco_eq2: Biquad::picco(1500.0, 2.0, 3.0, sr),
            casco_vicino: Biquad::mensola_bassa(220.0, 3.0, sr),
            casco_pettine: Pettine::nuovo((0.00046 * sr) as usize, 0.22),
            ossa_lp1: Biquad::passabasso(250.0, 0.7, sr),
            ossa_lp2: Biquad::passabasso(250.0, 0.7, sr),
            fruscio_lp: UnPolo::nuovo(3000.0, sr),
            ipossia: Biquad::passabasso(20000.0, 0.7, sr),
            ipossia_attiva: false,
            larghezza: Scorrevole::nuovo(1.0),
            mix: Mix::default(),
            c_ambienti: Scorrevole::nuovo(1.0),
            c_effetti: Scorrevole::nuovo(1.0),
            c_voci: Scorrevole::nuovo(1.0),
            c_interfaccia: Scorrevole::nuovo(1.0),
            livelli: Livelli::default(),
            lv: Livelli::default().lineari(),
            intro: Intro::nuovo(sr, seme ^ 0x1A7),
            finale: Finale::nuovo(sr, seme ^ 0xF1A),
            c_generale: Scorrevole::nuovo(1.0),
            c_ossa: Scorrevole::nuovo(1.0),
            pausa: Scorrevole::nuovo(1.0),
            ingresso: Scorrevole::nuovo(1.0),
            volume: Scorrevole::nuovo(1.0),
            dinamica: Inseguitore::nuovo(0.01, 0.25, sr),
            limitatore: Inseguitore::nuovo(0.0008, 0.12, sr),
            tetto_william: Inseguitore::nuovo(0.0008, 0.12, sr),
            tetto_servizio: Inseguitore::nuovo(0.0008, 0.12, sr),
            tetto_anziano: Inseguitore::nuovo(0.0008, 0.12, sr),
            tetto_radio: Inseguitore::nuovo(0.0008, 0.12, sr),
            tetto_mondo: Inseguitore::nuovo(0.0008, 0.12, sr),
            fermo: false,
            sgombro: false,
            cammina: false,
            piede: false,
            t_stivali: 0.0,
            t_gemito: 30.0,
            t_radio: 1e9,
            radio_accesa: false,
            conto: 0,
            energia: 0.0,
            campioni_misurati: 0,
            caso,
        };
        // il fuoco del bengala: il soffio della fiamma e i suoi crepitii
        // la sala della musica: molto grande, con un’aria che si mangia gli acuti
        m.riverbero_musica.stanza(8.0, 3.5, 1.0, 2.2, 0.0);
        m.fuoco.imposta((2500.0, 5000.0), 0.8);
        m.fuoco_crepitio.imposta(14.0, 0.7, [1200.0, 2500.0, 4100.0], 0.01, 1500.0, sr);
        (m, tx, stato)
    }

    /// Il mondo è fermo, ha finito di sfumare e ha lasciato i suoi pezzi: si può togliere.
    pub fn finito(&self) -> bool {
        self.fermo && self.volume.v < 1e-4 && self.sgombro
    }

    /// Per gli ascolti (examples/rendi_partita.rs): qualcuno parla, o ha ancora qualcosa da dire in questo turno:
    /// William, l’Anziano, Yusuf e L.V., la nave e la voce di servizio.
    pub fn parla_qualcuno(&self) -> bool {
        self.racconto.parla() || self.musica.voce_attiva() || self.voci_radio.occupate() || self.voci_nave.occupate()
    }

    /// Qualcuno parla, o parlerà in questo turno. La domanda del Piccolo non conta: gira finché non le si risponde.
    fn si_parla(&self) -> bool {
        self.racconto.parla() || self.musica.voce_attiva() || self.voci_radio.occupate() || self.voci_nave.fila_in_corso()
    }

    fn lettori_delle_voci(&mut self) -> [&mut Lettore; 6] {
        let [nave, tuta] = self.voci_nave.lettori();
        let [radio, computer] = self.voci_radio.lettori();
        [self.racconto.lettore(), nave, tuta, radio, computer, self.musica.lettore_della_voce()]
    }

    /// Per la prova delle partite (examples/prova_partite.rs): manda avanti il mondo di `n` campioni facendo scorrere
    /// soltanto le voci, e dice i file di chi si sente: William, la nave, la tuta, la radio, l’Anziano. Quello che sta
    /// sfumando non conta. I comandi e la regia sono quelli veri; i suoni sintetizzati non si calcolano, e un’ora di
    /// partita passa in pochi secondi.
    pub fn avanti_con_le_voci(&mut self, n: usize, dt: f64) -> [Option<&'static str>; 6] {
        while let Ok(c) = self.rx.try_recv() {
            self.comando(c);
        }
        self.lettori_delle_voci().into_iter().for_each(Lettore::aspetta_i_file);
        self.passo_blocco(n as f32 * dt as f32);
        self.lettori_delle_voci().into_iter().for_each(Lettore::aspetta_i_file);
        for l in self.lettori_delle_voci() {
            for _ in 0..n {
                l.campione();
            }
        }
        // i colpi non si calcolano: si tolgono, che non riempiano la lista
        self.colpi.clear();
        self.lettori_delle_voci().map(|l| l.in_voce())
    }

    /// Fermo e muto, il mondo lascia quello che aveva decodificato: i brani, le voci, le prese, il tema
    /// dell’intro (revisione 37, M15). Chi lo ospita lo toglie al blocco dopo, ma la sua memoria restava presa
    /// fino all’avvio del mondo successivo: da 60 a 100 MB del menu per tutta la partita, e quelli della
    /// partita per tutto il menu. A questo punto non si sente più niente: le voci si tolgono e basta.
    fn sgombra(&mut self) {
        self.musica.sgombra();
        self.voci_nave.sgombra();
        self.voci_radio.sgombra();
        self.racconto.sgombra();
        self.intro.sgombra();
        self.finale.sgombra();
    }

    /// Un colpo nella sua strada, sul canale degli effetti.
    fn suona(&mut self, corpo: Corpo, bus: Bus, guadagno_db: f32, p: f32, ritardo: f32) {
        self.suona_in(Canale::Effetti, corpo, bus, guadagno_db, p, ritardo);
    }

    fn suona_in(&mut self, canale: Canale, corpo: Corpo, bus: Bus, guadagno_db: f32, p: f32, ritardo: f32) {
        if self.colpi.len() < MAX_COLPI {
            self.colpi.push(Colpo::nuovo(corpo, bus, guadagno_db, p, ritardo, self.sr).nel_canale(canale));
        }
    }

    /// Un colpo di un momento con un’animazione sua (la mappa stellare): nella stanza; al turno dopo sfuma.
    fn suona_momento(&mut self, corpo: Corpo, guadagno_db: f32, p: f32, ritardo: f32) {
        if self.colpi.len() < MAX_COLPI {
            self.colpi.push(Colpo::nuovo(corpo, Bus::Esterno, guadagno_db, p, ritardo, self.sr).del_momento());
        }
    }

    /// Lo stesso, ma mentre suona si sposta da `p` a `verso` in `secondi`.
    fn suona_momento_che_va(&mut self, corpo: Corpo, guadagno_db: f32, p: f32, verso: f32, secondi: f32, ritardo: f32) {
        if self.colpi.len() < MAX_COLPI {
            self.colpi.push(Colpo::nuovo(corpo, Bus::Esterno, guadagno_db, p, ritardo, self.sr).che_va(verso, secondi, self.sr).del_momento());
        }
    }

    fn dopo(&mut self, tra: f32, azione: Azione) {
        if self.automazioni.len() < 64 {
            self.automazioni.push(Automazione { tra, azione });
        }
    }

    /// Dove stanno i file della musica (`audio/musica-ia/`, o la cartella `musica/` dell’installazione).
    pub fn cartella_musica(&mut self, cartella: std::path::PathBuf) {
        // l'intro ha i suoi due file (la voce di L.V. e il tema), e un lettore suo
        self.intro.con_cartella(cartella.clone());
        // la scena di un finale ha le frasi di William e la sua musica, e due lettori suoi
        self.finale.con_cartella(cartella.clone());
        // le voci della nave stanno nella stessa cartella, con un lettore loro
        self.voci_nave.con_cartella(cartella.clone(), true);
        self.voci_radio.con_cartella(cartella.clone(), false);
        // e le prese di William, con un lettore loro
        self.racconto.con_cartella(cartella.clone());
        self.musica.con_cartella(cartella);
    }

    fn mix(&mut self, m: Mix) {
        let sr = self.sr;
        let q = |v: f32| v.clamp(0.0, 1.0).powi(2);
        self.mix = m;
        self.c_generale.verso(q(m.generale), 0.15, sr);
        self.c_ambienti.verso(q(m.ambienti), 0.15, sr);
        self.c_effetti.verso(q(m.effetti), 0.15, sr);
        self.c_voci.verso(q(m.voci), 0.15, sr);
        self.c_interfaccia.verso(q(m.interfaccia), 0.15, sr);
        self.c_musica.verso(q(m.musica), 0.15, sr);
        self.c_parlato.verso(q(m.parlato), 0.15, sr);
        // la voce di William spenta: tace subito, e non parte più
        self.racconto.accesa = m.william;
        if !m.william {
            self.racconto.zitto();
        }
        self.c_ossa.verso(if m.intensi_ridotti { db(-12.0) } else { 1.0 }, 0.3, sr);
        // il cuore e il fischio dell’anticamera si tolgono con i suoni intensi
        self.applica(0.3);
    }

    fn comando(&mut self, c: Comando) {
        let sr = self.sr;
        match c {
            Comando::Turno(t) => self.turno(t),
            Comando::Mix(m) => self.mix(m),
            Comando::Livelli(l) => self.livelli = l,
            Comando::Intro(Some(d)) => {
                // il mondo e la musica del menu tacciono: nell'intro si ascolta una registrazione
                self.musica.avvia(Brano::Silenzio);
                self.intro.senza_william = !self.racconto.accesa;
                self.intro.avvia(&d);
            }
            Comando::Intro(None) => self.intro.ferma(0.8),
            Comando::Finale(Some(d)) => {
                // la scena prende il posto del mondo. Quello che la regia aveva messo in programma al finale (il
                // silenzio, la plancia del risveglio, la musica della chiusura) non deve più arrivare: lo racconta
                // la scena, con i suoi tempi. William del gioco tace (la sua voce, nella scena, ha i suoi file), la
                // musica che c'era sfuma, e il mondo si spegne in fretta: il portello si chiude sul nero
                self.dimentica_il_programmato();
                self.racconto.zitto();
                self.musica.avvia(Brano::Silenzio);
                self.esegui(Azione::Silenzio(0.8));
                self.finale.avvia(&d);
            }
            Comando::Finale(None) => self.finale.ferma(0.8),
            Comando::Pausa(si) => self.pausa.verso(if si { db(-10.0) } else { 1.0 }, 0.4, sr),
            Comando::Tocco(g) => self.tocco(g),
            Comando::Menu(si) => {
                if si {
                    self.membrana = 1.0;
                    self.membrana_meta = 1.0;
                    self.musica.avvia(Brano::Menu);
                } else {
                    self.musica.avvia(Brano::Silenzio);
                }
            }
            Comando::Musica(b) => self.musica.avvia(b),
            Comando::Sfuma(s) => self.musica.sfuma(s),
            Comando::Inno(si) => {
                // chi chiede il canto vuole sentire quello: le voci del colloquio tacciono
                if self.musica.inno(si) {
                    self.racconto.zitto();
                }
            }
            Comando::Racconto(a) => match a {
                AzioneRacconto::Ridici => self.ridici(),
                AzioneRacconto::Zitto => self.racconto.zitto(),
                AzioneRacconto::Basta => self.basta(),
                AzioneRacconto::Anteprima(sigla) => {
                    // mai sopra chi sta parlando, come nel Viaggiatore: nemmeno sopra gli altri, o prima che comincino
                    // (l’Anziano parla anche per mezzo minuto, con le risposte già sotto il mouse). La domanda del
                    // Piccolo no: gira finché non le si risponde
                    let altri = self.musica.voce_attiva() || self.voci_radio.occupate() || self.voci_nave.fila_in_corso();
                    if !altri && let Some(p) = Pezzo::della_presa(&sigla) {
                        self.racconto.anteprima(p);
                    }
                }
            },
            Comando::Ambiente(a) => self.prototipo(a),
            Comando::Aria(v) => self.aria_prototipo(v),
            Comando::Nave(n) => {
                if n != self.nave {
                    self.nave = n;
                    self.gioco.aggancio = Some(
                        match n {
                            Nave::Libera => "lontano",
                            Nave::Accostata => "accostato",
                            Nave::Agganciata => "fatto",
                        }
                        .to_string(),
                    );
                    self.evento_nave(n);
                    self.applica(2.0);
                }
            }
            Comando::Rampa(r) => {
                self.rampa = r.clamp(0.0, 1.0);
                self.re_rampa.verso(self.rampa * self.rampa, 1.0, sr);
            }
            Comando::Cammina(si) => self.cammina = si,
            Comando::Sforzo(si) => self.fiato.sforzo = si,
            Comando::Evento(e) => self.evento(e),
            Comando::Volume(d) => self.volume.verso(db(d), 0.3, sr),
            Comando::Solo(s) => self.maschera = maschera(s.as_deref()),
            Comando::Ferma => {
                self.fermo = true;
                self.volume.verso(0.0, 1.5, sr);
            }
            Comando::Prova(nome) => self.prova(&nome),
        }
    }

    fn esegui(&mut self, a: Azione) {
        let sr = self.sr;
        match a {
            Azione::Brusio(g, t) => self.brusio.guadagno.verso(g, t, sr),
            Azione::BrusioQuanti(n, t) => self.brusio.quanti.verso(n, t, sr),
            Azione::RadioFine => {
                self.radio_accesa = false;
                if self.brusio_base <= 0.0 {
                    self.brusio.guadagno.verso(0.0, 1.5, sr);
                    self.brusio.quanti.verso(0.0, 2.0, sr);
                }
            }
            Azione::Tuta => {
                self.tuta = self.gioco.tuta;
                self.applica(2.5);
            }
            Azione::Rampa(v, t) => self.re_rampa.verso(v, t, sr),
            Azione::Fondi(v, t) => self.fondi_mul.verso(v, t, sr),
            Azione::Fondo(v, t) => self.fondo_mul.verso(v, t, sr),
            Azione::Filo(v, t) => self.filo_g.verso(v, t, sr),
            Azione::Tocco(v, t) => self.re_tocco.verso(v, t, sr),
            Azione::Protezione(on) => {
                self.protezione_eff = on;
                self.applica(1.2);
            }
            Azione::Ascolto(si) => self.fiato.ascolto = si,
            Azione::Silenzio(t) => {
                self.spento = true;
                self.ingresso.verso(0.0, t, sr);
            }
            Azione::Risveglio => self.risveglio(),
            Azione::Musica(b) => self.musica.avvia(b),
            Azione::Voce(p) => self.voce_del_filo(&p),
            Azione::Nome => self.un_nome_in_piu(),
        }
    }

    /// Una volta per blocco: le piogge, i tempi della stanza, i passi del prototipo, la
    /// radio, le automazioni.
    fn passo_blocco(&mut self, dt: f32) {
        let sr = self.sr;
        self.t_stanza += dt;
        self.t_aggancio += dt;
        self.passo_membrana(dt);
        self.musica.passo(dt);
        self.intro.passo(dt);
        self.finale.passo(dt);
        self.passo_anello(dt);
        self.passo_elenco(dt);
        self.passo_voci_nave(dt);
        for i in 0..PIOGGE {
            if self.piogge[i].passo(dt, &mut self.caso) {
                let p = self.piogge[i];
                let g = self.caso.tra(p.guadagno.0, p.guadagno.1);
                let pan = self.caso.tra(-0.85, 0.85);
                self.colpo_di_pioggia(p.specie, g, pan);
            }
        }
        // l’anticamera: dopo dieci secondi il cuore, dopo venti il fischio dell’orecchio
        if self.stanza.is_some_and(|s| s.id == "anticamera") && !self.spento && !self.mix.intensi_ridotti {
            if self.t_stanza > 10.0 && self.cuore.g.meta() == 0.0 {
                self.cuore.g.verso(db(LIV_CUORE), 4.0, sr);
            }
            if self.t_stanza > 20.0 && self.acufene.g.meta() == 0.0 {
                self.acufene.g.verso(db(LIV_ACUFENE), 8.0, sr);
            }
        }
        // il prototipo: i gemiti del vestibolo, i passi sullo scafo
        if !self.modo_gioco && self.stanza.is_some_and(|s| s.id == "vestibolo delle gole") {
            self.t_gemito -= dt;
            if self.t_gemito <= 0.0 {
                self.gemito();
                self.t_gemito = self.caso.tra(45.0, 110.0);
            }
        }
        if !self.modo_gioco && self.stanza.is_some_and(|s| s.id == "scafo") && self.cammina {
            self.t_stivali -= dt;
            if self.t_stivali <= 0.0 {
                self.piede = !self.piede;
                let c = colpi::stivale(self.piede, &mut self.caso, sr);
                self.suona(c, Bus::Ossa, if self.piede { -6.0 } else { -12.0 }, 0.0, 0.0);
                self.t_stivali = if self.piede { 0.42 } else { 0.5 } * self.caso.tra(0.92, 1.08);
            }
        }
        // la radio agganciata: «un fruscio che non è statica», a tratti
        if self.t_radio < 1e8 {
            self.t_radio -= dt;
            if self.t_radio <= 0.0 && !self.radio_accesa && self.brusio_base <= 0.0 {
                self.radio_accesa = true;
                self.brusio_via = Bus::Altoparlante;
                self.brusio.quanti.verso(10.0, 0.5, sr);
                self.brusio.guadagno.verso(db(LIV_RADIO), 1.0, sr);
                let resta = self.caso.tra(4.0, 10.0);
                self.dopo(resta, Azione::RadioFine);
                self.t_radio = resta + self.caso.tra(30.0, 90.0);
            }
        }
        let mut i = 0;
        while i < self.automazioni.len() {
            self.automazioni[i].tra -= dt;
            if self.automazioni[i].tra <= 0.0 {
                let a = self.automazioni.swap_remove(i);
                self.esegui(a.azione);
            } else {
                i += 1;
            }
        }
    }

    pub fn rendi(&mut self, out: &mut [Frame], dt: f64) {
        while let Ok(c) = self.rx.try_recv() {
            self.comando(c);
        }
        if self.fermo && !self.sgombro && self.volume.v < 1e-4 {
            self.sgombra();
            self.sgombro = true;
        }
        let dtf = dt as f32;
        self.passo_blocco(out.len() as f32 * dtf);
        // i colpi di un momento sfumato del tutto non servono più
        if self.momento_g.meta() == 0.0 && self.momento_g.v < 1e-4 {
            self.colpi.retain(|c| !c.momento);
        }
        // il mix d’autore: i livelli seguono i loro dB, un blocco alla volta
        let meta = self.livelli.lineari();
        self.lv.verso(&meta, 0.3);
        let lv = self.lv;
        let m = self.maschera;
        let on = |bit: u32| if m & bit != 0 { 1.0f32 } else { 0.0 };
        let s_musica = on(S_MUSICA);
        let s_filo = on(S_FILO);
        let (s_re, s_vent, s_pompe, s_ventola, s_fiato, s_brusio, s_voci, s_segnali, s_fruscio, s_stanza) = (
            on(S_RE),
            on(S_VENTILAZIONE),
            on(S_POMPE),
            on(S_VENTOLA),
            on(S_FIATO),
            on(S_BRUSIO),
            on(S_VOCI),
            on(S_SEGNALI),
            on(S_FRUSCIO),
            on(S_STANZA),
        );
        let soglia = db(-30.0);
        let ricarica = db(4.0);
        let fruscio_g = db(-62.0);
        let guscio_g = db(-3.0);
        let soglia_dinamica = db(-30.0);
        // «Suoni intensi: ridotti» e «Dinamica: ridotta» piegano il mondo e la musica, prima delle voci: con un tetto solo,
        // in fondo, la musica andava su e giù a ogni sillaba di William, l’effetto radio che l’autore ha tolto il 2
        // novembre 2026 (revisione 44, MUS-2). Le voci hanno il loro tetto, che con le due opzioni è più basso
        let soglia_mondo = db(-14.0);
        let soglia_picchi = db(-2.0);
        let ridotti = self.mix.intensi_ridotti || self.mix.dinamica_ridotta;
        let tetto_voci = if ridotti { db(-8.0) } else { TETTO_WILLIAM };
        let sr = self.sr;
        let musica_viva = self.musica.attiva();
        for frame in out.iter_mut() {
            let mut est = (0.0f32, 0.0f32);
            let mut em = (0.0f32, 0.0f32);
            let mut casco = (0.0f32, 0.0f32);
            let mut ossa = 0.0f32;
            let mut alt = 0.0f32;
            let mut ui = (0.0f32, 0.0f32);
            let gmus = self.c_musica.passo();
            let ga = self.c_ambienti.passo();
            let ge = self.c_effetti.passo();
            let gv = self.c_voci.passo();
            let gi = self.c_interfaccia.passo();
            let gp = self.c_parlato.passo();

            // ogni 64 campioni i filtri che seguono la stanza
            self.conto = self.conto.wrapping_add(1);
            let rt = self.re_taglio.passo();
            let pt = self.pompe_taglio.passo();
            if self.conto.is_multiple_of(64) {
                self.re_pavimento.aggiorna(Biquad::passabasso(rt, 0.7, sr));
                self.pompe_pavimento.aggiorna(Biquad::passabasso(pt, 0.7, sr));
            }

            // il re
            let (rl, rr) = self.re.campione(dt);
            let tocco = self.re_tocco.passo();
            let rampa = self.re_rampa.passo();
            let (wa, wo) = (self.re_aria.passo() * s_re * ga * lv.re, self.re_ossa.passo() * s_re * ga * lv.re * tocco * rampa);
            let (fl, fr) = (self.re_pavimento.elabora(rl, 0), self.re_pavimento.elabora(rr, 1));
            est.0 += fl * wa;
            est.1 += fr * wa;
            ossa += (rl + rr) * 0.5 * wo;

            // i fondi della Santa Maria
            let fm = self.fondi_mul.passo() * ga * lv.fondi;
            let (vl, vr) = self.ventilazione.campione();
            est.0 += vl * s_vent * fm;
            est.1 += vr * s_vent * fm;
            let (pl, pr) = self.pompe.campione();
            est.0 += self.pompe_pavimento.elabora(pl, 0) * s_pompe * fm;
            est.1 += self.pompe_pavimento.elabora(pr, 1) * s_pompe * fm;

            // la stanza: il fondo del relitto, i ronzii, il groviglio, i soffi, i crepitii
            let gs = s_stanza * ga * lv.stanza;
            let fmul = self.fondo_mul.passo();
            let (a, b) = self.fondo.campione();
            est.0 += a * gs * fmul;
            est.1 += b * gs * fmul;
            let (a, b) = self.ronzio.campione();
            est.0 += a * gs * fmul;
            est.1 += b * gs * fmul;
            let (a, b) = self.groviglio.campione();
            est.0 += a * gs;
            est.1 += b * gs;
            let (a, b) = self.vento.campione();
            est.0 += a * gs;
            est.1 += b * gs;
            let (a, b) = self.crepitio.campione();
            if self.crepitio_casco {
                casco.0 += a * gs;
                casco.1 += b * gs;
            } else {
                est.0 += a * gs;
                est.1 += b * gs;
            }
            let (a, b) = self.toppe.campione();
            est.0 += a * gs;
            est.1 += b * gs;
            ossa += self.tremito.campione() * gs;
            // il fuoco del bengala
            let (a, b) = self.fuoco.campione();
            let (c, d) = self.fuoco_crepitio.campione();
            est.0 += (a + c) * ge * lv.fuoco;
            est.1 += (b + d) * ge * lv.fuoco;
            // i battiti nelle ossa, il fischio dell’orecchio
            ossa += (self.seme.campione() + self.cuore.campione()) * ge * lv.corpo;
            let k = self.acufene.campione() * ge * lv.corpo;
            casco.0 += k;
            casco.1 += k;

            // la ventola e il fiato, al centro, dentro il casco
            let k = self.ventola.campione() * s_ventola * ge * lv.ventola;
            let f = self.fiato.campione() * self.fiato_g.passo() * s_fiato * ge * lv.fiato;
            casco.0 += k + f;
            casco.1 += k + f;

            // il brusio: dalla cuffia nel relitto, dalla radio nella plancia, per l’aria alla fine
            let (bl, br) = self.brusio.campione();
            let (bl, br) = (bl * s_brusio * gv * lv.brusio, br * s_brusio * gv * lv.brusio);
            match self.brusio_via {
                Bus::Altoparlante => alt += (bl + br) * 0.5,
                Bus::Esterno => {
                    est.0 += bl;
                    est.1 += br;
                }
                _ => {
                    em.0 += bl;
                    em.1 += br;
                }
            }
            // la voce in primo piano, e il canale della radio
            let fg = self.filo_g.passo();
            let shift = self.filo_shift.passo();
            if fg > 1e-5 {
                // il filo passa per lo spostamento di frequenza: il ritmo e l’intonazione restano,
                // le parole no (§5.3)
                let y = self.filo.campione();
                let v = self.spostatore.elabora(y, shift) * fg * gv * s_filo * lv.filo;
                em.0 += v * 0.9;
                em.1 += v;
            }
            // le voci della nave, registrate (documento 35): nella cuffia come il filo, sul
            // cursore del parlato
            let (nl, nr) = self.voci_nave.campione();
            let kn = gp * s_filo * lv.filo * LIV_VOCI_NAVE;
            let voci = (nl * kn * 0.9, nr * kn);
            alt += self.canale.campione() * gv * lv.radio;

            // i colpi
            let mg = self.momento_g.passo();
            let mut k = 0;
            while k < self.colpi.len() {
                let bus = self.colpi[k].bus;
                let canale = self.colpi[k].canale;
                let del_momento = self.colpi[k].momento;
                match self.colpi[k].campione(&mut self.caso) {
                    Some((l, r)) => {
                        let s = if bus == Bus::Casco { s_segnali } else { s_voci };
                        // il tocco dei pulsanti ha il suo cursore e il suo livello; gli altri colpi quelli del
                        // loro canale
                        let c = if bus == Bus::Interfaccia {
                            gi * lv.interfaccia
                        } else {
                            match canale {
                                Canale::Ambienti => ga * lv.colpi_ambienti,
                                Canale::Effetti => ge * lv.colpi_effetti,
                                Canale::Voci => gv * lv.colpi_voci,
                            }
                        };
                        let c = if del_momento { c * mg } else { c };
                        let (l, r) = (l * s * c, r * s * c);
                        match bus {
                            Bus::Esterno => {
                                est.0 += l;
                                est.1 += r;
                            }
                            Bus::Em => {
                                em.0 += l;
                                em.1 += r;
                            }
                            Bus::Casco => {
                                casco.0 += l;
                                casco.1 += r;
                            }
                            Bus::Ossa => ossa += (l + r) * 0.5,
                            Bus::Altoparlante => alt += (l + r) * 0.5,
                            Bus::Interfaccia => {
                                ui.0 += l;
                                ui.1 += r;
                            }
                        }
                        k += 1;
                    }
                    None => {
                        self.colpi.swap_remove(k);
                    }
                }
            }

            // la radio di bordo: banda stretta e un filo di saturazione, un po’ a destra
            let a = morbido(self.radio_lp.elabora(self.radio_hp.elabora(alt, 0), 0) * 1.6) / 1.6;
            est.0 += a * 0.55;
            est.1 += a * 0.83;

            // la stanza
            let (rvl, rvr) = self.riverbero.elabora(est.0, est.1);
            est.0 += rvl;
            est.1 += rvr;

            // ---- le strade
            let wa = self.w_aria.passo();
            let mut l = est.0 * wa;
            let mut r = est.1 * wa;
            // il guscio: la legge di massa
            let wg = self.w_guscio.passo() * guscio_g;
            l += self.guscio.elabora(est.0, 0) * wg;
            r += self.guscio.elabora(est.1, 1) * wg;
            // la cuffia: i microfoni di fuori e il brusio, in banda stretta, compressi
            let wc = self.w_cuffia.passo();
            let we = self.w_em.passo();
            let wv = self.w_voci.passo();
            let cl = self.cuffia_lp.elabora(self.cuffia_hp.elabora(est.0 * wc + em.0 * we + voci.0 * wv, 0), 0);
            let cr = self.cuffia_lp.elabora(self.cuffia_hp.elabora(est.1 * wc + em.1 * we + voci.1 * wv, 1), 1);
            let e = self.compressore.segui(cl.abs().max(cr.abs()));
            let gc = if e > soglia { (soglia / e).powf(2.0 / 3.0) } else { 1.0 } * ricarica;
            // il fruscio è un suono del mondo: segue il cursore degli ambienti come gli altri, non soltanto il
            // volume generale (revisione 37, L22: con «Effetti» a zero restava)
            let rumore = self.fruscio_lp.elabora(self.caso.bianco(), 0) * fruscio_g * self.w_fruscio.passo() * s_fruscio * ga;
            l += cl * gc + rumore;
            r += cr * gc + rumore;
            // il casco: la bolla; nell’anticamera perde anche i suoi riflessi
            let wk = self.w_casco.passo();
            let k1 = self.casco_vicino.elabora(self.casco_eq2.elabora(self.casco_eq1.elabora(casco.0, 0), 0), 0);
            let k2 = self.casco_vicino.elabora(self.casco_eq2.elabora(self.casco_eq1.elabora(casco.1, 1), 1), 1);
            let (p1, p2) = self.casco_pettine.elabora(k1, k2);
            let asc = self.asciutto.passo();
            l += (p1 + (k1 - p1) * asc) * wk;
            r += (p2 + (k2 - p2) * asc) * wk;
            // le ossa: solo i bassi, al centro
            let o = self.ossa_lp2.elabora(self.ossa_lp1.elabora(ossa, 0), 0) * self.w_ossa.passo() * self.c_ossa.passo();
            l += o;
            r += o;

            // l’ipossia, e lo stereo che si stringe
            if self.ipossia_attiva {
                l = self.ipossia.elabora(l, 0);
                r = self.ipossia.elabora(r, 1);
            }
            let w = self.larghezza.passo();
            let (mid, side) = ((l + r) * 0.5, (l - r) * 0.5 * w);
            let vg = self.volume.passo() * self.c_generale.passo();
            let vp = vg * self.pausa.passo();
            let v = vp * self.ingresso.passo();
            let (mut l, mut r) = ((mid + side) * v, (mid - side) * v);
            // il parlato, di chiunque
            let (mut pl, mut pr) = (0.0f32, 0.0f32);
            // la musica: la sua sala, il suo cursore; si abbassa nella pausa, ma non è del mondo:
            // quando il mondo si spegne (un finale) o comincia, lei ha il suo tempo
            if musica_viva {
                let gm = self.musica.guadagno();
                let (dl, dr) = self.musica.campione();
                let (wl, wr) = self.riverbero_musica.elabora(dl, dr);
                let k = LIV_MUSICA * vp * gmus * s_musica * lv.musica * gm;
                l += (dl * MUSICA_ASCIUTTA + wl) * k;
                r += (dr * MUSICA_ASCIUTTA + wr) * k;
                // i file hanno già il loro riverbero: non passano dalla sala
                let (fl, fr) = self.musica.campione_file();
                let kf = LIV_MUSICA * vp * gmus * s_musica * lv.musica;
                l += fl * kf;
                r += fr * kf;
                // la voce dell’Anziano (32): asciutta, sul cursore del parlato; i suoi picchi li tiene un tetto suo,
                // come per William
                let (al, ar) = self.musica.campione_voce();
                let kv = vp * gp;
                let (mut al, mut ar) = (al * kv, ar * kv);
                let pa = al.abs().max(ar.abs());
                let ea = self.tetto_anziano.segui(pa).max(pa);
                if ea > tetto_voci {
                    let g = tetto_voci / ea;
                    al *= g;
                    ar *= g;
                }
                pl += al;
                pr += ar;
            }
            // Yusuf e la scatola nera di L.V.: la radio e il nastro ce li hanno già nel file; asciutti, sul cursore
            // del parlato, come l’Anziano
            let (yl, yr) = self.voci_radio.campione();
            let ky = vp * gp * s_filo * LIV_YUSUF;
            let (mut yl, mut yr) = (yl * ky, yr * ky);
            // la voce di servizio (documento 35, §11): la tuta e il gioco, asciutta, sul cursore del parlato; la
            // protezione vitale non la chiude, perché è lei che la annuncia
            let (sl, sr_) = self.voci_nave.campione_servizio();
            let ks = vp * gp * LIV_SERVIZIO;
            let (mut sl, mut sr_) = (sl * ks, sr_ * ks);
            // i suoi picchi li tiene un tetto suo, come per William
            let ps = sl.abs().max(sr_.abs());
            let es = self.tetto_servizio.segui(ps).max(ps);
            if es > tetto_voci {
                let g = tetto_voci / es;
                sl *= g;
                sr_ *= g;
            }
            pl += sl;
            pr += sr_;
            // la scena di un finale (finale.rs): la voce è William (e, per la riga del registro, la voce di servizio,
            // che ha il suo stesso livello), e va con lui sotto il suo tetto
            let scena = if self.finale.attiva() { Some(self.finale.campione()) } else { None };
            // William (documento 41): il narratore, asciutto, sul cursore del parlato
            let (wl, wr) = self.racconto.campione();
            let kw = vp * gp * LIV_WILLIAM;
            let (mut wl, mut wr) = (wl * kw, wr * kw);
            if let Some(u) = &scena {
                // fuori dalla pausa, come l'intro: nella scena non ci sono pannelli
                let k = vg * gp * LIV_WILLIAM;
                wl += u.voce.0 * k;
                wr += u.voce.1 * k;
            }
            // i suoi picchi li tiene un tetto suo: così il limitatore del mixer non abbassa il mondo a ogni sua
            // consonante forte
            let pw = wl.abs().max(wr.abs());
            let ew = self.tetto_william.segui(pw).max(pw);
            if ew > tetto_voci {
                let g = tetto_voci / ew;
                wl *= g;
                wr *= g;
            }
            pl += wl;
            pr += wr;
            // l'intro: il suo sound design sta sul cursore degli effetti, il re e il tema su quello della
            // musica (il tema come i file di musica), la voce di L.V. su quello del parlato
            if self.intro.attiva() {
                let u = self.intro.campione();
                let kfx = vg * ge * lv.intro;
                let kmu = vg * gmus * s_musica * lv.musica;
                let kfile = LIV_MUSICA * kmu;
                let kpa = vg * gp;
                l += u.suoni.0 * kfx + u.re.0 * kmu + u.tema.0 * kfile;
                r += u.suoni.1 * kfx + u.re.1 * kmu + u.tema.1 * kfile;
                // le voci dell’intro vanno con quelle della radio e del nastro: nel gioco non parlano mai insieme
                yl += u.voce.0 * kpa;
                yr += u.voce.1 * kpa;
            }
            // Yusuf, L.V. e le voci dell’intro: il loro tetto c’è soltanto con le due opzioni
            if ridotti {
                let py = yl.abs().max(yr.abs());
                let ey = self.tetto_radio.segui(py).max(py);
                if ey > tetto_voci {
                    let g = tetto_voci / ey;
                    yl *= g;
                    yr *= g;
                }
            }
            pl += yl;
            pr += yr;
            // la scena di un finale: i suoni della nave sul cursore degli effetti, al livello del sound design
            // dell'intro; la musica su quello della musica, come i file
            if let Some(u) = scena {
                let kfx = vg * ge * lv.intro;
                let kfile = LIV_MUSICA * vg * gmus * s_musica * lv.musica;
                l += u.suoni.0 * kfx + u.musica.0 * kfile;
                r += u.suoni.1 * kfx + u.musica.1 * kfile;
            }
            // l’interfaccia: asciutta, fuori dalla pausa e dall’ingresso (si tocca anche lì)
            l += ui.0 * vg;
            r += ui.1 * vg;
            // la dinamica ridotta: 3:1 sopra −30 dBFS, e i suoni piccoli più alti (il mondo e la musica: le voci sono
            // già tutte alla stessa altezza)
            if self.mix.dinamica_ridotta {
                let e = self.dinamica.segui(l.abs().max(r.abs()));
                let g = if e > soglia_dinamica { (soglia_dinamica / e).powf(2.0 / 3.0) } else { 1.0 } * db(6.0);
                l *= g;
                r *= g;
            }
            // i suoni intensi ridotti: il tetto del mondo e della musica
            if self.mix.intensi_ridotti {
                let ora = l.abs().max(r.abs());
                let e = self.tetto_mondo.segui(ora).max(ora);
                if e > soglia_mondo {
                    let g = soglia_mondo / e;
                    l *= g;
                    r *= g;
                }
            }
            l += pl;
            r += pr;
            // i picchi: un tetto vero a −2 dB; segue anche il picco di adesso, così nessun transitorio passa prima
            // dell’inviluppo
            let ora = l.abs().max(r.abs());
            let e = self.limitatore.segui(ora).max(ora);
            if e > soglia_picchi {
                let g = soglia_picchi / e;
                l *= g;
                r *= g;
            }
            if self.mix.mono {
                let m = (l + r) * 0.5;
                l = m;
                r = m;
            }
            let (l, r) = (morbido(l), morbido(r));
            frame.left = l;
            frame.right = r;
            self.energia += (l * l + r * r) as f64 * 0.5;
            self.campioni_misurati += 1;
        }
        // quello che la pagina può leggere
        let s = &self.stato;
        s.fase.store(self.fiato.fase().to_bits(), Ordering::Relaxed);
        s.al_minuto.store(if self.fiato.acceso { self.fiato.al_minuto() } else { 0.0 }.to_bits(), Ordering::Relaxed);
        s.voci.store(self.colpi.len() as u32, Ordering::Relaxed);
        s.protezione.store(self.protezione, Ordering::Relaxed);
        s.racconto.store(self.racconto.si_sente(), Ordering::Relaxed);
        s.parlato.store(self.si_parla(), Ordering::Relaxed);
        if self.campioni_misurati as f32 >= self.sr * 0.1 {
            let rms = (self.energia / self.campioni_misurati as f64).sqrt();
            s.livello.store((20.0 * (rms + 1e-9).log10() as f32).to_bits(), Ordering::Relaxed);
            self.energia = 0.0;
            self.campioni_misurati = 0;
        }
    }
}

// I livelli degli strati, in dB. Tarati con le misure dei rendering
// (examples/rendi_ambienti.rs): una plancia calma intorno a −24 LUFS, il re sotto il
// pavimento intorno a −30, il fiato calmo intorno a −26.
const LIV_VENTILAZIONE: f32 = -15.5;
const LIV_POMPE: f32 = -7.0;
const LIV_RE: f32 = -10.0;
const LIV_RE_OSSA: f32 = -14.0;
const LIV_RE_RAMPA: f32 = -10.0;
const LIV_VENTOLA: f32 = -17.0;
const LIV_BRUSIO: f32 = -10.0;
const LIV_RADIO: f32 = -9.0;
const LIV_GEMITO: f32 = -18.0;
const LIV_FILO: f32 = -12.0;
/// Le voci della nave nella cuffia (lineare), sopra il livello delle parole a cui il lettore porta
/// ogni battuta: tarato perché escano dove usciva il filo (la mediana delle parole a −31 dBFS,
/// documento 35, §8): −2,5 dB, perché il compressore della cuffia ne toglie una parte. Con William che racconta
/// intorno a loro restavano indietro: l'autore, il 26 novembre 2026, «forse le voci non william sono leggermente
/// piu basse di william»; alzate di 4 dB sentiti (il valore da 0,75 a 3; il resto
/// lo toglie il compressore). Restano più lontane di lui
const LIV_VOCI_NAVE: f32 = 3.0;
/// Yusuf sopra il livello delle parole a cui il lettore porta ogni battuta (−27 dBFS): +9 dB, le parole a circa
/// −18 dBFS, come William. Era +6 (documento 35, §8): con William fra le sue frasi (documento 41, §5) l'autore, il
/// 17 novembre 2026: «la voce di Yusuf è lievemente più bassa rispetto a quella di Leo» (la radio ha la banda stretta:
/// allo stesso livello, nelle scene rese, William stava 4–5 LUFS sopra di lui)
const LIV_YUSUF: f32 = 2.818;
/// La voce di servizio sopra il livello delle parole a cui il lettore porta ogni parte (−27 dBFS): +9 dB, le parole
/// a circa −18 dBFS, come William. Era +4 (−23, un poco sotto Yusuf); alzato William, restava 5 dB sotto di lui, e
/// nello stesso turno si sentono uno dopo l'altra: l'autore, sulla beta 14 (16 novembre 2026), «la voce
/// dell'assistente è bassa come era bassa la voce di William nel gioco, quando legge il risultato dell'analisi
/// della nave». I picchi (la cresta delle parti arriva a 24 dB) li piega lo stesso tetto di William
const LIV_SERVIZIO: f32 = 2.818;
/// William sopra il livello delle parole a cui il lettore porta ogni presa (−27 dBFS): +9 dB, le parole a circa
/// −18 dBFS. Era +5 (−22 dBFS, appena 2 dB sopra la plancia calma): l'autore, giocando la beta 13 (16 novembre
/// 2026), «La voce di William nella parte "gioco" è un po' bassina». È la voce che porta il gioco, come un
/// audiolibro: davanti al mondo e alla musica, che non scende sotto di lui (documento 41, §3)
const LIV_WILLIAM: f32 = 2.818;
/// Il tetto dei suoi picchi (−4,5 dBFS): la cresta delle prese è di 19 dB sopra le parole, e a −18 i picchi
/// passerebbero lo zero; il tetto li piega lui, prima del limitatore del mixer
const TETTO_WILLIAM: f32 = 0.596;
const LIV_CUORE: f32 = -10.0;
const LIV_ACUFENE: f32 = -42.0;
const LIV_PASSI: f32 = -24.0;
/// La musica: quanto va moltiplicata (lineare) perché gli strati scritti in dB sotto lo
/// zero di ogni strato stiano al livello giusto (le prove `calibra` e le misure di loudness),
/// e quanto del suo asciutto resta sopra il riverbero.
const LIV_MUSICA: f32 = 1.0;
const MUSICA_ASCIUTTA: f32 = 0.6;

// -------------------------------------------------------------------------------------
//  Il mondo come suono di kira
// -------------------------------------------------------------------------------------
pub struct DatiMondo {
    pub mondo: Mondo,
    pub prima_del_blocco: Option<Box<dyn FnMut(usize) + Send>>,
}

pub struct SuonoMondo {
    mondo: Mondo,
    prima_del_blocco: Option<Box<dyn FnMut(usize) + Send>>,
    ricampiona: Ricampionatore,
}

impl SoundData for DatiMondo {
    type Error = ();
    type Handle = ();

    fn into_sound(self) -> Result<(Box<dyn Sound>, Self::Handle), Self::Error> {
        Ok((Box::new(SuonoMondo { mondo: self.mondo, prima_del_blocco: self.prima_del_blocco, ricampiona: Ricampionatore::nuovo() }), ()))
    }
}

impl Sound for SuonoMondo {
    fn process(&mut self, out: &mut [Frame], dt: f64, _info: &Info) {
        if let Some(f) = &mut self.prima_del_blocco {
            f(out.len());
        }
        // Il dispositivo può cambiare frequenza a partita in corso: kira segue quello predefinito
        // (le cuffie collegate) e cambia soltanto `dt`. Il mondo ha i filtri, i ritardi, la lettura
        // dei file e la musica alla frequenza con cui è nato: resta lì, e la sua uscita si
        // ricampiona (revisione 25, M4). Alla frequenza di sempre, nessun passaggio in più.
        let (sr_dispositivo, sr_mondo) = (1.0 / dt, self.mondo.sr as f64);
        if (sr_dispositivo - sr_mondo).abs() < 0.5 {
            self.ricampiona.azzera();
            self.mondo.rendi(out, dt);
        } else {
            self.ricampiona.rendi(&mut self.mondo, out, sr_mondo / sr_dispositivo);
        }
    }

    fn finished(&self) -> bool {
        self.mondo.finito()
    }
}

/// L’uscita del mondo alla frequenza del dispositivo, quando non è la sua: il mondo rende alla
/// propria frequenza, a pezzi di `PEZZO` frame, e qui si interpola (Hermite a quattro punti).
/// Tutta la memoria è riservata all’inizio: niente allocazioni nel thread audio.
struct Ricampionatore {
    /// i frame del mondo ancora da leggere, con uno prima della posizione per l’interpolazione
    fonte: Vec<Frame>,
    /// dove si legge nella fonte, in frame del mondo (sempre almeno 1)
    pos: f64,
    /// sta ricampionando: la fonte ha il suo frame «prima» (può anche essere vuota, quando la posizione è già
    /// oltre i frame resi: revisione 37, M14)
    avviato: bool,
}

const PEZZO: usize = 64;

impl Ricampionatore {
    fn nuovo() -> Self {
        Ricampionatore { fonte: Vec::with_capacity(4096), pos: 1.0, avviato: false }
    }

    /// Tornati alla frequenza del mondo: quello che restava non serve più.
    fn azzera(&mut self) {
        if self.avviato {
            self.fonte.clear();
            self.pos = 1.0;
            self.avviato = false;
        }
    }

    /// `passo`: quanti frame del mondo per ogni frame del dispositivo.
    fn rendi(&mut self, mondo: &mut Mondo, out: &mut [Frame], passo: f64) {
        let dt = 1.0 / mondo.sr as f64;
        if !self.avviato {
            // il primo frame «prima» è silenzio: si comincia da lì
            self.fonte.clear();
            self.fonte.push(Frame::ZERO);
            self.pos = 1.0;
            self.avviato = true;
        }
        for f in out.iter_mut() {
            let i = self.pos as usize;
            while i + 2 >= self.fonte.len() {
                let da = self.fonte.len();
                self.fonte.resize(da + PEZZO, Frame::ZERO);
                mondo.rendi(&mut self.fonte[da..], dt);
            }
            let t = (self.pos - i as f64) as f32;
            let (a, b, c, d) = (self.fonte[i - 1], self.fonte[i], self.fonte[i + 1], self.fonte[i + 2]);
            *f = Frame { left: hermite(a.left, b.left, c.left, d.left, t), right: hermite(a.right, b.right, c.right, d.right, t) };
            self.pos += passo;
        }
        // si tiene un frame prima della posizione, e quelli dopo. Con più di quattro frame del mondo per ogni
        // frame del dispositivo (un vivavoce a 8 kHz) la posizione può stare oltre i frame già resi: se ne tolgono
        // quanti ce ne sono, e la posizione resta giusta rispetto a quelli che verranno (revisione 37, M14: senza
        // questo limite il thread audio cadeva, e il gioco restava muto fino al riavvio)
        let via = (self.pos as usize).saturating_sub(1).min(self.fonte.len());
        if via > 0 {
            self.fonte.drain(..via);
            self.pos -= via as f64;
        }
    }
}

/// L’interpolazione di Hermite (Catmull-Rom) fra `y1` e `y2`, a `t` fra 0 e 1.
#[inline]
fn hermite(y0: f32, y1: f32, y2: f32, y3: f32, t: f32) -> f32 {
    let c1 = 0.5 * (y2 - y0);
    let c2 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
    let c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
    ((c3 * t + c2) * t + c1) * t + y1
}

#[cfg(test)]
mod prove_mix {
    use super::*;

    #[test]
    fn il_parlato_ha_il_suo_cursore() {
        // una versione dell’app senza «parlato» manda un mix senza il campo: vale il pieno
        let vecchio: Mix = serde_json::from_str(r#"{"generale":0.5,"musica":0.25}"#).unwrap();
        assert_eq!(vecchio.parlato, 1.0);
        assert_eq!(vecchio.generale, 0.5);
        // il cursore arriva al canale, al quadrato come gli altri
        let (mut m, tx, _) = Mondo::nuovo(48000.0, 7);
        assert_eq!(m.c_parlato.meta(), 1.0);
        tx.send(Comando::Mix(Mix { parlato: 0.5, ..Mix::default() })).unwrap();
        m.rendi(&mut [kira::Frame::ZERO; 64], 1.0 / 48000.0);
        assert!((m.c_parlato.meta() - 0.25).abs() < 1e-6, "il parlato a metà dovrebbe stare a un quarto");
        assert_eq!(m.c_musica.meta(), 1.0, "il cursore del parlato non deve toccare la musica");
    }

    /// Un mondo che suona la soglia dell’atto II da un «file» finto: un seno a 440 Hz.
    fn mondo_con_un_la(sr: f32) -> Mondo {
        use super::musica_file::{Biblioteca, Pcm, Pezzo};
        let (mut m, tx, _) = Mondo::nuovo(sr, 7);
        let sr_file = 48000.0f32;
        let la = (0..(sr_file * 20.0) as usize).map(|i| {
            let v = 0.3 * (std::f32::consts::TAU * 440.0 * i as f32 / sr_file).sin();
            (v, v)
        });
        let mut b = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
        b.inserisci(Pezzo::S2, Pcm::da_frame(sr_file, la));
        m.musica.lettore().biblioteca = Some(b);
        tx.send(Comando::Solo(Some("musica".into()))).unwrap();
        tx.send(Comando::Musica(Brano::Atto2)).unwrap();
        m
    }

    /// L’ampiezza di `hz` in `x`, campionato a `sr`.
    fn goertzel(x: &[f32], hz: f32, sr: f32) -> f32 {
        let c = 2.0 * (std::f32::consts::TAU * hz / sr).cos();
        let (mut s1, mut s2) = (0.0f32, 0.0f32);
        for &v in x {
            let s = v + c * s1 - s2;
            s2 = s1;
            s1 = s;
        }
        (s1 * s1 + s2 * s2 - c * s1 * s2).max(0.0).sqrt() / x.len() as f32
    }

    #[test]
    fn al_cambio_di_frequenza_la_musica_resta_intonata() {
        // revisione 25, M4: il mondo nasce a 48 kHz, poi il dispositivo passa a 44,1 kHz (le
        // cuffie collegate). Senza ricampionare, il la del file uscirebbe a 404 Hz.
        let (sr_mondo, sr_disp) = (48000.0f32, 44100.0f32);
        let mut m = mondo_con_un_la(sr_mondo);
        let mut r = Ricampionatore::nuovo();
        let mut buf = vec![Frame::ZERO; 441];
        let mut x = Vec::new();
        for _ in 0..(6.0 * sr_disp / 441.0) as usize {
            r.rendi(&mut m, &mut buf, (sr_mondo / sr_disp) as f64);
            x.extend(buf.iter().map(|f| f.left));
        }
        let x = &x[(2.0 * sr_disp) as usize..];
        let giusto = goertzel(x, 440.0, sr_disp);
        let calante = goertzel(x, 440.0 * sr_disp / sr_mondo, sr_disp);
        assert!(giusto > 1e-4, "la musica non suona: {giusto}");
        assert!(giusto > calante * 20.0, "il la dovrebbe restare a 440 Hz: a 440 {giusto}, a 404 {calante}");

        // e il livello è quello del mondo che suona alla sua frequenza
        let mut diretto = mondo_con_un_la(sr_mondo);
        let mut buf = vec![Frame::ZERO; 480];
        let mut y = Vec::new();
        for _ in 0..(6.0 * sr_mondo / 480.0) as usize {
            diretto.rendi(&mut buf, 1.0 / sr_mondo as f64);
            y.extend(buf.iter().map(|f| f.left));
        }
        let y = &y[(2.0 * sr_mondo) as usize..];
        let rms = |v: &[f32]| (v.iter().map(|a| (a * a) as f64).sum::<f64>() / v.len() as f64).sqrt();
        let scarto = 20.0 * (rms(x) / rms(y)).log10();
        assert!(scarto.abs() < 0.5, "il ricampionamento cambia il livello di {scarto:.2} dB");
        // il ricampionatore non cresce: la sua memoria resta quella riservata all’inizio
        assert!(r.fonte.capacity() == 4096, "la fonte è cresciuta: {}", r.fonte.capacity());

        // la prova che lo scenario è quello vero: il mondo reso al `dt` del dispositivo, come
        // faceva prima, mette il la a 404 Hz
        let mut vecchio = mondo_con_un_la(sr_mondo);
        let mut buf = vec![Frame::ZERO; 441];
        let mut z = Vec::new();
        for _ in 0..(6.0 * sr_disp / 441.0) as usize {
            vecchio.rendi(&mut buf, 1.0 / sr_disp as f64);
            z.extend(buf.iter().map(|f| f.left));
        }
        let z = &z[(2.0 * sr_disp) as usize..];
        assert!(goertzel(z, 440.0 * sr_disp / sr_mondo, sr_disp) > goertzel(z, 440.0, sr_disp) * 20.0, "senza ricampionare il la dovrebbe calare");
    }

    #[test]
    fn il_fruscio_della_cuffia_segue_il_cursore_degli_ambienti() {
        // revisione 37, L22: nel relitto, con la cuffia accesa, il fruscio seguiva solo il volume generale
        let livello = |ambienti: f32| {
            let (mut m, tx, _) = Mondo::nuovo(48000.0, 7);
            tx.send(Comando::Turno(serde_json::from_str(
                r#"{"stati": {"stanza": "vestibolo delle gole", "tuta": true, "aria": 80, "fuga": "lontana", "porta_interna": "aperta",
                    "contatto": "avvenuto", "atto": 2, "esito": "in_corso"}, "eventi": [{"evento": "caricamento"}]}"#,
            ).unwrap()))
            .unwrap();
            tx.send(Comando::Solo(Some("fruscio".into()))).unwrap();
            tx.send(Comando::Mix(Mix { ambienti, ..Mix::default() })).unwrap();
            let mut buf = vec![Frame::ZERO; 256];
            let (mut somma, mut n) = (0.0f64, 0usize);
            for k in 0..(8.0 * 48000.0 / 256.0) as usize {
                m.rendi(&mut buf, 1.0 / 48000.0);
                if k > 750 {
                    somma += buf.iter().map(|f| (f.left * f.left) as f64).sum::<f64>();
                    n += buf.len();
                }
            }
            10.0 * (somma / n as f64 + 1e-20).log10()
        };
        let (pieno, spento) = (livello(1.0), livello(0.0));
        assert!(pieno > -90.0, "nel relitto il fruscio della cuffia dovrebbe sentirsi: {pieno:.1} dB");
        assert!(spento < pieno - 40.0, "con gli ambienti a zero il fruscio resta: {spento:.1} dB contro {pieno:.1}");
    }

    #[test]
    fn un_mondo_fermo_lascia_i_pezzi_decodificati() {
        // revisione 37, M15: il mondo del menu, fermato quando comincia la partita, teneva in memoria i suoi
        // brani decodificati fino all’avvio del mondo successivo. Qui: un brano che suona e uno soltanto decodificato
        use super::musica_file::{Biblioteca, Pcm, Pezzo};
        let sr = 48000.0f32;
        let (mut m, tx, _) = Mondo::nuovo(sr, 7);
        let seno = |secondi: f32| Pcm::da_frame(sr, (0..(sr * secondi) as usize).map(|i| {
            let v = 0.3 * (std::f32::consts::TAU * 440.0 * i as f32 / sr).sin();
            (v, v)
        }));
        let mut b = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
        b.inserisci(Pezzo::S2, seno(30.0));
        let suona = std::sync::Arc::downgrade(&b.pronto(Pezzo::S2).unwrap());
        m.musica.lettore().biblioteca = Some(b);
        // una battuta dell’Anziano già decodificata, che non sta suonando
        let mut voci = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
        voci.inserisci(Pezzo::AN1, seno(10.0));
        let ferma = std::sync::Arc::downgrade(&voci.pronto(Pezzo::AN1).unwrap());
        m.musica.lettore_voce().biblioteca = Some(voci);
        tx.send(Comando::Musica(Brano::Atto2)).unwrap();
        let mut buf = vec![Frame::ZERO; 256];
        let mut rendi = |m: &mut Mondo, secondi: f32| {
            let mut picco = 0.0f32;
            for _ in 0..(secondi * sr / 256.0) as usize {
                m.rendi(&mut buf, 1.0 / sr as f64);
                picco = buf.iter().fold(picco, |p, f| p.max(f.left.abs()));
            }
            picco
        };
        assert!(rendi(&mut m, 2.0) > 0.01, "la musica dovrebbe suonare");
        assert!(suona.upgrade().is_some() && ferma.upgrade().is_some());
        // il mondo si ferma: sfuma come sempre (un secondo e mezzo), e finché si sente non lascia niente
        tx.send(Comando::Ferma).unwrap();
        assert!(rendi(&mut m, 0.5) > 0.001, "mezzo secondo dopo il mondo sfuma ancora");
        assert!(!m.finito() && suona.upgrade().is_some());
        rendi(&mut m, 6.0);
        assert!(m.finito(), "il mondo fermo dovrebbe aver finito");
        // i pezzi li libera il thread di lavoro: gli si dà il tempo
        for _ in 0..200 {
            if suona.upgrade().is_none() && ferma.upgrade().is_none() {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(10));
        }
        assert!(suona.upgrade().is_none(), "il brano che suonava è ancora in memoria");
        assert!(ferma.upgrade().is_none(), "la battuta decodificata è ancora in memoria");
    }

    #[test]
    fn con_i_suoni_ridotti_la_musica_sta_ferma_sotto_william() {
        // una nota ferma al posto della musica, e William che parla a colpi: la nota non si deve muovere. Con un tetto solo,
        // in fondo al mixer, scendeva di sette decibel a ogni parola (revisione 44, MUS-2)
        use super::musica_file::{Biblioteca, Pcm, Pezzo};
        let sr = 48000.0f32;
        let tono = |hz: f32, secondi: f32, a_colpi: bool| {
            Pcm::da_frame_con(sr, (0..(secondi * sr) as usize).map(move |n| {
                let t = n as f32 / sr;
                let g = if a_colpi && (t * 2.5).fract() > 0.55 { 0.0 } else { 0.4 };
                let v = g * (std::f32::consts::TAU * hz * t).sin();
                (v, v)
            }), true)
        };
        // l’ampiezza della nota, finestra per finestra, in dB
        let nota = |mix: Mix, parla: bool| {
            let (mut m, tx, _) = Mondo::nuovo(sr, 7);
            let presa = Pezzo::della_presa("FU-014").unwrap();
            let mut b = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
            b.inserisci(presa, tono(900.0, 8.0, true));
            m.racconto.con_biblioteca(b);
            let mut b = Biblioteca::nuova(std::path::PathBuf::from("non-esiste"));
            b.inserisci(Pezzo::M1a, tono(330.0, 30.0, false));
            b.inserisci(Pezzo::M1b, tono(330.0, 30.0, false));
            m.musica.lettore().biblioteca = Some(b);
            tx.send(Comando::Mix(mix)).unwrap();
            tx.send(Comando::Solo(Some("musica".into()))).unwrap();
            tx.send(Comando::Musica(musica::Brano::Menu)).unwrap();
            let mut buf = vec![Frame::ZERO; 256];
            let mut suona = |m: &mut Mondo, s: f32| {
                let mut y = Vec::new();
                for _ in 0..(s * sr / 256.0) as usize {
                    m.rendi(&mut buf, 1.0 / sr as f64);
                    y.extend(buf.iter().map(|f| (f.left + f.right) * 0.5));
                }
                y
            };
            suona(&mut m, 6.0);
            if parla {
                m.racconto.turno(&[presa], &[], 0.1);
            }
            let y = suona(&mut m, 6.0);
            let mut out = Vec::new();
            for f in y[(0.5 * sr) as usize..].chunks_exact((0.05 * sr) as usize) {
                let (mut c, mut s) = (0.0f64, 0.0f64);
                for (n, v) in f.iter().enumerate() {
                    let a = std::f64::consts::TAU * 330.0 * n as f64 / sr as f64;
                    c += *v as f64 * a.cos();
                    s += *v as f64 * a.sin();
                }
                out.push(10.0 * ((c * c + s * s) / (f.len() as f64).powi(2) * 4.0 + 1e-20).log10());
            }
            let picco = y.iter().fold(0.0f32, |p, v| p.max(v.abs()));
            (out, picco)
        };
        for mix in [Mix::default(), Mix { intensi_ridotti: true, ..Mix::default() }, Mix { dinamica_ridotta: true, ..Mix::default() }] {
            let (senza, _) = nota(mix.clone(), false);
            let (con, picco) = nota(mix.clone(), true);
            assert!(senza[0] > -60.0 && picco > 0.1, "la prova che lo scenario è quello vero: la nota {:.1} dB, il picco {picco:.2}", senza[0]);
            let peggio = con.iter().zip(&senza).map(|(a, b)| (a - b).abs()).fold(0.0, f64::max);
            assert!(peggio < 1.0, "sotto William la musica si muove di {peggio:.1} dB (intensi ridotti {}, dinamica ridotta {})", mix.intensi_ridotti, mix.dinamica_ridotta);
        }
    }

    #[test]
    fn il_ricampionatore_regge_un_dispositivo_quattro_volte_piu_lento_o_piu_veloce() {
        // revisione 37, M14: le cuffie Bluetooth che passano al vivavoce a 8 kHz con un mondo nato a 44,1 kHz
        // (cinque frame e mezzo del mondo per ogni frame del dispositivo), o un mondo nato a 192 kHz e cuffie
        // normali collegate dopo. Alla fine di un blocco la posizione può stare oltre i frame resi, e toglierne
        // «fino alla posizione» faceva cadere il thread audio: il gioco restava muto fino al riavvio. Il conto del
        // documento: mondo a 44,1 kHz, dispositivo a 8 kHz, primo blocco di 47 frame, 257 in memoria e 259 da togliere.
        for (sr_mondo, sr_disp, blocco) in [(44100.0f32, 8000.0f32, 47usize), (44100.0, 8000.0, 80), (192000.0, 44100.0, 441), (48000.0, 8000.0, 160)] {
            let passo = (sr_mondo / sr_disp) as f64;
            assert!(passo > 4.0);
            let mut m = mondo_con_un_la(sr_mondo);
            let mut r = Ricampionatore::nuovo();
            let mut buf = vec![Frame::ZERO; blocco];
            let mut x = Vec::new();
            for _ in 0..(6.0 * sr_disp / blocco as f32) as usize {
                r.rendi(&mut m, &mut buf, passo);
                assert!(buf.iter().all(|f| f.left.is_finite() && f.right.is_finite()));
                assert!(r.pos >= 1.0, "la posizione deve restare dopo il frame di prima: {}", r.pos);
                x.extend(buf.iter().map(|f| f.left));
            }
            // la musica c’è ancora, e il la è rimasto un la
            let x = &x[(2.0 * sr_disp) as usize..];
            let giusto = goertzel(x, 440.0, sr_disp);
            let calante = goertzel(x, 440.0 * sr_disp / sr_mondo, sr_disp);
            assert!(giusto > 1e-4, "da {sr_mondo} a {sr_disp} Hz la musica non suona: {giusto}");
            assert!(giusto > calante * 20.0, "da {sr_mondo} a {sr_disp} Hz il la non è più a 440 Hz: {giusto} contro {calante}");
        }
        // e dall’altra parte: un dispositivo più di quattro volte più veloce del mondo
        for (sr_mondo, sr_disp, blocco) in [(44100.0f32, 192000.0f32, 512usize), (8000.0, 48000.0, 480)] {
            let passo = (sr_mondo / sr_disp) as f64;
            assert!(passo < 0.25);
            let mut m = mondo_con_un_la(sr_mondo);
            let mut r = Ricampionatore::nuovo();
            let mut buf = vec![Frame::ZERO; blocco];
            let mut x = Vec::new();
            for _ in 0..(6.0 * sr_disp / blocco as f32) as usize {
                r.rendi(&mut m, &mut buf, passo);
                assert!(buf.iter().all(|f| f.left.is_finite() && f.right.is_finite()));
                x.extend(buf.iter().map(|f| f.left));
            }
            let x = &x[(2.0 * sr_disp) as usize..];
            let giusto = goertzel(x, 440.0, sr_disp);
            assert!(giusto > 1e-4, "da {sr_mondo} a {sr_disp} Hz la musica non suona: {giusto}");
            assert!(giusto > goertzel(x, 440.0 * sr_disp / sr_mondo, sr_disp) * 20.0, "da {sr_mondo} a {sr_disp} Hz il la non è più a 440 Hz");
        }
    }
}
