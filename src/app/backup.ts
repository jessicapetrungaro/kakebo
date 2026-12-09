import { CATEGORIE_INIZIALI, Categoria, Mese, PALETTE, Saldo, Spesa, coloreValido, convertiColore } from './models';
import type { Istantanea } from './personale';
import { Modalita, modalitaValida } from './utente';

// Backup su file (JSON): una copia in più dei dati dell'account, da esportare e reimportare.

export interface Backup extends Istantanea { nome?: string; partner?: string; modalita?: Modalita; esportato?: string; }

/** Crea il file di backup con tutti i dati, il nome, il nome di chi divide le spese e la modalità. */
export function creaBackup(dati: Istantanea, nome: string, partner = '', modalita: Modalita | null = null): File {
  const contenuto = {
    app: 'quadra', formato: 4, esportato: new Date().toISOString(), nome: nome || undefined, partner: partner || undefined,
    modalita: modalita ?? undefined,
    spese: dati.spese, mesi: dati.mesi, categorie: dati.categorie, saldi: dati.saldi,
  };
  const giorno = new Date().toLocaleDateString('sv-SE');
  return new File([JSON.stringify(contenuto, null, 2)], `quadra-backup-${giorno}.json`, { type: 'application/json' });
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

/**
 * Legge e controlla un file di backup (o i dati della versione dell'app che salvava sul telefono).
 * Accetta anche i backup vecchi (senza categorie): in quel caso usa le categorie iniziali.
 * Gli id numerici delle versioni precedenti non vengono tenuti: le voci ricevono un id nuovo quando si salvano.
 * Lancia un Error con un messaggio leggibile se il file non va bene.
 */
export function leggiBackup(testo: string): Backup {
  let d: any;
  try { d = JSON.parse(testo); } catch { throw new Error('Il file non è un backup valido (non è JSON).'); }
  if (!d || !Array.isArray(d.spese) || !Array.isArray(d.mesi)) {
    throw new Error('Il file non sembra un backup di Quadra.');
  }

  const spese: Spesa[] = d.spese.map((s: any, i: number) => {
    if (!isStr(s?.data) || !/^\d{4}-\d{2}-\d{2}$/.test(s.data) || !isNum(s.importo) || !isStr(s.categoria)) {
      throw new Error(`Spesa n. ${i + 1} non valida nel backup.`);
    }
    return { ...(isStr(s.id) && s.id ? { id: s.id } : {}), data: s.data, importo: s.importo, categoria: s.categoria,
             ...(isStr(s.nota) && s.nota ? { nota: s.nota } : {}), ...(isStr(s.appunti) && s.appunti ? { appunti: s.appunti } : {}),
             ...(isStr(s.rata?.gruppo) && isNum(s.rata.n) && isNum(s.rata.di) ? { rata: { gruppo: s.rata.gruppo, n: s.rata.n, di: s.rata.di } } : {}),
             ...(isNum(s.condivisa?.totale) && (s.condivisa.pagatoDa === 'io' || s.condivisa.pagatoDa === 'altro')
                 ? { condivisa: { totale: s.condivisa.totale, pagatoDa: s.condivisa.pagatoDa,
                                  ...(s.condivisa.divisione === 'tutta' ? { divisione: 'tutta' as const } : {}) } } : {}),
             // Spesa in comune già condivisa con l'altra persona: sta nella coppia, l'importazione la salta
             ...(isStr(s.cloud) && s.condivisa ? { cloud: s.cloud } : {}), ...(s.daAltro === true && s.condivisa ? { daAltro: true } : {}),
             // Ordine delle spese dello stesso giorno: le versioni precedenti usavano l'id numerico
             ...(isNum(s.creata) ? { creata: s.creata } : isNum(s.id) ? { creata: s.id } : {}) };
  });

  const mesi: Mese[] = d.mesi.map((m: any, i: number) => {
    if (!isStr(m?.chiave) || !/^\d{4}-\d{2}$/.test(m.chiave)) throw new Error(`Mese n. ${i + 1} non valido nel backup.`);
    return { chiave: m.chiave, entrate: isNum(m.entrate) ? m.entrate : 0,
             speseFisse: isNum(m.speseFisse) ? m.speseFisse : 0, risparmio: isNum(m.risparmio) ? m.risparmio : 0 };
  });

  const categorie: Categoria[] = Array.isArray(d.categorie)
    ? d.categorie.map((c: any, i: number) => {
        if (!isStr(c?.id) || !isStr(c.nome)) throw new Error(`Categoria n. ${i + 1} non valida nel backup.`);
        const colore = coloreValido(c.colore) ? convertiColore(c.colore) : PALETTE[i % PALETTE.length];
        return { id: c.id, nome: c.nome, colore, ordine: isNum(c.ordine) ? c.ordine : i,
                 scorciatoia: c.scorciatoia === true, ...(c.archiviata === true ? { archiviata: true } : {}) };
      })
    : CATEGORIE_INIZIALI.map(c => ({ ...c }));

  // I backup precedenti non hanno i rimborsi
  const saldi: Saldo[] = (Array.isArray(d.saldi) ? d.saldi : []).map((r: any, i: number) => {
    if (!isStr(r?.data) || !/^\d{4}-\d{2}-\d{2}$/.test(r.data) || !isNum(r.importo) || (r.da !== 'io' && r.da !== 'altro')) {
      throw new Error(`Rimborso n. ${i + 1} non valido nel backup.`);
    }
    return { ...(isStr(r.id) && r.id ? { id: r.id } : {}), data: r.data, importo: r.importo, da: r.da,
             ...(r.tipo === 'acquisto' ? { tipo: 'acquisto' as const } : {}), ...(isStr(r.nota) && r.nota ? { nota: r.nota } : {}),
             ...(isStr(r.appunti) && r.appunti ? { appunti: r.appunti } : {}),
             ...(isStr(r.rata?.gruppo) && isNum(r.rata.n) && isNum(r.rata.di) ? { rata: { gruppo: r.rata.gruppo, n: r.rata.n, di: r.rata.di } } : {}),
             ...(isStr(r.cloud) ? { cloud: r.cloud } : {}),
             ...(isNum(r.creata) ? { creata: r.creata } : isNum(r.id) ? { creata: r.id } : {}) };
  });

  // Spese con una categoria che il backup non contiene: la ricrea (archiviata) per non perderle
  const note = new Set(categorie.map(c => c.id));
  for (const id of new Set(spese.map(s => s.categoria))) {
    if (!note.has(id)) {
      categorie.push({ id, nome: id, colore: PALETTE[categorie.length % PALETTE.length], ordine: categorie.length, scorciatoia: false, archiviata: true });
      note.add(id);
    }
  }

  return { spese, mesi, categorie, saldi, nome: isStr(d.nome) ? d.nome : undefined, partner: isStr(d.partner) ? d.partner : undefined,
           // Facoltativa: i backup precedenti alla 2.2 non la hanno
           modalita: modalitaValida(d.modalita) ? d.modalita : undefined,
           esportato: isStr(d.esportato) && !isNaN(Date.parse(d.esportato)) ? d.esportato : undefined };
}
