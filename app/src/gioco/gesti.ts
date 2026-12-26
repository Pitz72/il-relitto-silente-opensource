// ============================================================================
//  Che cosa conta come un gesto di chi gioca (revisione 44, GIO-1, GIO-2, GIO-9
//  e PAG-13). Dopo un clic i pulsanti si sono già ridisposti: il secondo clic di
//  un doppio clic cadeva su quello che era appena comparso sotto il mouse, ed era
//  un'altra mossa. «Ovest» portava avanti e subito indietro; su una cosa il fiore
//  si apriva e si chiudeva; davanti all'Anziano saltava l'ultima voce; un posto
//  già pieno si sovrascriveva da solo. Chi ha l'abitudine del doppio clic, o una
//  mano che trema, fa una cosa sola. Lo stesso con un tasto tenuto premuto.
// ============================================================================

/** Dove due clic di fila sono due gesti: chi aspetta due turni, chi scorre con «continua ↓», chi prova i valori delle
 *  Opzioni, chi sceglie una parola in un campo di testo. */
const DUE_GESTI = "[data-comando='aspetta'], .lamina-continua, .dialogo-continua, .continua-opzioni, .opzioni .valori button, .opzioni .opzioni-schede button, input, textarea";

/** Il secondo clic di un doppio clic, che non deve fare niente. Il browser conta i clic vicini nel tempo e nello spazio;
 *  quelli della tastiera e delle prove hanno il conto a zero. */
export function clicDiTroppo(e: { detail: number; target: EventTarget | null }): boolean {
  return e.detail > 1 && !(e.target instanceof Element && e.target.closest(DUE_GESTI));
}

/** I tasti che non sono un gesto: chi li preme non sta saltando niente. */
const NON_SONO_GESTI: ReadonlySet<string> = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "Tab", "F11"]);

/** Un momento con un'animazione sua (la mappa stellare, la nave che si sveglia, l'Anziano che prende forma) non si salta
 *  nel suo primo secondo: è ancora il doppio clic, o il tasto, di chi l'ha fatto partire. Come i loghi, l'intro, i finali. */
export const GUARDIA_DEI_MOMENTI = 1000;

/** Che cosa fa un clic o un tasto a un momento che tiene il palco, cominciato da `da` millisecondi:
 *    · «lascia»  non è un gesto: passa oltre (lo schermo intero, Maiusc);
 *    · «ferma»   non salta niente, ma non deve nemmeno arrivare al gioco che sta sotto;
 *    · «salta»   il momento finisce qui (e il gesto non arriva al gioco che sta sotto). */
export function gestoSulMomento(e: { type: string; key?: string; repeat?: boolean }, da: number): "lascia" | "ferma" | "salta" {
  if (e.type === "keydown" && NON_SONO_GESTI.has(e.key ?? "")) return "lascia";
  return e.repeat || da < GUARDIA_DEI_MOMENTI ? "ferma" : "salta";
}

/** Un tasto tenuto premuto preme un pulsante una volta sola: con Invio tenuto mezzo secondo di troppo su «Nuova partita», la
 *  ripetizione rispondeva «Comincia» alla domanda appena aperta. Vero se quella pressione è una ripetizione da fermare. */
export function pressioneRipetuta(e: { key: string; repeat: boolean; target: EventTarget | null }): boolean {
  return e.repeat && (e.key === "Enter" || e.key === " ") && e.target instanceof Element && !!e.target.closest("button, [role='menuitem']");
}
