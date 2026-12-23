//! La voce dell’Anziano nel colloquio (documento 32, §3.10; documento 41, §5). Ogni battuta è una registrazione
//! intera, e non si taglia. Dove nel testo William racconta in mezzo («Una pausa.», «Nella voce non c’è
//! rimprovero.») la registrazione si ferma nel silenzio vero fra le due frasi (`Pezzo::tagli`), William dice la sua,
//! e la registrazione riprende da lì.
//!
//! - Chi nel testo viene prima parla prima: William («La figura non muove le labbra…»), la tuta che legge l’aria.
//! - Dove William non racconta (la voce spenta, una presa che manca, un tasto che lo ha zittito) la registrazione
//!   non si ferma: la battuta è quella di sempre.
//! - Un altro nodo prende il posto della battuta, detta o no.
//!
//! Esce asciutta, sul cursore del parlato: la mescola `Mondo::rendi`. I file si decodificano fuori dal thread audio,
//! come la musica (musica_file.rs).

use std::path::PathBuf;

use super::musica_file::{Biblioteca, Dopo, Lettore, Pezzo, Richiesta};
use super::racconto::PAUSA;

/// La sua voce sopra il livello del lettore (−27 dBFS di valore efficace), in dB. Era +4, come nell’ascolto approvato
/// (32, §3.7), quando nel colloquio parlava solo lui: con William accanto stava 7 LUFS sotto (−20 contro −13), come
/// prima di lui Yusuf, la voce di servizio e L.V., e l’autore li ha sempre sentiti bassi. Con +9 sta 2 LUFS sotto
/// William, come Yusuf (23 dicembre 2026). I picchi li piega un tetto, come quelli di William (`Mondo::rendi`).
const LIVELLO: f32 = 9.0;
/// Quanto aspetta la battuta dopo chi ha parlato prima di lui. Fra una frase e l’altra della stessa battuta il
/// silenzio della registrazione c’è già per metà, e basta la pausa di William (`PAUSA`): così, fra una voce e
/// l’altra, passano sempre da 1,1 a 1,6 secondi.
pub const PAUSA_PRIMA: f32 = 1.0;

pub struct VoceAnziano {
    lettore: Lettore,
    /// la battuta del nodo, finché non l’ha detta tutta
    battuta: Option<Pezzo>,
    /// quante delle sue frasi ha già detto (i tratti fra un taglio e l’altro)
    dette: u8,
    /// fino a quale frase arriva quello che sta dicendo
    fino: u8,
    /// i secondi che mancano perché la battuta possa cominciare, contati dal suo nodo
    ritardo: f32,
    /// i secondi di silenzio che deve ancora lasciare dopo un’altra voce
    pausa: f32,
    /// parlava al passo di prima
    parlava: bool,
}

impl VoceAnziano {
    pub fn nuova(sr: f32) -> Self {
        VoceAnziano { lettore: Lettore::nuovo(sr), battuta: None, dette: 0, fino: 0, ritardo: 0.0, pausa: 0.0, parlava: false }
    }

    pub fn con_cartella(&mut self, cartella: PathBuf) {
        self.lettore.biblioteca = Some(Biblioteca::nuova(cartella));
    }

    /// Per le prove: il suo lettore.
    #[cfg(test)]
    pub fn lettore(&mut self) -> &mut Lettore {
        &mut self.lettore
    }

    /// La battuta di un nodo, fra `dopo` secondi. Senza il suo file resta scritta, e nessuno la aspetta.
    pub fn dice(&mut self, voce: Option<Pezzo>, dopo: f32) {
        self.battuta = voce.filter(|p| self.lettore.disponibile(&[*p]));
        self.dette = 0;
        self.fino = 0;
        self.ritardo = dopo;
        self.pausa = 0.0;
        self.parlava = false;
        if let Some(p) = self.battuta {
            self.lettore.precarica(p);
        }
    }

    /// Tace in `s` secondi, e quello che non ha ancora detto non arriva più.
    pub fn tace(&mut self, s: f32) {
        self.battuta = None;
        self.parlava = false;
        self.lettore.tace(s);
    }

    /// Quello che non ha ancora cominciato non arriva più; la frase in corso finisce.
    pub fn annulla(&mut self) {
        self.battuta = None;
        self.parlava = false;
    }

    /// In questo istante parla (o la sua frase sta per partire).
    pub fn viva(&self) -> bool {
        self.lettore.vivo()
    }

    /// Parla, sfuma, o ha ancora qualcosa da dire.
    pub fn attiva(&self) -> bool {
        self.lettore.attivo() || self.battuta.is_some()
    }

    /// Quante frasi della battuta ha detto. Se non ha (più) una battuta, chi aspetta lui non aspetta più.
    pub fn dette(&self) -> u8 {
        if self.battuta.is_some() { self.dette } else { u8::MAX }
    }

    /// Lascia andare dalla memoria le battute decodificate che non servono a questi pezzi.
    pub fn tieni(&mut self, servono: &[Pezzo]) {
        self.lettore.tieni(servono);
    }

    pub fn sgombra(&mut self) {
        self.battuta = None;
        self.lettore.sgombra();
    }

    /// Fa andare il tempo, una volta per blocco. `altri`: parla, o sta per parlare, chi nel testo viene prima di lui.
    /// `william`: dopo quante frasi dell’Anziano entra la prossima presa di William che aspetta una voce: detta
    /// quella, l’Anziano gli lascia il posto.
    pub fn passo(&mut self, dt: f32, altri: bool, william: Option<u8>) {
        self.lettore.passo(dt);
        self.ritardo -= dt;
        let Some(p) = self.battuta else { return };
        if self.lettore.vivo() {
            return;
        }
        let tagli = p.tagli();
        let tutte = tagli.len() as u8 + 1;
        if self.parlava {
            self.parlava = false;
            self.dette = self.fino;
            if self.dette >= tutte {
                self.battuta = None;
                return;
            }
        }
        if altri || william.is_some_and(|n| n <= self.dette) {
            self.pausa = if self.dette == 0 { PAUSA_PRIMA } else { PAUSA };
            return;
        }
        self.pausa -= dt;
        if self.ritardo > 0.0 || self.pausa > 0.0 {
            return;
        }
        // fino alla frase dopo la quale racconta William; se non racconta, fino in fondo
        self.fino = william.map_or(tutte, |n| n.min(tutte));
        let da = if self.dette == 0 { 0.0 } else { tagli[self.dette as usize - 1] };
        let a = (self.fino < tutte).then(|| tagli[self.fino as usize - 1]);
        // i capi del file hanno già le loro dissolvenze; a un taglio c’è soltanto silenzio
        self.lettore.avvia(Richiesta { pezzo: p, da, a, entra: 0.02, dopo: Dopo::Niente, incrocio: 0.0, esce: if a.is_some() { 0.05 } else { 0.0 }, livello: LIVELLO });
        self.parlava = true;
    }

    /// Un campione, stereo, senza cursori (stanno nel mixer).
    #[inline]
    pub fn campione(&mut self) -> (f32, f32) {
        self.lettore.campione()
    }
}

#[cfg(test)]
mod prove {
    use super::*;
    use crate::mondo::musica_file::{Pcm, TAGLI_AN, VOCI_AN};

    const SR: f32 = 48000.0;

    /// Una voce con le sue battute finte: un tono lungo `secondi`.
    fn voce(battute: &[(Pezzo, f32)]) -> VoceAnziano {
        let mut b = Biblioteca::nuova_con(PathBuf::from("non-esiste"), std::iter::empty());
        for &(p, s) in battute {
            b.inserisci(p, Pcm::da_frame(SR, (0..(s * SR) as usize).map(|n| {
                let v = 0.3 * (n as f32 * 0.05).sin();
                (v, v)
            })));
        }
        let mut v = VoceAnziano::nuova(SR);
        v.lettore.biblioteca = Some(b);
        v
    }

    /// Fa andare `secondi`: i tratti in cui parla. A ogni passo `chi(t, dette)` dice (altri, william).
    fn ascolta(v: &mut VoceAnziano, secondi: f32, chi: impl Fn(f32, u8) -> (bool, Option<u8>)) -> Vec<(f32, f32)> {
        let (mut out, mut da) = (Vec::new(), None);
        for k in 0..(secondi / 0.01) as usize {
            let t = k as f32 * 0.01;
            let (altri, william) = chi(t, v.dette());
            v.passo(0.01, altri, william);
            for _ in 0..(SR * 0.01) as usize {
                v.campione();
            }
            match (v.viva(), da) {
                (true, None) => da = Some(t),
                (false, Some(a)) => {
                    out.push((a, t));
                    da = None;
                }
                _ => {}
            }
        }
        out
    }

    #[test]
    fn senza_william_la_battuta_e_quella_di_sempre_intera() {
        let mut v = voce(&[(Pezzo::AN3, 11.5)]);
        v.dice(Some(Pezzo::AN3), 0.4);
        let t = ascolta(&mut v, 15.0, |_, _| (false, None));
        assert_eq!(t.len(), 1, "{t:?}");
        assert!((t[0].0 - 0.4).abs() < 0.03 && (t[0].1 - t[0].0 - 11.5).abs() < 0.05, "{t:?}");
        assert_eq!(v.dette(), u8::MAX, "detta la battuta, nessuno lo aspetta più");
    }

    #[test]
    fn dove_william_racconta_la_registrazione_si_ferma_nel_silenzio_e_riprende_da_li() {
        // il congedo con l’ascolto: «…del fiato.» (Una pausa.) «Vivi.» (E poi, più piano:) «Grazie di essere rimasto.»
        let tagli = Pezzo::AN3.tagli();
        let mut v = voce(&[(Pezzo::AN3, 11.5)]);
        v.dice(Some(Pezzo::AN3), 0.4);
        // William racconta un secondo dopo ognuna delle prime due frasi: finché non ha finito, tocca a lui
        let fine = std::cell::Cell::new([0.0f32; 2]);
        let t = ascolta(&mut v, 20.0, |t, dette| {
            let mut f = fine.get();
            for k in 0..2 {
                if dette as usize == k + 1 && f[k] == 0.0 {
                    f[k] = t + 1.0;
                }
            }
            fine.set(f);
            let prossima = (0..2).find(|&k| f[k] == 0.0 || t < f[k]).map(|k| k as u8 + 1);
            (false, prossima)
        });
        assert_eq!(t.len(), 3, "tre frasi: {t:?}");
        let durate = [tagli[0], tagli[1] - tagli[0], 11.5 - tagli[1]];
        for k in 0..3 {
            assert!((t[k].1 - t[k].0 - durate[k]).abs() < 0.05, "la frase {k} dura {:.2} s, attesi {:.2}: {t:?}", t[k].1 - t[k].0, durate[k]);
        }
        let f = fine.get();
        assert!((t[1].0 - f[0] - PAUSA).abs() < 0.05 && (t[2].0 - f[1] - PAUSA).abs() < 0.05, "riprende dopo William e la sua pausa: {t:?} {f:?}");
    }

    #[test]
    fn chi_viene_prima_nel_testo_parla_prima_e_un_altro_nodo_prende_il_posto() {
        let mut v = voce(&[(Pezzo::AN1, 5.0), (Pezzo::An16, 3.0)]);
        // William racconta per due secondi, poi tace: la battuta aspetta lui, e la sua pausa
        v.dice(Some(Pezzo::AN1), 0.4);
        let t = ascolta(&mut v, 9.0, |t, _| (t < 2.0, None));
        assert!((t[0].0 - 2.0 - PAUSA_PRIMA).abs() < 0.05, "{t:?}");
        // un tasto zittisce William prima della sua frase: la registrazione va avanti senza fermarsi
        let mut w = voce(&[(Pezzo::An17, 3.7)]);
        w.dice(Some(Pezzo::An17), 0.4);
        let t = ascolta(&mut w, 6.0, |t, _| (false, if t < 1.0 { Some(1) } else { None }));
        assert!((t.last().unwrap().1 - t[0].0 - 3.7).abs() < 0.06, "zittito William, la battuta resta spezzata: {t:?}");
        // un altro nodo: quello che restava della battuta di prima non arriva più
        v.dice(Some(Pezzo::AN1), 0.4);
        ascolta(&mut v, 1.5, |_, _| (false, None));
        assert!(v.viva());
        v.tace(0.3);
        v.dice(Some(Pezzo::An16), 0.4);
        let t = ascolta(&mut v, 8.0, |_, _| (false, None));
        assert!(t.len() == 1 && (t[0].1 - t[0].0 - 3.0).abs() < 0.05, "{t:?}");
        // una battuta senza il suo file resta scritta, e William non la aspetta
        v.dice(Some(Pezzo::An21), 0.4);
        assert_eq!(v.dette(), u8::MAX);
        assert!(ascolta(&mut v, 2.0, |_, _| (false, None)).is_empty());
    }

    #[test]
    fn i_tagli_sono_in_ordine_e_di_battute_vere() {
        for (p, tagli) in TAGLI_AN {
            assert!(VOCI_AN.iter().any(|(q, _)| *q == p), "{p:?} non è una battuta dell’Anziano");
            assert!(!tagli.is_empty() && tagli.windows(2).all(|t| t[0] < t[1]) && tagli[0] > 0.5, "{p:?}: {tagli:?}");
            assert_eq!(p.tagli(), tagli);
        }
        assert!(Pezzo::AN1.tagli().is_empty());
    }
}
