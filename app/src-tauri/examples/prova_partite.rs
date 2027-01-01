//! La prova del suono sulle partite di collaudo: ogni traccia (strumenti/audio/traccia.py
//! --tutti) giocata dal motore audio, in fretta (un secondo e mezzo per turno), con i
//! controlli:
//!   1. ogni evento che arriva dal ponte è uno di quelli che la regia conosce;
//!   2. ogni stanza che arriva è una delle ventitré;
//!   3. il suono resta un numero vero, sotto −1 dB (bibbia, §1.7), e non tace mai quando
//!      la partita è in corso (il vuoto dello scafo e l’anticamera hanno sempre il fiato);
//!   4. il motore sta largamente dentro il tempo reale: almeno 5 volte, o quanto dice
//!      RELITTO_VELOCITA_MINIMA (su GitHub 1,5: le macchine condivise sono lente e variano);
//!   5. con le voci vere (`audio/musica-ia/`), al passo di chi legge e non le aspetta (venti caratteri al secondo, e tre
//!      secondi per scegliere): due voci non parlano mai insieme, e nessuna comincia in un’altra stanza (revisione 44,
//!      REG-1 e REG-7: in una partita capitava quattordici volte).
//!
//!   python strumenti/audio/traccia.py --tutti --cartella <cartella>
//!   cargo run --release --example prova_partite -- <cartella>
//!
//! Esce con 1 se una partita non passa.

mod comune;

use std::path::PathBuf;

use comune::{leggi_traccia, Traccia, SR};
use kira::Frame;
use relitto_lib::mondo::stanze::stanza;
use relitto_lib::mondo::{Comando, Mondo, EVENTI_NOTI};

/// Le voci vere di una partita, senza il resto: quante se ne sentono, quanti minuti dura, e che cosa non va.
fn le_voci(t: &Traccia) -> (usize, f32, Vec<String>) {
    const BLOCCO: usize = 480;
    let (mut mondo, tx, _stato) = Mondo::nuovo(SR, 5);
    mondo.cartella_musica(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../audio/musica-ia"));
    let (mut sentite, mut secondi, mut problemi) = (0, 0.0f32, Vec::new());
    // in che stanza è stata mandata ogni battuta, e chi si sentiva al blocco di prima
    let mut mandate: std::collections::HashMap<String, String> = std::collections::HashMap::new();
    let mut prima = [None; 6];
    for (k, turno) in t.turni.iter().enumerate() {
        let stanza = &turno.suono.stati.stanza;
        for b in turno.suono.eventi.iter().filter(|e| e.evento == "voci").flat_map(|e| &e.battute) {
            mandate.insert(format!("{b}.mp3"), stanza.clone());
        }
        tx.send(Comando::Turno(turno.suono.clone())).expect("il canale");
        let ultimo = k + 1 == t.turni.len();
        let durata = 3.0 + turno.caratteri as f32 / 20.0 + if ultimo { 20.0 } else { 0.0 };
        let mut insieme = 0;
        for _ in 0..(durata * SR) as usize / BLOCCO {
            let ora = mondo.avanti_con_le_voci(BLOCCO, 1.0 / SR as f64);
            secondi += BLOCCO as f32 / SR;
            for f in ora.iter().zip(&prima).filter(|(o, p)| o != p).filter_map(|(o, _)| *o) {
                sentite += 1;
                // le prese di William, e le registrazioni che il motore fa ripartire da sé (il giro del Piccolo), non
                // stanno nelle battute del turno
                if let Some(s) = mandate.get(f).filter(|s| *s != stanza) {
                    problemi.push(format!("turno {k}: «{f}», detta in {s}, arriva in {stanza}"));
                }
            }
            let chi: Vec<&str> = ora.iter().flatten().copied().collect();
            insieme = if chi.len() > 1 { insieme + 1 } else { 0 };
            if insieme == 8 {
                problemi.push(format!("turno {k}, «{}»: parlano insieme {}", turno.comando.as_deref().unwrap_or("(inizio)"), chi.join(" e ")));
            }
            prima = ora;
        }
    }
    (sentite, secondi / 60.0, problemi)
}

/// I suoni sintetizzati di una partita, in fretta: il picco, le volte il tempo reale, e che cosa non va.
fn i_suoni(t: &Traccia, minima: f64) -> (f32, f64, Vec<String>) {
    let mut problemi: Vec<String> = Vec::new();
    let (mut mondo, tx, _stato) = Mondo::nuovo(SR, 5);
    let mut buf = vec![Frame::ZERO; 256];
    let mut picco = 0.0f32;
    let mut dove = String::new();
    let mut muti = 0;
    let mut secondi = 0.0f64;
    let t0 = std::time::Instant::now();
    for (k, turno) in t.turni.iter().enumerate() {
        for e in &turno.suono.eventi {
            if !EVENTI_NOTI.contains(&e.evento.as_str()) {
                problemi.push(format!("turno {k}: l’evento «{}» non è noto al suono", e.evento));
            }
        }
        if stanza(&turno.suono.stati.stanza).is_none() {
            problemi.push(format!("turno {k}: la stanza «{}» non è nella tabella", turno.suono.stati.stanza));
        }
        let finita = turno.suono.stati.esito != "in_corso";
        tx.send(Comando::Turno(turno.suono.clone())).expect("il canale");
        let mut energia = 0.0f64;
        let mut picco_turno = 0.0f32;
        let blocchi = (1.5 * SR / 256.0) as usize;
        for _ in 0..blocchi {
            mondo.rendi(&mut buf, 1.0 / SR as f64);
            for fr in &buf {
                if !fr.left.is_finite() || !fr.right.is_finite() {
                    problemi.push(format!("turno {k}: un campione non è un numero"));
                    break;
                }
                picco_turno = picco_turno.max(fr.left.abs()).max(fr.right.abs());
                energia += (fr.left * fr.left + fr.right * fr.right) as f64;
            }
        }
        secondi += 1.5;
        if picco_turno > picco {
            picco = picco_turno;
            let eventi: Vec<&str> = turno.suono.eventi.iter().map(|e| e.evento.as_str()).collect();
            dove = format!("turno {k}, «{}» in {}: {}", turno.comando.as_deref().unwrap_or("(inizio)"), turno.suono.stati.stanza, eventi.join(", "));
        }
        let rms = (energia / (blocchi * 256 * 2) as f64).sqrt();
        // il primo secondo e mezzo della partita sale piano dal nero: non conta
        if k > 0 && !finita && rms < 1e-4 {
            muti += 1;
        }
    }
    if muti > 0 {
        problemi.push(format!("{muti} turni in silenzio a partita in corso"));
    }
    if picco > 0.891 {
        problemi.push(format!("il picco passa −1 dB ({:.1} dB) al {dove}", 20.0 * picco.log10()));
    }
    let volte = secondi / t0.elapsed().as_secs_f64();
    if volte < minima {
        problemi.push(format!("troppo lento: {volte:.1} volte il tempo reale"));
    }
    (picco, volte, problemi)
}

/// Le stesse cose per ogni partita, `insieme` alla volta; i risultati tornano nell’ordine delle partite.
fn per_tutte<T: Send>(partite: &[Traccia], insieme: usize, prova: impl Fn(&Traccia) -> T + Sync) -> Vec<T> {
    let prossima = std::sync::atomic::AtomicUsize::new(0);
    let fatte = std::sync::Mutex::new(Vec::new());
    std::thread::scope(|s| {
        for _ in 0..insieme.max(1) {
            s.spawn(|| {
                while let Some((i, t)) = Some(prossima.fetch_add(1, std::sync::atomic::Ordering::Relaxed)).and_then(|i| partite.get(i).map(|t| (i, t))) {
                    let esito = prova(t);
                    fatte.lock().unwrap().push((i, esito));
                }
            });
        }
    });
    let mut fatte = fatte.into_inner().unwrap();
    fatte.sort_by_key(|(i, _)| *i);
    fatte.into_iter().map(|(_, x)| x).collect()
}

fn main() {
    let minima: f64 = std::env::var("RELITTO_VELOCITA_MINIMA").ok().and_then(|v| v.parse().ok()).unwrap_or(5.0);
    let cartella = PathBuf::from(std::env::args().nth(1).unwrap_or_else(|| "collaudo/tracce".to_string()));
    let mut file: Vec<PathBuf> = match std::fs::read_dir(&cartella) {
        Ok(d) => d.filter_map(|e| e.ok().map(|e| e.path())).filter(|p| p.extension().is_some_and(|x| x == "json")).collect(),
        Err(e) => {
            eprintln!("{}: {e}", cartella.display());
            std::process::exit(2);
        }
    };
    file.sort();
    let mut fallite = 0;
    let mut partite = Vec::new();
    for f in &file {
        match leggi_traccia(f) {
            Ok(t) => partite.push(t),
            Err(e) => {
                println!("[NO] {e}");
                fallite += 1;
            }
        }
    }
    // i suoni misurano anche quanto il motore è svelto: un processore su quattro, così non si rallentano fra loro (su
    // GitHub, una partita alla volta). Le voci, che si contano e basta, tutte insieme
    let processori = std::thread::available_parallelism().map_or(1, |n| n.get());
    let suoni = per_tutte(&partite, processori / 4, |t| i_suoni(t, minima));
    let voci = per_tutte(&partite, processori, le_voci);
    for ((t, (picco, volte, mut problemi)), (sentite, minuti, accavallate)) in partite.iter().zip(suoni).zip(voci) {
        if sentite == 0 {
            problemi.push("non si sente nessuna voce: la prova delle voci non guarda niente".into());
        }
        let riga = format!(
            "{} ({} turni, {}; picco {picco:.2}, {volte:.0} volte il tempo reale; {sentite} voci in {minuti:.0} minuti{})",
            t.percorso,
            t.turni.len(),
            t.esito,
            if accavallate.is_empty() { ", mai due insieme" } else { "" }
        );
        problemi.extend(accavallate);
        if problemi.is_empty() {
            println!("[OK] {riga}");
        } else {
            fallite += 1;
            println!("[NO] {riga}");
            problemi.dedup();
            for p in problemi.iter().take(8) {
                println!("     {p}");
            }
        }
    }
    println!("\n{} partite, {} non passano.", file.len(), fallite);
    std::process::exit(if fallite > 0 { 1 } else { 0 });
}
