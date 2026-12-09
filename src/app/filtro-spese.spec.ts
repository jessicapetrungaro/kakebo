import { FILTRO_VUOTO, VoceInsieme, filtraInsieme, filtraSpese, filtriAttivi } from './filtro-spese';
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

describe('Filtro delle voci di Insieme', () => {
  const voci: VoceInsieme[] = [
    { tipo: 'spesa', data: '2026-12-01', s: { id: 'a', data: '2026-12-01', importo: 10, categoria: 'cibo', nota: 'Supermercato', condivisa: { totale: 20, pagatoDa: 'io' } } },
    { tipo: 'spesa', data: '2026-12-02', s: { id: 'b', data: '2026-12-02', importo: 15, categoria: 'casa', condivisa: { totale: 30, pagatoDa: 'altro' }, rata: { gruppo: 'g', n: 1, di: 2 } } as Spesa },
    { tipo: 'saldo', data: '2026-12-03', r: { id: 'c', data: '2026-12-03', importo: 8, da: 'io', tipo: 'acquisto', nota: 'Farmacia' } },
    { tipo: 'saldo', data: '2026-12-04', r: { id: 'd', data: '2026-12-04', importo: 25, da: 'altro' } },
  ];
  const idi = (f: Partial<typeof FILTRO_VUOTO>) =>
    filtraInsieme(voci, { ...FILTRO_VUOTO, ...f }, id => nomi[id]).map(v => (v.tipo === 'spesa' ? v.s.id : v.r.id));

  it('senza filtri passano tutte', () => {
    expect(idi({})).toEqual(['a', 'b', 'c', 'd']);
  });

  it('per chi ha pagato: spese e acquisti, non i rimborsi', () => {
    expect(idi({ tipo: 'io' })).toEqual(['a', 'c']);
    expect(idi({ tipo: 'altro' })).toEqual(['b']);
  });

  it('rimborsi e rate', () => {
    expect(idi({ tipo: 'rimborsi' })).toEqual(['d']);
    expect(idi({ tipo: 'rate' })).toEqual(['b']);
  });

  it('con delle categorie scelte restano fuori rimborsi e acquisti', () => {
    expect(idi({ categorie: ['casa'] })).toEqual(['b']);
  });

  it('il testo cerca nella nota, nella categoria e nel tipo di movimento', () => {
    expect(idi({ testo: 'farmacia' })).toEqual(['c']);
    expect(idi({ testo: 'CIBO' })).toEqual(['a']);
    expect(idi({ testo: 'rimborso' })).toEqual(['d']);
  });
});
