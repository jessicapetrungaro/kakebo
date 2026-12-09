import { Categoria, Mese, Saldo, Spesa } from './models';
import { Istantanea, leggiCategorie, leggiMesi, meseDerivato, nuovoId, saldoVersoDoc, senzaDoppioni, spesaVersoDoc, unisci } from './personale';

const spesa = (x: Partial<Spesa> = {}): Spesa => ({ data: '2026-12-03', importo: 4.5, categoria: 'Extra', ...x });
const vuota: Istantanea = { spese: [], saldi: [], mesi: [], categorie: [] };

describe('Dati sull\'account', () => {
  it('spese e rimborsi tornano uguali dal documento del mese', () => {
    const s = spesa({ nota: 'pane', rata: { gruppo: 'g', n: 2, di: 3 }, condivisa: { totale: 9, pagatoDa: 'io' }, creata: 5 });
    const r: Saldo = { data: '2026-12-04', importo: 20, da: 'altro', tipo: 'acquisto', creata: 6 };
    const letti = leggiMesi([{ id: '2026-12', dati: {
      impostazioni: { entrate: 1500, speseFisse: 600, risparmio: 200 },
      spese: { a: spesaVersoDoc(s), rotta: { data: 'ieri' } as never }, saldi: { b: saldoVersoDoc(r) },
    } }]);
    expect(letti.spese).toEqual([{ ...s, id: 'a' }]);   // la voce malformata viene saltata
    expect(letti.saldi).toEqual([{ ...r, id: 'b' }]);
    expect(letti.mesi).toEqual([{ chiave: '2026-12', entrate: 1500, speseFisse: 600, risparmio: 200 }]);
    // Un mese con solo spese non ha impostazioni salvate
    expect(leggiMesi([{ id: '2026-11', dati: { spese: {} } }]).mesi).toEqual([]);
  });

  it('nel documento non finiscono id e campi delle spese condivise', () => {
    const doc = spesaVersoDoc(spesa({ id: 'x', cloud: 'coppie/c/spese/x', daAltro: true }));
    expect(doc).toEqual({ data: '2026-12-03', importo: 4.5, categoria: 'Extra' });
  });

  it('le categorie arrivano in ordine, con i colori convertiti', () => {
    const c = leggiCategorie({ b: { nome: 'B', colore: '#257de0', ordine: 1, scorciatoia: true }, a: { nome: 'A', colore: 'var(--cat-3)', ordine: 0, scorciatoia: false } });
    expect(c.map(x => x.id)).toEqual(['a', 'b']);
    expect(c[1].colore).toBe('var(--cat-0)');
  });

  it('un mese non impostato copia spese fisse e risparmio dall\'ultimo precedente, non le entrate', () => {
    const mesi: Mese[] = [
      { chiave: '2026-09', entrate: 1000, speseFisse: 100, risparmio: 50 },
      { chiave: '2026-11', entrate: 1500, speseFisse: 600, risparmio: 200 },
      { chiave: '2027-02', entrate: 9, speseFisse: 9, risparmio: 9 },
    ];
    expect(meseDerivato('2026-12', mesi)).toEqual({ chiave: '2026-12', entrate: 0, speseFisse: 600, risparmio: 200 });
    expect(meseDerivato('2026-11', mesi)).toBe(mesi[1]);
    expect(meseDerivato('2026-01', mesi)).toEqual({ chiave: '2026-01', entrate: 0, speseFisse: 0, risparmio: 0 });
  });

  it('gli id nuovi sono casuali e lunghi 20 caratteri', () => {
    const a = nuovoId(), b = nuovoId();
    expect(a).toMatch(/^[A-Za-z0-9]{20}$/);
    expect(a).not.toBe(b);
  });
});

describe('Spostamento dei dati dal telefono all\'account', () => {
  it('niente doppioni, ma le ripetizioni vere restano', () => {
    const caffe = spesa({ importo: 1.2, nota: 'caffè' });
    // Sul telefono due caffè, sull'account uno: ne arriva solo l'altro
    expect(senzaDoppioni([caffe, { ...caffe }], [{ ...caffe, id: 'x' }])).toHaveLength(1);
    expect(senzaDoppioni([caffe], [])).toHaveLength(1);
  });

  it('due rate dello stesso acquisto sono spese diverse', () => {
    const rata = (n: number) => spesa({ importo: 30, rata: { gruppo: 'g', n, di: 3 } });
    expect(senzaDoppioni([rata(1), rata(2), rata(3)], [rata(1)])).toEqual([rata(2), rata(3)]);
  });

  it('salta le spese in comune già condivise, tiene quelle rimaste sul telefono', () => {
    const condivisa = spesa({ condivisa: { totale: 9, pagatoDa: 'io' }, cloud: 'coppie/c/spese/x' });
    const soloQui = spesa({ condivisa: { totale: 9, pagatoDa: 'altro' }, id: 7 as never });
    const r1: Saldo = { data: '2026-12-01', importo: 5, da: 'io', cloud: 'coppie/c/saldi/y' };
    const r2: Saldo = { data: '2026-12-02', importo: 5, da: 'io' };
    const d = unisci({ ...vuota, spese: [condivisa, soloQui], saldi: [r1, r2] }, vuota);
    expect(d.spese).toEqual([{ data: soloQui.data, importo: soloQui.importo, categoria: 'Extra', condivisa: soloQui.condivisa }]);
    expect(d.saldi).toEqual([r2]);
  });

  it('mesi: vince l\'account, a meno che il suo mese sia tutto a zero', () => {
    const m = (chiave: string, entrate: number): Mese => ({ chiave, entrate, speseFisse: 0, risparmio: 0 });
    const d = unisci({ ...vuota, mesi: [m('2026-10', 100), m('2026-11', 200), m('2026-12', 300), m('2027-01', 0)] },
                     { ...vuota, mesi: [m('2026-10', 999), m('2026-11', 0)] });
    expect(d.mesi.map(x => x.chiave)).toEqual(['2026-11', '2026-12']);
  });

  it('categorie: si aggiungono quelle che l\'account non ha, a parità di id vince l\'account', () => {
    const c = (id: string, nome: string): Categoria => ({ id, nome, colore: 'var(--cat-0)', ordine: 0, scorciatoia: false });
    const d = unisci({ ...vuota, categorie: [c('a', 'Telefono'), c('b', 'Nuova')] }, { ...vuota, categorie: [c('a', 'Account')] });
    expect(d.categorie).toEqual([c('b', 'Nuova')]);
  });
});
