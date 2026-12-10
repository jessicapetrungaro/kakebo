import { calcolaSaldo, quotaMia, rateSuccessive, Spesa } from './models';

const comune = (totale: number, pagatoDa: 'io' | 'altro'): Spesa =>
  ({ data: '2026-12-04', categoria: 'Sopravvivenza', importo: quotaMia(totale, pagatoDa), condivisa: { totale, pagatoDa } });

describe('Spese in comune', () => {
  it('divide a metà; il centesimo dispari resta a chi paga', () => {
    expect(quotaMia(20, 'io')).toBe(10);
    expect(quotaMia(10.01, 'io')).toBe(5.01);
    expect(quotaMia(10.01, 'altro')).toBe(5);
  });

  it('calcola chi deve a chi', () => {
    expect(calcolaSaldo([comune(20, 'altro')], [])).toBe(-10);        // devo 10
    expect(calcolaSaldo([comune(20, 'io')], [])).toBe(10);            // mi deve 10
    expect(calcolaSaldo([comune(20, 'io'), comune(50, 'altro')], [])).toBe(-15);
    expect(calcolaSaldo([comune(10.01, 'altro')], [])).toBe(-5);
  });

  it('ignora le spese personali e conta i rimborsi', () => {
    const personale: Spesa = { data: '2026-12-04', categoria: 'Extra', importo: 30 };
    expect(calcolaSaldo([personale, comune(20, 'altro')], [{ data: '2026-12-31', importo: 10, da: 'io' }])).toBe(0);
    expect(calcolaSaldo([comune(20, 'io')], [{ data: '2026-12-31', importo: 10, da: 'altro' }])).toBe(0);
  });
});

describe('Acquisti per una sola persona', () => {
  it('pagata da lui tutta per me: la mia quota è il totale e gli devo tutto', () => {
    expect(quotaMia(60, 'altro', 'tutta')).toBe(60);
    const s: Spesa = { data: '2026-12-04', categoria: 'Extra', importo: 60, condivisa: { totale: 60, pagatoDa: 'altro', divisione: 'tutta' } };
    expect(calcolaSaldo([s], [])).toBe(-60);
  });

  it('comprata da me tutta per lui: mi deve tutto (registrata come acquisto, non come spesa)', () => {
    expect(calcolaSaldo([comune(20, 'altro')], [{ data: '2026-12-04', importo: 60, da: 'io', tipo: 'acquisto', nota: 'Scarpe' }])).toBe(50);
  });
});

describe('Modifica di una rata', () => {
  const rata = (id: string, n: number, gruppo = 'g'): Spesa =>
    ({ id, data: `2026-${String(11 + n).padStart(2, '0')}-05`, importo: 199.33, categoria: 'abbonamenti', rata: { gruppo, n, di: 3 } });

  it('porta categoria, nota e appunti sulle rate successive, non su quelle prima', () => {
    const spese = [rata('a', 1), rata('b', 2), rata('c', 3), rata('x', 3, 'altro')];
    const modificata = { ...rata('b', 2), categoria: 'shopping', nota: 'lavastoviglie' };
    const fuori = rateSuccessive(spese, modificata);
    expect(fuori.map(s => s.id)).toEqual(['c']);
    expect(fuori[0]).toMatchObject({ categoria: 'shopping', nota: 'lavastoviglie', importo: 199.33, data: '2026-14-05' });
  });

  it('non tocca le rate già uguali né le spese senza rate', () => {
    const spese = [rata('a', 1), { ...rata('b', 2), categoria: 'shopping' }];
    expect(rateSuccessive(spese, { ...rata('a', 1), categoria: 'shopping' })).toEqual([]);
    expect(rateSuccessive(spese, { id: 'z', data: '2026-12-01', importo: 5, categoria: 'shopping' })).toEqual([]);
  });
});
