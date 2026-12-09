import { FILTRO_VUOTO, filtraSpese, filtriAttivi } from './filtro-spese';
import { Spesa } from './models';

const spese: Spesa[] = [
  { id: 'a', data: '2026-12-01', importo: 12, categoria: 'cibo', nota: 'Pizzeria Bella Città' },
  { id: 'b', data: '2026-12-02', importo: 30, categoria: 'casa', condivisa: { totale: 60, pagatoDa: 'io' } },
  { id: 'c', data: '2026-12-03', importo: 50, categoria: 'casa', rata: { gruppo: 'g', n: 1, di: 3 } } as Spesa,
];
const nomi: Record<string, string> = { cibo: 'Cibo', casa: 'Casa' };
const ids = (f: Partial<typeof FILTRO_VUOTO>) =>
  filtraSpese(spese, { ...FILTRO_VUOTO, ...f }, id => nomi[id]).map(s => s.id);

describe('Filtro delle spese del mese', () => {
  it('senza filtri passano tutte', () => {
    expect(ids({})).toEqual(['a', 'b', 'c']);
    expect(filtriAttivi(FILTRO_VUOTO)).toBe(0);
  });

  it('per categoria', () => {
    expect(ids({ categorie: ['casa'] })).toEqual(['b', 'c']);
  });

  it('per tipo', () => {
    expect(ids({ tipo: 'comune' })).toEqual(['b']);
    expect(ids({ tipo: 'personali' })).toEqual(['a', 'c']);
    expect(ids({ tipo: 'rate' })).toEqual(['c']);
  });

  it('il testo cerca nella nota e nel nome della categoria, senza badare a maiuscole e accenti', () => {
    expect(ids({ testo: 'citta' })).toEqual(['a']);
    expect(ids({ testo: ' CASA ' })).toEqual(['b', 'c']);
  });

  it('i filtri si sommano', () => {
    expect(ids({ categorie: ['casa'], tipo: 'rate' })).toEqual(['c']);
    expect(filtriAttivi({ testo: 'x', categorie: ['casa'], tipo: 'rate' })).toBe(3);
  });
});
