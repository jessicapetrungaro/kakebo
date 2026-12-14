import type { Modalita } from './utente';

// Guida animata mostrata dopo la scelta della modalità (vedi intro.component.ts). Funzioni pure: le usano l'intro e i test.

/** Le scenette animate (vedi scena-intro.component.ts). */
export type Scena = 'mese' | 'giorno' | 'aggiungi' | 'comune' | 'saldo' | 'salda' | 'invito' | 'storico';

export interface PassoIntro { scena: Scena; titolo: string; testo: string; }

const PASSI: Record<Scena, PassoIntro> = {
  mese: { scena: 'mese', titolo: 'Prepara il mese',
    testo: 'In Mese segna le entrate, le spese fisse e quanto vuoi mettere da parte: quello che resta è il tuo budget.' },
  giorno: { scena: 'giorno', titolo: 'Quanto puoi spendere oggi',
    testo: 'La Home divide il budget per i giorni che restano: ogni mattina sai quanto puoi spendere.' },
  aggiungi: { scena: 'aggiungi', titolo: 'Segna ogni spesa',
    testo: 'Tocca «Aggiungi spesa», scrivi quanto e scegli la categoria. Pochi secondi, anche per le spese a rate.' },
  comune: { scena: 'comune', titolo: 'Personale o in comune',
    testo: 'Quando aggiungi una spesa puoi segnarla in comune: dici chi ha pagato e nel tuo mese entra solo la tua parte.' },
  saldo: { scena: 'saldo', titolo: 'Sai sempre chi deve cosa',
    testo: 'Ogni spesa in comune sposta il saldo: in cima a Insieme vedi chi deve a chi, senza fare conti.' },
  salda: { scena: 'salda', titolo: 'Salda quando vuoi',
    testo: 'Con «Salda» segni un rimborso, anche solo di una parte. Il saldo torna in pari.' },
  invito: { scena: 'invito', titolo: 'Invita l’altra persona',
    testo: 'Manda il link da Insieme: vedrete le stesse spese, ognuno dal suo telefono.' },
  storico: { scena: 'storico', titolo: 'Guarda com’è andata',
    testo: 'Nello Storico ritrovi i mesi passati: quanto ti è rimasto e, toccandone uno, se hai raggiunto il risparmio.' },
};

const PER_MODALITA: Record<Modalita, Scena[]> = {
  insieme: ['comune', 'saldo', 'salda', 'invito'],
  mese: ['mese', 'giorno', 'aggiungi', 'storico'],
  completa: ['mese', 'giorno', 'comune', 'saldo', 'invito'],
};

/**
 * Modalità ricavata dalle due domande iniziali (vedi modalita.component.ts): chi non divide spese con nessuno usa solo
 * il Mese (la seconda domanda non si fa); chi le divide sceglie se tenere anche il budget.
 */
export function modalitaDalleRisposte(divide: boolean, budget: boolean): Modalita {
  return !divide ? 'mese' : budget ? 'completa' : 'insieme';
}

/** I passi della guida per la modalità scelta, nell'ordine. */
export function passiIntro(m: Modalita): PassoIntro[] {
  const passi = PER_MODALITA[m].map(s => PASSI[s]);
  // In Solo Insieme la spesa è sempre in comune: niente «personale o», e la propria parte resta nel mese senza dirlo
  if (m === 'insieme') passi[0] = { ...passi[0], titolo: 'Segna le spese in comune',
    testo: 'Tocca «Aggiungi spesa», scrivi quanto e chi ha pagato: a metà, oppure tutta per uno dei due.' };
  return passi;
}
