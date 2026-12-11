import { Categoria, Saldo, Spesa, calcolaSaldo, quotaMia } from './models';
import { DaCloud, categoriaPerMe, saldoDaCloud, saldoVersoCloud, spesaDaCloud, spesaVersoCloud } from './comune';
import { vociInsieme } from './filtro-spese';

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

  it('le rate arrivano anche all\'altra persona, con lo stesso gruppo', () => {
    const rata = { gruppo: 'g1', n: 2, di: 3 };
    const acquisto = vistoDaLui({ data: '2027-01-05', importo: 100, da: 'io', tipo: 'acquisto', rata }, 'saldi');
    expect(acquisto).toMatchObject({ tabella: 'spese', v: { importo: 100, rata } });
    const meta = vistoDaLui({ data: '2027-01-05', categoria: 'a', importo: 50, condivisa: { totale: 100, pagatoDa: 'io' }, rata }, 'spese');
    expect(meta.v).toMatchObject({ importo: 50, rata });
    // Una rata malformata arrivata dal cloud viene ignorata
    const strana = spesaDaCloud({ data: '2027-01-05', totale: 10, pagatoDa: LUI, divisione: 'meta', rata: { gruppo: 1 } as never }, IO, mie, 'p');
    expect(strana.v.rata).toBeUndefined();
  });

  it('una spesa pagata tutta da lui per me torna da lui come acquisto', () => {
    const r = vistoDaLui({ data: '2026-12-01', categoria: 'a', importo: 30, condivisa: { totale: 30, pagatoDa: 'altro', divisione: 'tutta' } }, 'spese');
    expect(r).toEqual({ tabella: 'saldi', v: { data: '2026-12-01', importo: 30, da: 'io', tipo: 'acquisto', creata: expect.any(Number), cloud: 'p' } });
  });

  it('creata va nella coppia e torna indietro; senza, ci si arrangia con aggiornata', () => {
    const spesa: Spesa = { data: '2026-12-01', categoria: 'a', importo: 5, condivisa: { totale: 10, pagatoDa: 'io' }, creata: 111 };
    expect(spesaVersoCloud(spesa, IO, LUI, 'Spesa').creata).toBe(111);
    expect(vistoDaLui(spesa, 'spese').v.creata).toBe(111);
    expect(saldoVersoCloud({ data: '2026-12-01', importo: 25, da: 'io', creata: 222 }, IO, LUI).doc.creata).toBe(222);
    expect(saldoVersoCloud({ data: '2026-12-01', importo: 60, da: 'io', tipo: 'acquisto', creata: 333 }, IO, LUI).doc.creata).toBe(333);
    // Voce nuova senza creata: si mette l'ora
    expect(spesaVersoCloud({ ...spesa, creata: undefined }, IO, LUI, 'Spesa').creata).toEqual(expect.any(Number));
    // Documenti vecchi: aggiornata (Timestamp), o niente se la scrittura è ancora in attesa
    const vecchio = { data: '2026-12-01', importo: 25, da: LUI, tipo: 'rimborso' as const };
    expect(saldoDaCloud({ ...vecchio, aggiornata: { toMillis: () => 444 } }, IO, 'p').creata).toBe(444);
    expect(saldoDaCloud({ ...vecchio, aggiornata: null }, IO, 'p')).not.toHaveProperty('creata');
  });

  it('in Insieme, nello stesso giorno, la voce aggiunta per ultima va in cima', () => {
    const spesa: Spesa = { id: 's', data: '2026-12-11', categoria: 'a', importo: 5, condivisa: { totale: 10, pagatoDa: 'io' }, creata: 1000 };
    const rimborso: Saldo = { id: 'r', data: '2026-12-11', importo: 20, da: 'altro', creata: 2000 };
    const ieri: Saldo = { id: 'i', data: '2026-12-10', importo: 5, da: 'io', creata: 3000 };
    const ordine = vociInsieme([spesa], [ieri, rimborso]).map(v => (v.tipo === 'spesa' ? v.s.id : v.r.id));
    expect(ordine).toEqual(['r', 's', 'i']);
  });

  it('categoria: la mia scelta, poi lo stesso nome, poi la prima in evidenza con "aggiunta da"', () => {
    const base = { data: '2026-12-01', totale: 10, pagatoDa: LUI, divisione: 'meta' as const, creataDa: LUI };
    expect(categoriaPerMe({ ...base, categorie: { [IO]: 'b' } }, IO, mie)).toEqual({ categoria: 'b', daAltro: false });
    expect(categoriaPerMe({ ...base, categoriaNome: ' casa ' }, IO, mie)).toEqual({ categoria: 'b', daAltro: false });
    expect(categoriaPerMe({ ...base, categoriaNome: 'Vecchia' }, IO, mie)).toEqual({ categoria: 'a', daAltro: true });
    expect(categoriaPerMe({ ...base, categoriaNome: 'Viaggi' }, IO, mie)).toEqual({ categoria: 'a', daAltro: true });
  });
});
