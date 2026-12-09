import { GIORNI_VISIBILI, raggruppaPerGiorno, vistaGiorni } from './giorni';

type V = { id: string; data: string; importo: number; categoria?: string };
const info = (v: V) => v;
const oggi = '2026-12-09';

describe('Liste raggruppate per giorno', () => {
  it('raggruppa, somma e raccoglie le categorie del giorno', () => {
    const voci: V[] = [
      { id: 'a', data: '2026-12-09', importo: 10, categoria: 'cibo' },
      { id: 'b', data: '2026-12-09', importo: 5, categoria: 'cibo' },
      { id: 'c', data: '2026-12-08', importo: 20 },
      { id: 'd', data: '2026-12-01', importo: 7, categoria: 'casa' },
    ];
    const giorni = raggruppaPerGiorno(voci, oggi, info);
    expect(giorni.map(g => g.etichetta)).toEqual(['Oggi', 'Ieri', expect.any(String)]);
    expect(giorni[0].totale).toBe(15);
    expect(giorni[0].categorie).toEqual(['cibo']);
    expect(giorni[0].voci.map(v => v.id)).toEqual(['a', 'b']);
    expect(giorni[1].categorie).toEqual([]);
  });

  it('oggi in evidenza, gli altri compatti, solo i primi giorni visibili', () => {
    const voci: V[] = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`, data: `2026-12-${String(9 - i).padStart(2, '0')}`, importo: 1 }));
    const giorni = raggruppaPerGiorno(voci, oggi, info);
    const v = vistaGiorni(giorni, false, false);
    expect(v.evidenza.map(g => g.etichetta)).toEqual(['Oggi']);
    expect(v.compatti.length).toBe(GIORNI_VISIBILI - 1);
    expect(v.nascosti).toBe(10 - GIORNI_VISIBILI);
    expect(vistaGiorni(giorni, false, true).nascosti).toBe(0);
    expect(vistaGiorni(giorni, true, false)).toEqual({ evidenza: giorni, compatti: [], nascosti: 0 });
  });

  it('senza oggi né ieri sono tutti compatti', () => {
    const giorni = raggruppaPerGiorno([{ id: 'a', data: '2026-12-01', importo: 1 }], oggi, info);
    expect(vistaGiorni(giorni, false, false).evidenza).toEqual([]);
  });
});
