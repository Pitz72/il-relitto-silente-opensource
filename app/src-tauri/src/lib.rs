// =============================================================================
//  Il Relitto Silente — il processo Tauri.
//  La finestra, il motore audio, i salvataggi su disco (fase 3), i comandi che
//  la pagina di prova usa per misurare e per scrivere il rapporto.
// =============================================================================

mod audio;
pub mod mondo;
mod salvataggi;

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use audio::{InfoAudio, MisureAudio, MotoreAudio, StatoAudio};
use mondo::{Comando, Istantanea};

fn con_audio<T>(stato: &State<StatoAudio>, f: impl FnOnce(&mut MotoreAudio) -> Result<T, String>) -> Result<T, String> {
    let mut guardia = stato.motore.lock().map_err(|_| "audio bloccato".to_string())?;
    let motore = guardia.as_mut().ok_or("audio non avviato")?;
    f(motore)
}

#[derive(Serialize)]
struct AvvioAudio {
    info: InfoAudio,
    campione_ms: f64,
}

// I comandi che aprono il dispositivo audio o toccano il disco non girano nel thread principale
// (revisione 25, L12): `audio_avvia`, `audio_mondo_avvia`, `scrivi_rapporto`, e i salvataggi
// (salvataggi.rs). Gli altri restano sincroni apposta: sono brevi (un messaggio nel canale del
// mondo), e così arrivano nell'ordine in cui la pagina li manda; il gioco aspetta la fine di
// `audio_mondo_avvia` prima di mandarne (gioco/suono.ts).
#[tauri::command(async)]
fn audio_avvia(app: AppHandle, stato: State<'_, StatoAudio>) -> Result<AvvioAudio, String> {
    let mut guardia = stato.motore.lock().map_err(|_| "audio bloccato".to_string())?;
    if guardia.is_none() {
        *guardia = Some(MotoreAudio::nuovo()?);
    }
    let motore = guardia.as_mut().unwrap();
    let percorso = app
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?
        .join("risorse")
        .join("audio")
        .join("prova-ventilazione.ogg");
    let campione_ms = motore.carica_campione(&percorso)?;
    Ok(AvvioAudio { info: motore.info(), campione_ms })
}

#[tauri::command]
fn audio_re(acceso: bool, stato: State<StatoAudio>) -> Result<(), String> {
    con_audio(&stato, |m| m.re(acceso))
}

#[tauri::command]
fn audio_campione(acceso: bool, volume_db: f32, stato: State<StatoAudio>) -> Result<(), String> {
    con_audio(&stato, |m| m.campione(acceso, volume_db))
}

#[tauri::command]
fn audio_segnale(stato: State<StatoAudio>) -> Result<(), String> {
    con_audio(&stato, |m| m.segnale())
}

#[tauri::command]
fn audio_misure(stato: State<StatoAudio>) -> Result<MisureAudio, String> {
    con_audio(&stato, |m| Ok(m.misure()))
}

#[tauri::command]
fn audio_azzera(stato: State<StatoAudio>) -> Result<(), String> {
    con_audio(&stato, |m| {
        m.azzera();
        Ok(())
    })
}

#[derive(Serialize)]
struct AvvioMondo {
    /// quanto ci ha messo il mondo sonoro a partire (nessun campione da caricare:
    /// è tutto sintetizzato)
    avvio_ms: f64,
}

/// Dove stanno i file della musica (documento 22): nella variabile `RELITTO_MUSICA` se c'è, nella
/// cartella `musica/` delle risorse dell'installazione (anche `target/release/musica`, dove la
/// build le copia), o, solo nello sviluppo, nell'albero di lavoro (`audio/musica-ia/`). Se non c'è
/// niente, suona la musica sintetizzata.
fn cartella_musica(app: &AppHandle) -> Option<std::path::PathBuf> {
    let da_ambiente = std::env::var_os("RELITTO_MUSICA").map(std::path::PathBuf::from);
    let installata = app.path().resource_dir().ok().map(|d| d.join("musica"));
    // nell'eseguibile da distribuire il percorso della cartella di lavoro non entra nemmeno
    // (revisione 25, L7): chi lo installa non ha quella cartella, e il gioco non deve cercarla
    #[cfg(debug_assertions)]
    let di_lavoro = Some(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../audio/musica-ia"));
    #[cfg(not(debug_assertions))]
    let di_lavoro: Option<std::path::PathBuf> = None;
    [da_ambiente, installata, di_lavoro].into_iter().flatten().find(|d| d.is_dir())
}

/// Il prototipo dei tre ambienti (bibbia sonora, §8): avvia il mondo sonoro (e il
/// motore audio, se serve). Niente da caricare: ogni suono nasce dal codice.
#[tauri::command(async)]
fn audio_mondo_avvia(app: AppHandle, stato: State<'_, StatoAudio>) -> Result<AvvioMondo, String> {
    let t0 = std::time::Instant::now();
    let musica = cartella_musica(&app);
    stato.voluto.store(true, Ordering::Relaxed);
    let mut guardia = stato.motore.lock().map_err(|_| "audio bloccato".to_string())?;
    if guardia.is_none() {
        *guardia = Some(MotoreAudio::nuovo()?);
    }
    guardia.as_mut().unwrap().mondo_avvia(musica)?;
    Ok(AvvioMondo { avvio_ms: t0.elapsed().as_secs_f64() * 1000.0 })
}

#[tauri::command]
fn audio_mondo(comando: Comando, stato: State<StatoAudio>) -> Result<(), String> {
    // anche se il motore non c'è, o è muto: il guardiano lo rifà, e riparte da qui
    if let Ok(mut r) = stato.ricordo.lock() {
        r.segna(&comando);
    }
    con_audio(&stato, |m| m.mondo_comando(comando))
}

#[tauri::command]
fn audio_mondo_stato(stato: State<StatoAudio>) -> Result<Option<Istantanea>, String> {
    con_audio(&stato, |m| Ok(m.mondo_stato()))
}

/// Queste frasi della scena di un finale hanno tutte il loro file della voce? (documento 43). La pagina lo chiede
/// prima di cominciare, per ogni finale, con le frasi di William: fra le sue c'è anche la riga del registro, che
/// dal 7 dicembre 2026 non è più del computer di bordo. Se una frase manca la scena si fa senza la sua voce, con le
/// frasi scritte e i tempi della lettura. Finché non arrivano le prese di Leonardo Tomassetti i suoi file sono la
/// sintesi provvisoria, che sta solo nell'albero di lavoro. Le sigle si cercano nella tabella del motore: un nome
/// che non c'è non diventa un percorso.
#[tauri::command(async)]
fn finale_voci(app: AppHandle, sigle: Vec<String>) -> bool {
    let Some(cartella) = cartella_musica(&app) else { return false };
    !sigle.is_empty()
        && sigle.iter().all(|s| {
            mondo::musica_file::Pezzo::del_finale(s).is_some_and(|p| {
                let (sotto, nome) = p.file();
                cartella.join(nome).is_file() || cartella.join(sotto).join(nome).is_file()
            })
        })
}

/// Millisecondi dall'avvio del processo: la pagina li legge appena è pronta.
#[tauri::command]
fn tempo_avvio() -> f64 {
    audio::adesso_ns() as f64 / 1e6
}

#[derive(Serialize)]
struct InfoSistema {
    sistema: String,
    architettura: String,
    versione_app: String,
    webview: String,
    grafica_compatibile: bool,
    prova: Option<String>,
}

#[tauri::command]
fn info_sistema(app: AppHandle) -> InfoSistema {
    InfoSistema {
        sistema: std::env::consts::OS.to_string(),
        architettura: std::env::consts::ARCH.to_string(),
        versione_app: app.package_info().version.to_string(),
        webview: tauri::webview_version().unwrap_or_else(|e| format!("sconosciuta ({e})")),
        grafica_compatibile: std::env::var("WEBKIT_DISABLE_DMABUF_RENDERER").is_ok(),
        prova: std::env::var("RELITTO_PROVA").ok(),
    }
}

/// Il nome di un rapporto (revisione 25, L11): `prova-` e poi solo lettere, cifre, punti e
/// trattini. Niente separatori né `..`, e niente `:` (su Windows `C:nome` e i flussi alternativi
/// `nome:flusso`); il prefisso esclude anche i nomi riservati di Windows (CON, NUL, COM1…).
/// Solo `.json` (revisione 37, L24): il comando resta nell'eseguibile di rilascio, e la pagina non deve
/// poter scrivere un file di un altro tipo.
fn nome_di_rapporto_valido(nome: &str) -> bool {
    nome.len() <= 120
        && nome.strip_prefix("prova-").and_then(|resto| resto.strip_suffix(".json")).is_some_and(|resto| !resto.is_empty())
        && nome.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        && !nome.contains("..")
}

/// Quanto può pesare un rapporto (revisione 37, L24): i rapporti veri sono poche decine di kilobyte (i sei
/// finali, le misure della fase 1, il suono); oltre un megabyte non è un rapporto.
const MASSIMO_RAPPORTO: usize = 1024 * 1024;

/// Un rapporto che si può scrivere: il nome di un rapporto, e non più di un megabyte.
fn rapporto_valido(nome: &str, contenuto: &str) -> Result<(), &'static str> {
    if !nome_di_rapporto_valido(nome) {
        return Err("nome non valido");
    }
    if contenuto.len() > MASSIMO_RAPPORTO {
        return Err("rapporto troppo grande");
    }
    Ok(())
}

/// Scrive il rapporto della prova: nella cartella di RELITTO_RAPPORTI se c'è,
/// altrimenti nella cartella dei dati dell'app.
#[tauri::command(async)]
fn scrivi_rapporto(app: AppHandle, nome: String, contenuto: String) -> Result<String, String> {
    rapporto_valido(&nome, &contenuto)?;
    let cartella = match std::env::var("RELITTO_RAPPORTI") {
        Ok(c) => std::path::PathBuf::from(c),
        Err(_) => app.path().app_data_dir().map_err(|e| e.to_string())?.join("rapporti"),
    };
    std::fs::create_dir_all(&cartella).map_err(|e| e.to_string())?;
    let percorso = cartella.join(nome);
    std::fs::write(&percorso, contenuto).map_err(|e| e.to_string())?;
    Ok(percorso.to_string_lossy().into_owned())
}

/// Lo schermo intero all'avvio (revisione 25, L8). La finestra nasce come la vuole l'opzione
/// «Schermo intero»: la pagina la ricorda anche qui, in `finestra.json` nella cartella della
/// configurazione, perché con «no, in una finestra» l'app non parta a schermo intero per uscirne
/// subito dopo (un lampo a ogni avvio). Senza il file, a schermo intero: «è un videogioco e deve
/// partire a tutto schermo» (l'autore, 15 ottobre 2026).
#[derive(Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct Finestra {
    schermo_intero: bool,
}

/// Quanto è alta la barra del titolo, in punti (Windows 11: 31; un punto in più per gli arrotondamenti).
const BARRA_DEL_TITOLO: f64 = 32.0;

/// Il minimo della finestra, in punti, su uno schermo con questo spazio libero (senza la barra delle applicazioni). Quello della
/// configurazione, 1093 × 614, è la misura più piccola a cui lo schermo del gioco sta intero; dove non c'entra (un portatile con
/// Windows ingrandito al 175 %) scende quanto serve: con un minimo più grande dello schermo la fila in basso dei pulsanti finiva
/// sotto la barra, e con il solo mouse non si giocava (revisione 44, PAG-7 e DAT-5).
fn minimo_della_finestra(voluto: (f64, f64), spazio: (f64, f64)) -> (f64, f64) {
    (voluto.0.min(spazio.0), voluto.1.min(spazio.1 - BARRA_DEL_TITOLO))
}

fn file_della_finestra(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("finestra.json"))
}

fn finestra_ricordata(app: &AppHandle) -> Option<Finestra> {
    let testo = std::fs::read_to_string(file_della_finestra(app)?).ok()?;
    serde_json::from_str(&testo).ok()
}

#[tauri::command(async)]
fn finestra_ricorda(app: AppHandle, schermo_intero: bool) -> Result<(), String> {
    if finestra_ricordata(&app).is_some_and(|f| f.schermo_intero == schermo_intero) {
        return Ok(());
    }
    let file = file_della_finestra(&app).ok_or("nessuna cartella per la configurazione")?;
    if let Some(cartella) = file.parent() {
        std::fs::create_dir_all(cartella).map_err(|e| e.to_string())?;
    }
    let testo = serde_json::to_string(&Finestra { schermo_intero }).map_err(|e| e.to_string())?;
    std::fs::write(&file, testo).map_err(|e| e.to_string())
}

#[tauri::command]
fn esci(app: AppHandle, codice: i32) {
    app.exit(codice);
}

/// Quante volte la pagina ha risposto a una richiesta di chiusura.
static CHIUSURE_SENTITE: AtomicU64 = AtomicU64::new(0);
/// Quanto si aspetta la risposta della pagina prima di chiudere senza di lei.
const ATTESA_DELLA_PAGINA: Duration = Duration::from_secs(3);

/// La pagina ha sentito la richiesta di chiudere: salva, se serve chiede, e chiude lei.
#[tauri::command]
fn chiusura_sentita() {
    CHIUSURE_SENTITE.fetch_add(1, Ordering::SeqCst);
}

/// La X e Alt+F4 li decide la pagina, perché prima di chiudere salva. Se la pagina è bloccata (un conto senza fine) o è
/// caduta (poca memoria, la scheda video) non rispondeva nessuno, e a schermo intero restava la Gestione attività (revisione
/// 44, DAT-7). Se in tre secondi non risponde, chiude il processo, che ha tenuto l'ultimo turno e lo scrive uscendo.
fn chiudi_se_la_pagina_non_risponde(app: AppHandle) {
    let prima = CHIUSURE_SENTITE.load(Ordering::SeqCst);
    std::thread::spawn(move || {
        std::thread::sleep(ATTESA_DELLA_PAGINA);
        if CHIUSURE_SENTITE.load(Ordering::SeqCst) == prima {
            app.exit(0);
        }
    });
}

/// Il sito del progetto, dal menu della demo (documento 42): l'indirizzo è fisso, la pagina non ne può chiedere altri.
const SITO: &str = "https://thesantamaria.it";

/// Apre il sito nel browser di chi gioca.
#[tauri::command]
fn apri_sito() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    let r = {
        use std::os::windows::process::CommandExt;
        // senza finestra della console
        std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", SITO]).creation_flags(0x0800_0000).spawn()
    };
    #[cfg(target_os = "macos")]
    let r = std::process::Command::new("open").arg(SITO).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let r = std::process::Command::new("xdg-open").arg(SITO).spawn();
    r.map(|_| ()).map_err(|e| format!("il sito non si apre: {e}"))
}

/// Su Linux, con i driver NVIDIA proprietari, il renderer DMABUF di WebKitGTK
/// può lasciare la finestra bianca: lo si spegne prima che la WebView parta.
/// RELITTO_GRAFICA=compatibile lo spegne sempre, =normale mai.
fn prepara_grafica() {
    #[cfg(target_os = "linux")]
    {
        let scelta = std::env::var("RELITTO_GRAFICA").unwrap_or_default();
        let nvidia = std::path::Path::new("/proc/driver/nvidia/version").exists();
        if std::env::var("WEBKIT_DISABLE_DMABUF_RENDERER").is_err()
            && (scelta == "compatibile" || (nvidia && scelta != "normale"))
        {
            // SAFETY: nessun altro thread è ancora partito.
            unsafe { std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1") };
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    audio::adesso_ns(); // fissa l'epoca
    prepara_grafica();
    let app = tauri::Builder::default();
    // Il gioco si apre una volta sola (revisione 44, DAT-2): il secondo doppio clic sull'icona porta davanti la finestra che
    // c'è già. Con due copie aperte suonavano due musiche, e quella chiusa per ultima scriveva sopra la partita dell'altra.
    // Le prove aprono la loro anche con il gioco di chi gioca aperto. Su Linux no (la libreria passa da D-Bus, che può non
    // esserci): lì la partita più avanti la salva il posto «prima» (salvataggi.rs)
    #[cfg(windows)]
    let app = if ["RELITTO_PROVA", "RELITTO_SALVATAGGI"].iter().any(|v| std::env::var_os(v).is_some_and(|x| !x.is_empty())) {
        app
    } else {
        app.plugin(tauri_plugin_single_instance::init(|app, _argomenti, _cartella| {
            if let Some(finestra) = app.get_webview_window("main") {
                let _ = finestra.unminimize();
                let _ = finestra.show();
                let _ = finestra.set_focus();
            }
        }))
    };
    app
        // l'aggiornamento automatico: controlla le release su GitHub, firmate (documento 06, fase 9)
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(StatoAudio::default())
        .setup(|app| {
            // la finestra principale ha "create": false in tauri.conf.json: nasce qui, già nella
            // forma che l'opzione vuole (L8), e nascosta finché non l'ha presa: prima, a schermo
            // intero, si vedeva per 60 ms la finestra normale
            let schermo_intero = finestra_ricordata(app.handle()).map_or(true, |f| f.schermo_intero);
            let conf = app
                .config()
                .app
                .windows
                .iter()
                .find(|w| w.label == "main")
                .cloned()
                .ok_or("manca la finestra «main» in tauri.conf.json")?;
            let mut finestra = tauri::WebviewWindowBuilder::from_config(app.handle(), &conf)?.visible(false).fullscreen(schermo_intero);
            // la misura della finestra la tiene dentro lo schermo «preventOverflow», nella configurazione; il minimo, qui
            if let (Some(schermo), Some(l), Some(a)) = (app.primary_monitor()?, conf.min_width, conf.min_height) {
                let spazio = schermo.work_area().size.to_logical::<f64>(schermo.scale_factor());
                let (l, a) = minimo_della_finestra((l, a), (spazio.width, spazio.height));
                finestra = finestra.min_inner_size(l, a);
            }
            let finestra = finestra.build()?;
            finestra.show()?;
            // il guardiano dell'uscita audio (audio.rs): se le cuffie spariscono e tornano, il suono torna con loro
            let app = app.handle().clone();
            std::thread::Builder::new().name("guardiano-audio".into()).spawn(move || {
                loop {
                    std::thread::sleep(Duration::from_secs(2));
                    app.state::<StatoAudio>().sorveglia(|| cartella_musica(&app));
                }
            })?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            audio_avvia,
            audio_re,
            audio_campione,
            audio_segnale,
            audio_misure,
            audio_azzera,
            audio_mondo_avvia,
            audio_mondo,
            audio_mondo_stato,
            finale_voci,
            chiusura_sentita,
            tempo_avvio,
            info_sistema,
            scrivi_rapporto,
            finestra_ricorda,
            esci,
            apri_sito,
            salvataggi::salvataggi_elenco,
            salvataggi::salvataggio_scrivi,
            salvataggi::salvataggio_leggi,
            salvataggi::salvataggio_tieni,
            salvataggi::salvataggi_cartella,
            salvataggi::registro_finali_leggi,
            salvataggi::registro_finali_scrivi
        ])
        .on_window_event(|finestra, evento| {
            if let tauri::WindowEvent::CloseRequested { .. } = evento {
                chiudi_se_la_pagina_non_risponde(finestra.app_handle().clone());
            }
        })
        .build(tauri::generate_context!())
        .expect("errore all'avvio dell'applicazione")
        .run(|app, evento| {
            // il gioco finisce, comunque finisca: anche con Windows che si spegne, che alla pagina non lo dice nessuno
            if let tauri::RunEvent::Exit = evento {
                salvataggi::scrivi_quello_tenuto(app);
            }
        });
}

#[cfg(test)]
mod prove {
    use super::{minimo_della_finestra, nome_di_rapporto_valido, rapporto_valido, MASSIMO_RAPPORTO};

    #[test]
    fn la_finestra_sta_nello_schermo() {
        let voluto = (1093.0, 614.0);
        // schermo per schermo: i punti liberi sopra la barra delle applicazioni (48), e se il minimo ci sta con il titolo
        for (nome, larga, alta) in [("1920 x 1080", 1920.0, 1032.0), ("1920 x 1080 al 125 %", 1536.0, 816.0), ("1920 x 1080 al 150 %", 1280.0, 672.0), ("1366 x 768", 1366.0, 720.0)] {
            assert_eq!(minimo_della_finestra(voluto, (larga, alta)), voluto, "{nome}");
        }
        for (nome, larga, alta) in [("1920 x 1080 al 175 %", 1097.0, 569.0), ("1366 x 768 al 125 %", 1093.0, 566.0)] {
            let (l, a) = minimo_della_finestra(voluto, (larga, alta));
            assert!(l <= larga && a + 31.0 <= alta, "{nome}: {l} x {a}");
        }
        // la configurazione vera, e quella della demo
        for testo in [include_str!("../tauri.conf.json"), include_str!("../tauri.demo.conf.json")] {
            let v: serde_json::Value = serde_json::from_str(testo).unwrap();
            let w = &v["app"]["windows"][0];
            assert_eq!((w["minWidth"].as_f64(), w["minHeight"].as_f64(), w["preventOverflow"].as_bool()), (Some(1093.0), Some(614.0), Some(true)));
        }
    }

    #[test]
    fn i_nomi_dei_rapporti() {
        for buono in ["prova-finali-1792396659888.json", "prova-fase1-audio-windows-1.json", "prova-salvataggi-1.json"] {
            assert!(nome_di_rapporto_valido(buono), "{buono}");
        }
        for cattivo in [
            "",
            "prova-",
            "rapporto.json",
            "prova-../../x.json",
            "prova-a/b.json",
            "prova-a\\b.json",
            "prova-x.json:flusso",
            "C:prova-x.json",
            "prova-è.json",
            "prova- spazio.json",
            // revisione 37, L24: solo .json
            "prova-x.exe",
            "prova-x.txt",
            "prova-x",
            "prova-x.json.bat",
            "prova-.json",
            "CON.json",
            "NUL",
        ] {
            assert!(!nome_di_rapporto_valido(cattivo), "{cattivo}");
        }
    }

    #[test]
    fn un_rapporto_non_pesa_piu_di_un_megabyte() {
        // revisione 37, L24: la pagina poteva scrivere file di qualunque misura nella cartella dei dati
        assert_eq!(rapporto_valido("prova-finali-1.json", "{}"), Ok(()));
        assert_eq!(rapporto_valido("prova-finali-1.json", &"x".repeat(MASSIMO_RAPPORTO)), Ok(()));
        assert_eq!(rapporto_valido("prova-finali-1.json", &"x".repeat(MASSIMO_RAPPORTO + 1)), Err("rapporto troppo grande"));
        assert_eq!(rapporto_valido("rapporto.json", "{}"), Err("nome non valido"));
    }
}
