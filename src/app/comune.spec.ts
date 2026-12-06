import { Categoria, Saldo, Spesa, calcolaSaldo, quotaMia } from './models';
import { DaCloud, categoriaPerMe, saldoDaCloud, saldoVersoCloud, spesaDaCloud, spesaVersoCloud } from './comune';

const IO = 'uid-io', LUI = 'uid-lui';
const mie: Categoria[] = [
  { id: 'a', nome: 'Spesa', colore: '', ordine: 1, scorciatoia: true },
  { id: 'b', nome: 'Casa', colore: '', ordine: 0, scorciatoia: false },
  { id: 'c', nome: 'Vecchia', colore: '', ordine: 2, scorciatoia: true, archiviata: true },
];

/** Come vede l'altra persona ciò che ho registrato io: dal mio telefono al cloud e poi sul suo. */
function vistoDaLui(v: Spesa | Saldo, tipo: 'spese' | 'saldi'): DaCloud {
  if (tipo === 'spese') return spesaDaCloud(spesaVersoCloud(v as Spesa, IO, LUI, 'Spesa'), LUI, mie, 'p');
  const c = saldoVersoCloud(v as Saldo, IO, LUI);
  return c.coll === 'spese' ? spesaDaCloud(c.doc, LUI, mie, 'p') : { tabella: 'saldi', v: saldoDaCloud(c.doc, LUI, 'p') };
}
const saldoDi = (r: DaCloud) => r.tabella === 'spese' ? calcolaSaldo([r.v], []) : calcolaSaldo([], [r.v]);

describe('Spese in comune condivise', () => {
  it('il saldo sui due telefoni è sempre uguale e opposto', () => {
    const casi: [Spesa | Saldo, 'spese' | 'saldi'][] = [
      [{ data: '2026-12-01', categoria: 'a', importo: quotaMia(10.01, 'io'), condivisa: { totale: 10.01, pagatoDa: 'io' } }, 'spese'],
      [{ data: '2026-12-01', categoria: 'a', importo: quotaMia(10.01, 'altro'), condivisa: { totale: 10.01, pagatoDa: 'altro' } }, 'spese'],
      [{ data: '2026-12-01', categoria: 'a', importo: 30, condivisa: { totale: 30, pagatoDa: 'altro', divisione: 'tutta' } }, 'spese'],
      [{ data: '2026-12-01', importo: 60, da: 'io', tipo: 'acquisto' }, 'saldi'],
      [{ data: '2026-12-01', importo: 25, da: 'altro' }, 'saldi'],
    ];
    for (const [v, tipo] of casi) {
      const mio = tipo === 'spese' ? calcolaSaldo([v as Spesa], []) : calcolaSaldo([], [v as Saldo]);
      expect(saldoDi(vistoDaLui(v, tipo)) + mio).toBe(0);
    }
  });

  it('un mio acquisto per lui diventa una sua spesa, tutta sua', () => {
    const r = vistoDaLui({ data: '2026-12-01', importo: 60, da: 'io', tipo: 'acquisto', nota: 'scarpe' }, 'saldi');
    expect(r.tabella).toBe('spese');
    expect(r.v).toMatchObject({ importo: 60, nota: 'scarpe', condivisa: { totale: 60, pagatoDa: 'altro', divisione: 'tutta' } });
  });

  it('una spesa pagata tutta da lui per me torna da lui come acquisto', () => {
    const r = vistoDaLui({ data: '2026-12-01', categoria: 'a', importo: 30, condivisa: { totale: 30, pagatoDa: 'altro', divisione: 'tutta' } }, 'spese');
    expect(r).toEqual({ tabella: 'saldi', v: { data: '2026-12-01', importo: 30, da: 'io', tipo: 'acquisto', cloud: 'p' } });
  });

  it('categoria: la mia scelta, poi lo stesso nome, poi la prima in evidenza con "aggiunta da"', () => {
    const base = { data: '2026-12-01', totale: 10, pagatoDa: LUI, divisione: 'meta' as const, creataDa: LUI };
    expect(categoriaPerMe({ ...base, categorie: { [IO]: 'b' } }, IO, mie)).toEqual({ categoria: 'b', daAltro: false });
    expect(categoriaPerMe({ ...base, categoriaNome: ' casa ' }, IO, mie)).toEqual({ categoria: 'b', daAltro: false });
    expect(categoriaPerMe({ ...base, categoriaNome: 'Vecchia' }, IO, mie)).toEqual({ categoria: 'a', daAltro: true });
    expect(categoriaPerMe({ ...base, categoriaNome: 'Viaggi' }, IO, mie)).toEqual({ categoria: 'a', daAltro: true });
  });
});
