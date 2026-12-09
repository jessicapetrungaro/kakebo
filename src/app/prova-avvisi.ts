import { datiComuni } from './dati';
import { coppia } from './coppia';
import { Novita, aggiungiNovita, apriRegistro, nuoveInsieme, registroDi } from './novita-insieme';
import { avvisiAttivi } from './avvisi-insieme';

// In locale (caricato da app.ts su localhost) e dal pannello Prove degli admin: prove degli avvisi di Insieme,
// senza scrivere niente su Firestore. Finge l'arrivo di voci dell'altra persona e passa da tutta la catena vera:
// registro delle novità, badge, evidenza in Insieme, snackbar o notifica.
//   quadraProva()             una spesa
//   quadraProva('rimborso')   un rimborso
//   quadraProva('rate')       un acquisto in 3 rate (una notifica sola)
//   quadraProva(3)            tre spese insieme
//   setTimeout(quadraProva, 5000)   poi passa a un'altra finestra: arriva la notifica del sistema

export type Prova = 'spesa' | 'rimborso' | 'rate' | number;
const PROVA = 'uid-prova';
let contatore = 0;

/** Percorsi di voci vere già in lista (così l'evidenza si vede in Insieme), altrimenti percorsi finti. */
function percorsi(coll: 'spese' | 'saldi', quanti: number): string[] {
  const liberi = datiComuni()[coll].map(x => x.path).filter(p => !nuoveInsieme().has(p)).reverse();
  return Array.from({ length: quanti }, (_, i) => liberi[i] ?? `coppie/prova/${coll}/prova-${++contatore}`);
}

/** Usata anche dal pannello Prove in Impostazioni (prove.component.ts). */
export function prova(cosa: Prova = 'spesa') {
  const id = coppia()?.id ?? 'prova';
  if (!registroDi(id)) apriRegistro(id);
  const data = new Date().toLocaleDateString('sv-SE');
  const spesa = (path: string, extra = {}): Novita => ({ path, coll: 'spese', d: {
    data, totale: 42.8, pagatoDa: PROVA, divisione: 'meta', categoriaNome: 'Spesa', nota: 'Esselunga', creataDa: PROVA, ...extra } });
  let voci: Novita[];
  if (cosa === 'rimborso') {
    voci = percorsi('saldi', 1).map(path => ({ path, coll: 'saldi', d: { data, importo: 20, da: PROVA, tipo: 'rimborso', creataDa: PROVA } }));
  } else if (cosa === 'rate') {
    const gruppo = 'prova-' + Date.now();
    voci = percorsi('spese', 3).map((p, i) => spesa(p, { totale: 100, nota: 'Divano', rata: { gruppo, n: i + 1, di: 3 } }));
  } else {
    voci = percorsi('spese', typeof cosa === 'number' ? cosa : 1).map(p => spesa(p));
  }
  if (!avvisiAttivi()) console.warn('Avvisi spenti: con l\'app in background non arriva la notifica (attivali in Impostazioni).');
  aggiungiNovita(voci);
  return `${voci.length} ${voci.length === 1 ? 'voce' : 'voci'} di prova`;
}

export function preparaProve() {
  (window as unknown as { quadraProva: typeof prova }).quadraProva = prova;
  console.info('Prove degli avvisi di Insieme: quadraProva(), quadraProva(\'rimborso\'), quadraProva(\'rate\'), quadraProva(3)');
}
