//! Rende su file WAV il suono della scena di un finale (43-le-scene-dei-finali.md), con lo stesso motore che
//! suona nell'app, e dice il livello di ogni tratto. I momenti della scena arrivano da un file JSON
//! (`node strumenti/finali/momenti.mjs > momenti.json`), così il rendering segue i tempi di regia.ts.
//! La voce e la musica vengono dai file di `audio/musica-ia/` (con SENZA_FILE, senza).
//!
//!   cargo run --release --example rendi_finale -- <momenti.json> <cartella d'uscita> [--strati] [--titoli=40]
//!
//! Con `--strati` rende anche la voce, la musica e i suoni della nave da soli (tre file in più), e accanto al
//! livello di ogni tratto dice quello di ognuno: serve a controllare che la musica stia sotto la voce.
//! Con `--titoli=40` (la chiusa sulle stelle: i titoli di coda salgono sul cielo della scena) dopo la scena vengono
//! quaranta secondi dei titoli: la scena esce e parte la loro canzone, con gli stessi comandi che manda la pagina.

mod comune;

use std::path::PathBuf;

use comune::{scrivi_wav, SR};
use kira::Frame;
use relitto_lib::mondo::finale::DatiFinale;
use relitto_lib::mondo::{Brano, Comando, Mix, Mondo};

/// La scena con questi cursori: tutto il suo suono, in campioni stereo a 16 bit. `titoli`: quanti secondi dei
/// titoli di coda vengono dopo la scena (zero: nessuno, e restano tre secondi di coda).
fn rendi(dati: &DatiFinale, mix: Mix, titoli: f32) -> Result<Vec<i16>, String> {
    let (mut mondo, tx, _) = Mondo::nuovo(SR, 31);
    if std::env::var_os("SENZA_FILE").is_none() {
        mondo.cartella_musica(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../audio/musica-ia"));
    }
    tx.send(Comando::Mix(mix)).map_err(|e| e.to_string())?;
    tx.send(Comando::Finale(Some(dati.clone()))).map_err(|e| e.to_string())?;
    // il primo blocco fa partire la decodifica dei file; nel gioco hanno un paio di secondi, qui li si aspetta
    let mut buf = vec![Frame::ZERO; 128];
    mondo.rendi(&mut buf[..1], 1.0 / SR as f64);
    std::thread::sleep(std::time::Duration::from_millis(2500));
    let scena = ((dati.durata - dati.da + if titoli > 0.0 { 0.0 } else { 3.0 }) * SR) as usize;
    let n = scena + (titoli.max(0.0) * SR) as usize;
    let mut pcm: Vec<i16> = Vec::with_capacity(n * 2);
    let mut i = 0;
    let mut nei_titoli = false;
    while i < n {
        if !nei_titoli && titoli > 0.0 && i >= scena {
            // come la pagina alla fine della scena (Finale.tsx, `fineDellaScena`; Titoli.tsx): la scena si ferma, e
            // parte la canzone dei titoli. Il suo file si decodifica adesso: lo si aspetta, come all'inizio
            nei_titoli = true;
            tx.send(Comando::Finale(None)).map_err(|e| e.to_string())?;
            tx.send(Comando::Musica(Brano::Titoli)).map_err(|e| e.to_string())?;
            mondo.rendi(&mut buf[..1], 1.0 / SR as f64);
            pcm.push((buf[0].left.clamp(-1.0, 1.0) * 32767.0).round() as i16);
            pcm.push((buf[0].right.clamp(-1.0, 1.0) * 32767.0).round() as i16);
            i += 1;
            std::thread::sleep(std::time::Duration::from_millis(2500));
            continue;
        }
        let k = 128.min(n - i).min(if nei_titoli || titoli <= 0.0 { usize::MAX } else { scena - i });
        mondo.rendi(&mut buf[..k], 1.0 / SR as f64);
        for f in &buf[..k] {
            pcm.push((f.left.clamp(-1.0, 1.0) * 32767.0).round() as i16);
            pcm.push((f.right.clamp(-1.0, 1.0) * 32767.0).round() as i16);
        }
        i += k;
    }
    Ok(pcm)
}

/// Il valore efficace e il picco di un tratto, in dBFS.
fn livello(pcm: &[i16], da: f32, a: f32) -> (f64, f32) {
    let (i, j) = (((da * SR) as usize * 2).min(pcm.len()), ((a * SR) as usize * 2).min(pcm.len()));
    let x = &pcm[i..j.max(i)];
    let e: f64 = x.iter().map(|v| (*v as f64 / 32768.0).powi(2)).sum::<f64>() / x.len().max(1) as f64;
    let picco = x.iter().map(|v| v.unsigned_abs()).max().unwrap_or(0) as f32 / 32768.0;
    (10.0 * (e + 1e-20).log10(), 20.0 * (picco + 1e-9).log10())
}

fn main() -> Result<(), String> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let strati = args.iter().any(|a| a == "--strati");
    let titoli: f32 = args.iter().find_map(|a| a.strip_prefix("--titoli=")).and_then(|v| v.parse().ok()).unwrap_or(0.0);
    let posti: Vec<&String> = args.iter().filter(|a| !a.starts_with("--")).collect();
    let json = std::fs::read_to_string(posti.first().ok_or("serve il file dei momenti")?).map_err(|e| e.to_string())?;
    let uscita = PathBuf::from(posti.get(1).map(|s| s.as_str()).unwrap_or("rendering"));
    std::fs::create_dir_all(&uscita).map_err(|e| e.to_string())?;
    let dati: DatiFinale = serde_json::from_str(&json).map_err(|e| e.to_string())?;

    let tutto = rendi(&dati, Mix::default(), titoli)?;
    scrivi_wav(&uscita.join("finale.wav"), &tutto).map_err(|e| e.to_string())?;
    let soli = if strati {
        let voce = rendi(&dati, Mix { musica: 0.0, effetti: 0.0, ..Mix::default() }, titoli)?;
        let musica = rendi(&dati, Mix { parlato: 0.0, effetti: 0.0, ..Mix::default() }, titoli)?;
        let suoni = rendi(&dati, Mix { parlato: 0.0, musica: 0.0, ..Mix::default() }, titoli)?;
        scrivi_wav(&uscita.join("finale-voce.wav"), &voce).map_err(|e| e.to_string())?;
        scrivi_wav(&uscita.join("finale-musica.wav"), &musica).map_err(|e| e.to_string())?;
        scrivi_wav(&uscita.join("finale-suoni.wav"), &suoni).map_err(|e| e.to_string())?;
        Some([voce, musica, suoni])
    } else {
        None
    };

    // il livello di ogni tratto di dieci secondi (valore efficace e picco, dBFS); con gli strati, il loro
    println!("{:>13}   {:>8} {:>8}{}", "secondi", "efficace", "picco", if strati { "       voce   musica    suoni" } else { "" });
    let mut t = 0.0f32;
    let fine = dati.durata - dati.da + titoli.max(0.0);
    while t < fine {
        let a = (t + 10.0).min(fine);
        let (e, p) = livello(&tutto, t, a);
        let mut riga = format!("{:>6.1}–{:>6.1}   {e:>8.1} {p:>8.1}", t + dati.da, a + dati.da);
        if let Some(s) = &soli {
            for x in s {
                riga.push_str(&format!(" {:>8.1}", livello(x, t, a).0));
            }
        }
        println!("{riga}");
        t += 10.0;
    }
    let (e, p) = livello(&tutto, 0.0, fine);
    println!("{:>13}   {e:>8.1} {p:>8.1}", "tutta");
    Ok(())
}
