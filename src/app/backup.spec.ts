import { creaBackup, leggiBackup } from './backup';
import { Istantanea } from './personale';
import { modalitaValida } from './utente';

const dati: Istantanea = { spese: [{ data: '2026-12-03', importo: 4.5, categoria: 'Extra' }], saldi: [], mesi: [], categorie: [] };

describe('Backup e modalità', () => {
  it('la modalità va nel file e torna uguale', async () => {
    const file = creaBackup(dati, 'Jessica', 'Cristian', 'insieme');
    const b = leggiBackup(await file.text());
    expect(b.modalita).toBe('insieme');
    expect(b.nome).toBe('Jessica');
  });

  it('un backup senza modalità (precedente alla 2.2) resta valido', async () => {
    const file = creaBackup(dati, 'Jessica');
    const testo = await file.text();
    expect(JSON.parse(testo).modalita).toBeUndefined();
    const b = leggiBackup(testo);
    expect(b.modalita).toBeUndefined();
    expect(b.spese.length).toBe(1);
  });

  it('una modalità sconosciuta viene ignorata', () => {
    const b = leggiBackup(JSON.stringify({ spese: [], mesi: [], modalita: 'tutto' }));
    expect(b.modalita).toBeUndefined();
  });
});

describe('Modalità dalle preferenze dell\'account', () => {
  it('accetta solo i tre valori previsti', () => {
    expect(['completa', 'insieme', 'mese'].every(modalitaValida)).toBe(true);
    expect([undefined, null, '', 'tutto', 1].some(modalitaValida)).toBe(false);
  });
});
