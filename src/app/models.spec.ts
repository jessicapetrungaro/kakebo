import { calcolaSaldo, quotaMia, Spesa } from './models';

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
