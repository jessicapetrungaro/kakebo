import { Saldo, Spesa } from './models';
import { mesiInsieme, totaliInsieme } from './storico-insieme';

const comune = (data: string, totale: number, pagatoDa: 'io' | 'altro', categoria = 'Spesa'): Spesa =>
  ({ data, importo: totale / 2, categoria, condivisa: { totale, pagatoDa } });

describe('Storico delle spese in comune', () => {
  const spese: Spesa[] = [
    comune('2026-10-03', 40, 'io'),
    comune('2026-10-20', 20, 'altro', 'Casa'),
    comune('2026-11-05', 100, 'io', 'Casa'),
    { data: '2026-11-06', importo: 30, categoria: 'Spesa' }, // personale: non conta
    comune('2027-01-05', 80, 'io'), // futura (rata): non conta ancora
  ];
  const saldi: Saldo[] = [
    { data: '2026-10-25', importo: 10, da: 'altro' }, // rimborso
    { data: '2026-11-10', importo: 15, da: 'altro', tipo: 'acquisto' },
  ];
  const mesi = mesiInsieme(spese, saldi, '2026-12-09');

  it('un mese per ogni mese con voci in comune, dal più recente, senza i mesi futuri', () => {
    expect(mesi.map(m => m.chiave)).toEqual(['2026-11', '2026-10']);
  });

  it('totale, chi ha pagato e la propria parte', () => {
    const ott = mesi[1];
    expect(ott).toMatchObject({ totale: 60, pagatoIo: 40, pagatoAltro: 20, tuaParte: 30, voci: 3 });
    const nov = mesi[0];
    expect(nov).toMatchObject({ totale: 100, pagatoIo: 100, pagatoAltro: 0, tuaParte: 50 });
  });

  it('gli acquisti fatti tutti per uno dei due non sono spese insieme: a parte, contano solo nel saldo', () => {
    expect(mesi[0]).toMatchObject({ acquistiIo: 0, acquistiAltro: 15 });
    expect(mesi[1]).toMatchObject({ acquistiIo: 0, acquistiAltro: 0 });
    const mio: Saldo = { data: '2026-11-12', importo: 8, da: 'io', tipo: 'acquisto' };
    const [nov] = mesiInsieme(spese, [...saldi, mio], '2026-12-09');
    expect(nov).toMatchObject({ acquistiIo: 8, acquistiAltro: 15 });
  });

  it('le spese pagate dall\'altro "tutta per me" stanno con gli acquisti, non in speso insieme', () => {
    const tutta: Spesa = { data: '2026-12-02', importo: 25, categoria: 'Spesa', condivisa: { totale: 25, pagatoDa: 'altro', divisione: 'tutta' } };
    const [dic] = mesiInsieme([tutta], [], '2026-12-09');
    expect(dic).toMatchObject({ totale: 0, pagatoAltro: 0, tuaParte: 0, acquistiIo: 0, acquistiAltro: 25, saldoFine: -25, categorie: [] });
  });

  it('saldo a fine mese su tutte le voci fino a quel mese', () => {
    // Ottobre: +20 (mi deve metà di 40) −10 (devo metà di 20) −10 (mi ha reso 10) = 0
    expect(mesi[1].saldoFine).toBe(0);
    // Novembre: +50 −15 (acquisto fatto da lui per me)
    expect(mesi[0].saldoFine).toBe(35);
  });

  it('categorie per scontrino intero, dalla più alta', () => {
    expect(mesi[1].categorie).toEqual([{ id: 'Spesa', tot: 40 }, { id: 'Casa', tot: 20 }]);
  });

  it('totali di tutti i mesi e media al mese', () => {
    const t = totaliInsieme(mesi);
    expect(t).toMatchObject({ totale: 160, pagatoIo: 140, pagatoAltro: 20, media: 80 });
    expect(t.categorie).toEqual([{ id: 'Casa', tot: 120 }, { id: 'Spesa', tot: 40 }]);
  });

  it('nessuna voce: nessun mese e totali a zero', () => {
    expect(mesiInsieme([], [], '2026-12-09')).toEqual([]);
    expect(totaliInsieme([]).media).toBe(0);
  });
});
