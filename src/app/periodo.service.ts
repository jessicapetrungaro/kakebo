import { Injectable, computed, effect, linkedSignal, signal, untracked } from '@angular/core';
import { assicuraMese, sincronizzato } from './dati';

/**
 * Data corrente condivisa da tutta l'app. Si aggiorna ogni minuto e quando l'app
 * torna in primo piano, così una PWA rimasta aperta passa da sola al nuovo giorno/mese.
 */
@Injectable({ providedIn: 'root' })
export class PeriodoService {
  private adesso = signal(new Date());

  /** AAAA-MM-GG; i computed su stringhe notificano solo quando il valore cambia davvero. */
  oggi = computed(() => this.adesso().toLocaleDateString('sv-SE'));
  meseCorrente = computed(() => this.oggi().slice(0, 7));
  /**
   * Data finta (AAAA-MM-GG) per provare le feste dal pannello Prove, solo admin. Cambia soltanto decori, saluto e card
   * del tema delle feste, mai i dati (mese corrente, spese di oggi). Non è salvata: ricaricando torna la data vera.
   */
  dataFinta = signal<string | null>(null);
  /** Data per le feste: quella finta se c'è, altrimenti oggi. */
  oggiFeste = computed(() => this.dataFinta() ?? this.oggi());
  /** Saluto secondo l'ora: notte 0–5, mattina 5–13, pomeriggio 13–18, sera 18–24. */
  saluto = computed(() => salutoPerOra(this.adesso().getHours()));

  /** Mese mostrato nella pagina Mese; torna al mese corrente quando questo cambia. */
  meseSelezionato = linkedSignal(() => this.meseCorrente());
  /** Mese mostrato in Insieme (lo sceglie anche lo Storico di Solo Insieme); torna al mese corrente quando questo cambia. */
  meseInsieme = linkedSignal(() => this.meseCorrente());

  constructor() {
    const aggiorna = () => this.adesso.set(new Date());
    setInterval(aggiorna, 60_000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) aggiorna(); });
    window.addEventListener('focus', aggiorna);
    window.addEventListener('pageshow', aggiorna);

    // A ogni nuovo mese prepara le impostazioni copiandole dal mese precedente (dopo essersi allineati con il server)
    effect(() => {
      const k = this.meseCorrente();
      if (sincronizzato()) untracked(() => assicuraMese(k));
    });
  }
}

export function salutoPerOra(ora: number): string {
  if (ora < 5) return 'Buona notte';
  if (ora < 13) return 'Buongiorno';
  if (ora < 18) return 'Buon pomeriggio';
  return 'Buonasera';
}
